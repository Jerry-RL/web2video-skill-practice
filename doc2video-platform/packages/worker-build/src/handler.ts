import type { StageJobPayload, WorkerHooks } from "@doc2video/shared";
import { join } from "node:path";
import { runPresentationBuild } from "./run-build.js";
import { validatePresentationStructure } from "./validate-presentation.js";

export interface BuildWorkerOptions {
  hooks: WorkerHooks;
  skipBuild?: boolean;
}

export async function runBuildJob(
  options: BuildWorkerOptions,
  job: StageJobPayload,
): Promise<void> {
  const { hooks, skipBuild } = options;
  const project = await hooks.getProject(job.projectId);
  if (!project) {
    await hooks.failStage(job.stageRunId, {
      code: "PROJECT_NOT_FOUND",
      message: `Project ${job.projectId} not found`,
    });
    return;
  }

  if (job.stageId !== "VALIDATE" && job.stageId !== "AUDIO_PREP") {
    await hooks.failStage(job.stageRunId, {
      code: "STAGE_FAILED",
      message: `Build worker does not handle ${job.stageId}`,
    });
    return;
  }

  await hooks.markStageRunning(job.stageRunId);

  const outlineRaw = await hooks.readArtifact(job.projectId, "content/outline.md");
  if (!outlineRaw) {
    await hooks.failStage(job.stageRunId, {
      code: "VAL_OUTLINE_STRUCT",
      message: "Missing outline for validation",
    });
    return;
  }

  const readLogical = (logicalPath: string) =>
    hooks.readArtifact(job.projectId, logicalPath);

  const structural = await validatePresentationStructure(readLogical, outlineRaw);
  const results = [...structural.results];

  if (!structural.pass) {
    await hooks.failStage(job.stageRunId, {
      code: "VAL_BUILD",
      message: structural.results.find((r) => !r.pass)?.message ?? "Validation failed",
      details: { results },
    });
    return;
  }

  if (!skipBuild) {
    const workspace = await hooks.materialize(job.projectId, `build-${job.projectId}`);
    const presentationRoot = join(workspace, "presentation");
    const buildResult = await runPresentationBuild(presentationRoot);
    results.push({
      gate: "VITE-BUILD",
      pass: buildResult.pass,
      message: buildResult.message,
    });

    if (!buildResult.pass) {
      await hooks.failStage(job.stageRunId, {
        code: "VAL_BUILD",
        message: buildResult.message ?? "vite build failed",
        details: { results },
      });
      return;
    }
  } else {
    results.push({ gate: "VITE-BUILD", pass: true, message: "skipped (SKIP_BUILD=1)" });
  }

  const report = {
    pass: true,
    stageId: job.stageId,
    results,
    validatedAt: new Date().toISOString(),
  };

  const nextStage = job.stageId === "AUDIO_PREP" ? "REVIEW_AUDIO" : "DELIVER";

  await hooks.completeStage(job.stageRunId, {
    nextStage,
    artifacts: [
      {
        type: "VALIDATION_REPORT",
        logicalPath: "build/validation-report.json",
        content: JSON.stringify(report, null, 2),
        source: "stage",
      },
    ],
  });

  await hooks.emitEvent(job.projectId, "validate.completed", {
    stageRunId: job.stageRunId,
    gates: results.length,
  });
}
