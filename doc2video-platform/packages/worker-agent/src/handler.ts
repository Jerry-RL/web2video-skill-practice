import { parseOutline, generateChaptersTs, type WorkerHooks, type WorkerStageResult } from "@doc2video/shared";
import { runContentPlanL1 } from "@doc2video/validation";
import { SkillRegistry, SkillRuntime } from "@doc2video/skill-runtime";
import type { StageJobPayload } from "@doc2video/shared";
import { stubContentPlan } from "./stub-content-plan.js";
import { stubChapterAnchor } from "./stub-chapter-anchor.js";

export interface AgentWorkerOptions {
  hooks: WorkerHooks;
  skillRegistry: SkillRegistry;
}

export async function runAgentJob(
  options: AgentWorkerOptions,
  job: StageJobPayload,
): Promise<void> {
  const { hooks, skillRegistry } = options;
  const project = await hooks.getProject(job.projectId);
  if (!project) {
    await hooks.failStage(job.stageRunId, {
      code: "PROJECT_NOT_FOUND",
      message: `Project ${job.projectId} not found`,
    });
    return;
  }

  await hooks.markStageRunning(job.stageRunId);

  switch (job.stageId) {
    case "CONTENT_PLAN":
      return runContentPlan(hooks, skillRegistry, job, project);
    case "CHAPTER_ANCHOR":
      return runChapterJob(hooks, skillRegistry, job, project, "anchor");
    case "CHAPTER_BATCH":
      return runChapterJob(hooks, skillRegistry, job, project, "batch");
    default:
      await hooks.failStage(job.stageRunId, {
        code: "STAGE_FAILED",
        message: `Agent worker does not handle ${job.stageId}`,
      });
  }
}

async function runContentPlan(
  hooks: WorkerHooks,
  skillRegistry: SkillRegistry,
  job: StageJobPayload,
  project: NonNullable<Awaited<ReturnType<WorkerHooks["getProject"]>>>,
): Promise<void> {
  const workspace = await hooks.materialize(job.projectId, `ws-${job.projectId}`);
  const inst = skillRegistry.get(project.config.skill.installationId);
  const runtime = new SkillRuntime(inst, workspace, project.limits);

  await runtime.executeStage("CONTENT_PLAN", {
    workspace,
    config: project.config,
    limits: project.limits,
  });

  const article =
    (await hooks.readArtifact(job.projectId, "source/article.md")) ??
    (await hooks.readArtifact(job.projectId, "content/script.md"));

  if (!article) {
    await hooks.failStage(job.stageRunId, {
      code: "STAGE_FAILED",
      message: "No article or script source for CONTENT_PLAN",
    });
    return;
  }

  const { script, outline } = stubContentPlan(
    article,
    project.limits,
    project.config.themeId,
  );

  const l1 = runContentPlanL1(script, outline, project.limits);
  if (!l1.pass) {
    await hooks.failStage(job.stageRunId, {
      code: "VAL_SCRIPT_STRUCT",
      message: l1.results.find((r) => !r.pass)?.message ?? "L1 failed",
      details: { results: l1.results },
    });
    return;
  }

  const parsed = parseOutline(outline);

  await hooks.completeStage(job.stageRunId, {
    nextStage: "REVIEW_PLAN",
    initChapterProgress: parsed.chapters.map((ch) => ({
      chapterId: ch.id,
      ordinal: ch.ordinal,
      slug: ch.id,
      folderName: ch.folderName,
      title: ch.title,
      status: "pending",
    })),
    artifacts: [
      { type: "SCRIPT", logicalPath: "content/script.md", content: script, source: "stage" },
      { type: "OUTLINE", logicalPath: "content/outline.md", content: outline, source: "stage" },
      {
        type: "THEME_MANIFEST",
        logicalPath: "content/theme.json",
        content: JSON.stringify({ themeId: project.config.themeId }, null, 2),
        source: "stage",
      },
    ],
  });
}

async function runChapterJob(
  hooks: WorkerHooks,
  skillRegistry: SkillRegistry,
  job: StageJobPayload,
  project: NonNullable<Awaited<ReturnType<WorkerHooks["getProject"]>>>,
  mode: "anchor" | "batch",
): Promise<void> {
  const workspace = await hooks.materialize(job.projectId, `ch-${job.projectId}`);
  const inst = skillRegistry.get(project.config.skill.installationId);
  const runtime = new SkillRuntime(inst, workspace, project.limits);

  const outlineRaw = await hooks.readArtifact(job.projectId, "content/outline.md");
  const scriptRaw = await hooks.readArtifact(job.projectId, "content/script.md");
  if (!outlineRaw || !scriptRaw) {
    await hooks.failStage(job.stageRunId, {
      code: "STAGE_FAILED",
      message: "Missing outline or script",
    });
    return;
  }

  const parsed = parseOutline(outlineRaw);
  const chapter =
    (job.chapter
      ? parsed.chapters.find((c) => c.ordinal === job.chapter!.ordinal)
      : undefined) ??
    parsed.chapters[mode === "anchor" ? 0 : 1] ??
    parsed.chapters[0];

  if (!chapter) {
    await hooks.failStage(job.stageRunId, {
      code: "STAGE_FAILED",
      message: "No chapter resolved for job",
    });
    return;
  }

  const stageId = mode === "anchor" ? "CHAPTER_ANCHOR" : "CHAPTER_BATCH";
  await runtime.executeStage(stageId, {
    workspace,
    config: project.config,
    limits: project.limits,
    chapter: {
      ordinal: chapter.ordinal,
      id: chapter.id,
      slug: chapter.id,
      folderName: chapter.folderName,
      componentName: chapter.componentName,
      cssPrefix: chapter.cssPrefix,
      title: chapter.title,
      mode: mode === "anchor" ? "anchor" : "single",
    },
  });

  const beats = scriptRaw.split(/\n---\n/).map((b) => b.trim()).filter(Boolean);
  const files = stubChapterAnchor(chapter, beats);
  const base = `presentation/src/chapters/${files.folderName}`;

  const result: WorkerStageResult = {
    nextStage: mode === "anchor" ? "REVIEW_ANCHOR" : "REVIEW_CHAPTER",
    chapterOrdinal: chapter.ordinal,
    chapterStatus: "awaiting_review",
    artifacts: [
      {
        type: "CHAPTER_BUNDLE",
        logicalPath: `${base}/${files.componentName}.tsx`,
        content: files.tsx,
        source: "stage",
        metadata: { chapterId: chapter.id },
      },
      {
        type: "CHAPTER_BUNDLE",
        logicalPath: `${base}/${files.componentName}.css`,
        content: files.css,
        source: "stage",
      },
      {
        type: "CHAPTER_BUNDLE",
        logicalPath: `${base}/narrations.ts`,
        content: files.narrations,
        source: "stage",
      },
      {
        type: "CHAPTERS_REGISTRY",
        logicalPath: "presentation/src/registry/chapters.ts",
        content: generateChaptersTs([chapter]),
        source: "stage",
      },
    ],
  };

  await hooks.completeStage(job.stageRunId, result);
}
