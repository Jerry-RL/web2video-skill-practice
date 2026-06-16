import { randomUUID } from "node:crypto";
import type { StageId, StageJobPayload } from "@doc2video/shared";
import {
  STAGE_GRAPH,
  isHumanStage,
  parseOutline,
  resolveAfterAnchorApprove,
  resolveAfterChapterApprove,
  type StageDef,
} from "@doc2video/shared";
import type { PipelineRun, Project, StageResult } from "../domain.js";
import type { Repositories } from "../repos/interfaces.js";
import type { ArtifactService } from "../services/artifact-service.js";
import type { JobQueue } from "../services/queue.js";
import { withPipelineLock, type PipelineLock } from "./pipeline-lock.js";
import {
  approveAnchorChapter,
  chapterForBatch,
  pendingReviewChapterId,
  updateChapterStatus,
} from "./chapter-flow.js";

export interface OrchestratorDeps {
  repos: Repositories;
  artifacts: ArtifactService;
  queue: JobQueue;
  lock: PipelineLock;
}

function projectStatusForStage(stageId: StageId): Project["status"] {
  const map: Partial<Record<StageId, Project["status"]>> = {
    INGEST: "ingesting",
    REVIEW_SOURCE: "awaiting_source_review",
    CONTENT_PLAN: "content_plan",
    REVIEW_PLAN: "awaiting_plan_review",
    SCAFFOLD: "scaffolding",
    CHAPTER_ANCHOR: "chapter_anchor",
    REVIEW_ANCHOR: "awaiting_anchor_review",
    CHAPTER_BATCH: "chapter_batch",
    REVIEW_CHAPTER: "awaiting_chapter_review",
    CHAPTER_REGISTRY: "chapter_registry",
    VALIDATE: "validating",
    DELIVER: "delivered",
  };
  return map[stageId] ?? "content_plan";
}

export class Orchestrator {
  constructor(private readonly deps: OrchestratorDeps) {}

  async startPipeline(
    projectId: string,
    firstStage: StageId,
  ): Promise<PipelineRun> {
    const project = await this.deps.repos.projects.get(projectId);
    if (!project) {
      throw new Error(`Project ${projectId} not found`);
    }

    const active = await this.deps.repos.pipelineRuns.getActiveForProject(
      projectId,
    );
    if (active) {
      await this.deps.repos.pipelineRuns.update(active.id, {
        status: "cancelled",
        finishedAt: new Date(),
      });
    }

    const run = await this.deps.repos.pipelineRuns.create({
      projectId,
      version: (active?.version ?? 0) + 1,
      currentStage: firstStage,
      status: "running",
      config: project.config,
      chapterProgress: [],
      traceId: randomUUID(),
    });

    await this.deps.repos.projects.update(projectId, {
      status: projectStatusForStage(firstStage),
    });

    await this.advancePipeline(run.id);
    return (await this.deps.repos.pipelineRuns.get(run.id))!;
  }

  async advancePipeline(runId: string): Promise<void> {
    return withPipelineLock(this.deps.lock, runId, () =>
      this.advancePipelineInner(runId),
    );
  }

  private async advancePipelineInner(runId: string): Promise<void> {
    const run = await this.deps.repos.pipelineRuns.get(runId);
    if (!run) return;
    if (run.status === "cancelled" || run.status === "completed") return;

    const def = STAGE_GRAPH[run.currentStage as StageId];

    if (isHumanStage(run.currentStage)) {
      await this.ensureHumanReview(run, def);
      return;
    }

    await this.enqueueAutoStage(run, def);
  }

  private async ensureHumanReview(
    run: PipelineRun,
    def: StageDef,
  ): Promise<void> {
    const existing = await this.deps.repos.stageRuns.findRunningForStage(
      run.id,
      def.id,
    );
    const stageRun =
      existing ??
      (await this.deps.repos.stageRuns.create({
        pipelineRunId: run.id,
        stageId: def.id,
        status: "running",
      }));

    const pending = await this.deps.repos.reviews.getPendingForRun(run.id);
    if (!pending) {
      const chapterId =
        def.reviewKind === "chapter" || def.reviewKind === "chapter_anchor"
          ? pendingReviewChapterId(run.chapterProgress)
          : undefined;
      await this.deps.repos.reviews.create({
        pipelineRunId: run.id,
        stageRunId: stageRun.id,
        kind: def.reviewKind!,
        chapterId,
      });
    }

    await this.deps.repos.pipelineRuns.update(run.id, { status: "blocked" });
    await this.deps.repos.projects.update(run.projectId, {
      status: projectStatusForStage(def.id),
    });
    await this.deps.repos.events.append({
      projectId: run.projectId,
      pipelineRunId: run.id,
      traceId: run.traceId,
      type: "review.created",
      payload: { stageId: def.id, kind: def.reviewKind },
    });
  }

  private async enqueueAutoStage(
    run: PipelineRun,
    def: StageDef,
  ): Promise<void> {
    const dup = await this.deps.repos.stageRuns.findRunningForStage(
      run.id,
      def.id,
    );
    if (dup) return;

    const stageRun = await this.deps.repos.stageRuns.create({
      pipelineRunId: run.id,
      stageId: def.id,
      status: "queued",
    });

    const payload: StageJobPayload = {
      stageRunId: stageRun.id,
      pipelineRunId: run.id,
      projectId: run.projectId,
      tenantId: (await this.deps.repos.projects.get(run.projectId))!.tenantId,
      stageId: def.id,
      jobName: def.jobName ?? def.id.toLowerCase(),
      traceId: run.traceId,
    };

    if (def.id === "CHAPTER_BATCH") {
      const outlineRaw = await this.deps.artifacts.readLogicalPath(
        run.projectId,
        "content/outline.md",
      );
      const chapters = outlineRaw ? parseOutline(outlineRaw).chapters : [];
      const ch = chapterForBatch(
        run.chapterProgress,
        run.chapterCursor,
        chapters,
      );
      if (ch) {
        payload.chapter = {
          ordinal: ch.ordinal,
          id: ch.id,
          slug: ch.id,
          folderName: ch.folderName,
          componentName: ch.componentName,
          cssPrefix: ch.cssPrefix,
          title: ch.title,
        };
        const progress = updateChapterStatus(
          run.chapterProgress,
          ch.ordinal,
          "generating",
        );
        await this.deps.repos.pipelineRuns.update(run.id, { chapterProgress: progress });
      }
    }

    await this.deps.queue.add(def.jobName ?? def.id.toLowerCase(), payload);

    await this.deps.repos.pipelineRuns.update(run.id, { status: "running" });
    await this.deps.repos.events.append({
      projectId: run.projectId,
      pipelineRunId: run.id,
      traceId: run.traceId,
      type: "stage.queued",
      payload: { stageRunId: stageRun.id, stageId: def.id },
    });
  }

  async onStageFailed(
    stageRunId: string,
    error: { code: string; message: string; details?: Record<string, unknown> },
  ): Promise<void> {
    const stageRun = await this.deps.repos.stageRuns.get(stageRunId);
    if (!stageRun) return;

    const run = await this.deps.repos.pipelineRuns.get(stageRun.pipelineRunId);
    if (!run) return;

    await this.deps.repos.stageRuns.update(stageRunId, {
      status: "failed",
      finishedAt: new Date(),
      error,
    });
    await this.deps.repos.pipelineRuns.update(run.id, {
      status: "failed",
      finishedAt: new Date(),
    });
    await this.deps.repos.projects.update(run.projectId, { status: "failed" });
    await this.deps.repos.events.append({
      projectId: run.projectId,
      pipelineRunId: run.id,
      traceId: run.traceId,
      type: "stage.failed",
      payload: { stageId: stageRun.stageId, error },
    });
  }

  async onReviewDecision(
    reviewId: string,
    decision: "approve" | "reject",
    payload?: {
      planSelections?: {
        themeId?: string;
        developmentMode?: Project["config"]["developmentMode"];
        scriptApproved?: boolean;
        outlineApproved?: boolean;
      };
      comment?: string;
    },
  ): Promise<void> {
    const review = await this.deps.repos.reviews.get(reviewId);
    if (!review || review.status !== "pending") {
      throw new Error(`Review ${reviewId} not pending`);
    }

    const run = await this.deps.repos.pipelineRuns.get(review.pipelineRunId);
    if (!run) throw new Error(`Pipeline run not found for review ${reviewId}`);

    return withPipelineLock(this.deps.lock, run.id, async () => {
      const def = STAGE_GRAPH[run.currentStage as StageId];

      if (decision === "approve") {
        let nextStage = def.onApprove;
        let chapterProgress = run.chapterProgress;
        let chapterCursor = run.chapterCursor;
        let config = run.config;

        if (run.currentStage === "REVIEW_PLAN" && payload?.planSelections) {
          config = {
            ...config,
            themeId: payload.planSelections.themeId ?? config.themeId,
            developmentMode:
              payload.planSelections.developmentMode ?? config.developmentMode,
          };
        }

        if (run.currentStage === "REVIEW_ANCHOR") {
          const total = chapterProgress.length;
          chapterProgress = approveAnchorChapter(chapterProgress);
          nextStage = resolveAfterAnchorApprove(total);
          chapterCursor = total > 1 ? 2 : undefined;
        }

        if (run.currentStage === "REVIEW_CHAPTER" && review.chapterId) {
          const ch = chapterProgress.find(
            (c) => c.chapterId === review.chapterId,
          );
          const ordinal = ch?.ordinal ?? 1;
          chapterProgress = updateChapterStatus(
            chapterProgress,
            ordinal,
            "approved",
          );
          nextStage = resolveAfterChapterApprove(
            ordinal,
            chapterProgress.length,
          );
          chapterCursor =
            nextStage === "CHAPTER_BATCH" ? ordinal + 1 : chapterCursor;
        }

        if (!nextStage) {
          throw new Error(`No onApprove for stage ${run.currentStage}`);
        }

        await this.deps.repos.reviews.update(reviewId, { status: "approved" });
        await this.deps.repos.pipelineRuns.update(run.id, {
          currentStage: nextStage,
          status: "running",
          config,
          chapterProgress,
          chapterCursor,
        });
        await this.deps.repos.projects.update(run.projectId, {
          status: projectStatusForStage(nextStage),
        });
        await this.deps.repos.events.append({
          projectId: run.projectId,
          pipelineRunId: run.id,
          traceId: run.traceId,
          type: "review.approved",
          payload: { reviewId, nextStage },
        });
        await this.advancePipelineInner(run.id);
        return;
      }

      const rejectStage = def.onReject ?? run.currentStage;
      let chapterProgress = run.chapterProgress;
      let chapterCursor = run.chapterCursor;

      if (run.currentStage === "REVIEW_CHAPTER" && review.chapterId) {
        const ch = chapterProgress.find((c) => c.chapterId === review.chapterId);
        if (ch) {
          chapterProgress = updateChapterStatus(
            chapterProgress,
            ch.ordinal,
            "pending",
          );
          chapterCursor = ch.ordinal;
        }
      }

      await this.deps.repos.reviews.update(reviewId, { status: "rejected" });
      await this.deps.repos.pipelineRuns.update(run.id, {
        currentStage: rejectStage,
        status: "running",
        chapterProgress,
        chapterCursor,
      });
      await this.deps.repos.projects.update(run.projectId, {
        status: projectStatusForStage(rejectStage),
      });
      await this.deps.repos.events.append({
        projectId: run.projectId,
        pipelineRunId: run.id,
        traceId: run.traceId,
        type: "review.rejected",
        payload: { reviewId, rejectStage, comment: payload?.comment },
      });
      await this.advancePipelineInner(run.id);
    });
  }

  async onStageCompleted(
    stageRunId: string,
    result: StageResult = {},
  ): Promise<void> {
    const stageRun = await this.deps.repos.stageRuns.get(stageRunId);
    if (!stageRun) return;

    const run = await this.deps.repos.pipelineRuns.get(stageRun.pipelineRunId);
    if (!run) return;

    return withPipelineLock(this.deps.lock, run.id, async () => {
      await this.deps.repos.stageRuns.update(stageRunId, {
        status: "succeeded",
        finishedAt: new Date(),
      });

      if (result.artifacts?.length) {
        const project = await this.deps.repos.projects.get(run.projectId);
        if (project) {
          await this.deps.artifacts.commit({
            tenantId: project.tenantId,
            projectId: run.projectId,
            stageRunId,
            artifacts: result.artifacts,
          });
        }
      }

      let chapterProgress = run.chapterProgress;
      let chapterCursor = run.chapterCursor;

      if (result.initChapterProgress?.length) {
        chapterProgress = result.initChapterProgress;
      }

      if (result.chapterOrdinal && result.chapterStatus) {
        chapterProgress = updateChapterStatus(
          chapterProgress,
          result.chapterOrdinal,
          result.chapterStatus,
        );
      }

      const nextStage =
        result.nextStage ??
        (result.requiresSourceReview ? "REVIEW_SOURCE" : undefined) ??
        this.defaultNextStage(run.currentStage);

      const patch: Partial<PipelineRun> = {
        currentStage: nextStage,
        chapterProgress,
        chapterCursor,
      };

      if (!nextStage) {
        await this.deps.repos.pipelineRuns.update(run.id, {
          status: "completed",
          finishedAt: new Date(),
          chapterProgress,
          chapterCursor,
        });
        await this.deps.repos.projects.update(run.projectId, {
          status: "delivered",
        });
        await this.deps.repos.events.append({
          projectId: run.projectId,
          pipelineRunId: run.id,
          traceId: run.traceId,
          type: "pipeline.completed",
          payload: { stageId: stageRun.stageId },
        });
        return;
      }

      await this.deps.repos.pipelineRuns.update(run.id, patch);
      await this.deps.repos.events.append({
        projectId: run.projectId,
        pipelineRunId: run.id,
        traceId: run.traceId,
        type: "stage.completed",
        payload: { stageId: stageRun.stageId, next: nextStage },
      });

      await this.advancePipelineInner(run.id);
    });
  }

  private defaultNextStage(current: StageId): StageId | undefined {
    const def = STAGE_GRAPH[current];
    if (def.type === "human") return def.onApprove;
    const order = Object.keys(STAGE_GRAPH) as StageId[];
    const idx = order.indexOf(current);
    if (idx < 0 || idx >= order.length - 1) return undefined;
    return order[idx + 1];
  }
}
