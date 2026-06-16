import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type {
  WorkerHooks,
  WorkerStageResult,
} from "@doc2video/shared";
import type { AppContext } from "../context.js";
import type { ArtifactType, CommitArtifactInput } from "../domain.js";

export function createWorkerHooks(ctx: AppContext): WorkerHooks {
  return {
    async getProject(projectId) {
      const p = await ctx.repos.projects.get(projectId);
      if (!p) return undefined;
      return {
        id: p.id,
        tenantId: p.tenantId,
        inputType: p.inputType,
        limits: p.limits,
        config: p.config,
        locale: p.locale,
      };
    },

    async readArtifact(projectId, logicalPath) {
      return ctx.artifacts.readLogicalPath(projectId, logicalPath);
    },

    async getPipelineRun(pipelineRunId) {
      const run = await ctx.repos.pipelineRuns.get(pipelineRunId);
      if (!run) return undefined;
      return {
        chapterProgress: run.chapterProgress,
        chapterCursor: run.chapterCursor,
      };
    },

    async materialize(projectId, suffix) {
      const project = await ctx.repos.projects.get(projectId);
      if (!project) throw new Error(`Project ${projectId} not found`);
      const dir = await mkdtemp(join(tmpdir(), `doc2video-${suffix}-`));
      await ctx.artifacts.materialize(project.tenantId, projectId, dir);
      return dir;
    },

    async markStageRunning(stageRunId) {
      await ctx.repos.stageRuns.update(stageRunId, { status: "running" });
    },

    async completeStage(stageRunId, result: WorkerStageResult) {
      const artifacts: CommitArtifactInput[] | undefined = result.artifacts?.map(
        (a) => ({
          type: a.type as ArtifactType,
          logicalPath: a.logicalPath,
          content: a.content,
          source: a.source,
          metadata: a.metadata,
        }),
      );
      await ctx.orchestrator.onStageCompleted(stageRunId, {
        nextStage: result.nextStage,
        artifacts,
        requiresSourceReview: result.requiresSourceReview,
        chapterOrdinal: result.chapterOrdinal,
        chapterStatus: result.chapterStatus,
        initChapterProgress: result.initChapterProgress,
      });
    },

    async failStage(stageRunId, error) {
      await ctx.orchestrator.onStageFailed(stageRunId, error);
    },

    async emitEvent(projectId, type, payload) {
      const run = await ctx.repos.pipelineRuns.getActiveForProject(projectId);
      await ctx.repos.events.append({
        projectId,
        pipelineRunId: run?.id,
        traceId: run?.traceId,
        type,
        payload,
      });
    },
  };
}
