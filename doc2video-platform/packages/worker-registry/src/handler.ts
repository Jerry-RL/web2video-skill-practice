import { readFile } from "node:fs/promises";
import { join } from "node:path";
import {
  bumpStorageKey,
  generateChaptersTs,
  parseOutline,
  type StageJobPayload,
  type WorkerHooks,
} from "@doc2video/shared";

export async function runRegistryJob(
  hooks: WorkerHooks,
  job: StageJobPayload,
): Promise<void> {
  const project = await hooks.getProject(job.projectId);
  if (!project) {
    await hooks.failStage(job.stageRunId, {
      code: "PROJECT_NOT_FOUND",
      message: `Project ${job.projectId} not found`,
    });
    return;
  }

  await hooks.markStageRunning(job.stageRunId);

  const outlineRaw = await hooks.readArtifact(job.projectId, "content/outline.md");
  if (!outlineRaw) {
    await hooks.failStage(job.stageRunId, {
      code: "VAL_OUTLINE_STRUCT",
      message: "Missing outline for registry merge",
    });
    return;
  }

  const parsed = parseOutline(outlineRaw);
  const workspace = await hooks.materialize(job.projectId, `registry-${job.projectId}`);

  const chaptersTs = generateChaptersTs(parsed.chapters);
  const stepperPath = "presentation/src/hooks/useStepper.ts";
  const stepperRaw =
    (await hooks.readArtifact(job.projectId, stepperPath)) ??
    (await readFile(join(workspace, stepperPath), "utf8").catch(() => null));

  if (!stepperRaw) {
    await hooks.failStage(job.stageRunId, {
      code: "STAGE_FAILED",
      message: "Missing useStepper.ts for STORAGE_KEY bump",
    });
    return;
  }

  const bumpedStepper = bumpStorageKey(stepperRaw);

  await hooks.completeStage(job.stageRunId, {
    nextStage: "VALIDATE",
    artifacts: [
      {
        type: "CHAPTERS_REGISTRY",
        logicalPath: "presentation/src/registry/chapters.ts",
        content: chaptersTs,
        source: "stage",
      },
      {
        type: "PRESENTATION_TREE",
        logicalPath: stepperPath,
        content: bumpedStepper,
        source: "stage",
        metadata: { bump: "STORAGE_KEY" },
      },
    ],
  });

  await hooks.emitEvent(job.projectId, "registry.merged", {
    stageRunId: job.stageRunId,
    chapters: parsed.chapters.length,
  });
}
