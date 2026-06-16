import type { StageJobPayload, WorkerHooks } from "@doc2video/shared";
import { createDeliveryZip } from "./zip.js";

export async function runDeliverJob(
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

  if (job.stageId !== "DELIVER") {
    await hooks.failStage(job.stageRunId, {
      code: "STAGE_FAILED",
      message: `Deliver worker does not handle ${job.stageId}`,
    });
    return;
  }

  await hooks.markStageRunning(job.stageRunId);

  const validation = await hooks.readArtifact(
    job.projectId,
    "build/validation-report.json",
  );
  if (!validation) {
    await hooks.failStage(job.stageRunId, {
      code: "STAGE_FAILED",
      message: "VALIDATE must complete before DELIVER",
    });
    return;
  }

  const workspace = await hooks.materialize(job.projectId, `deliver-${job.projectId}`);
  const ts = Date.now();
  const zip = await createDeliveryZip(workspace, ["content", "presentation"]);
  const logicalPath = `delivery/bundle-${ts}.zip`;

  await hooks.completeStage(job.stageRunId, {
    artifacts: [
      {
        type: "DELIVERY_BUNDLE",
        logicalPath,
        content: zip,
        source: "stage",
        metadata: { bytes: zip.length, createdAt: new Date(ts).toISOString() },
      },
      {
        type: "DELIVERY_BUNDLE",
        logicalPath: "delivery/README-DELIVERY.md",
        content: `# doc2video delivery\n\nBundle: ${logicalPath}\n`,
        source: "stage",
      },
    ],
  });

  await hooks.emitEvent(job.projectId, "delivery.ready", {
    stageRunId: job.stageRunId,
    logicalPath,
    bytes: zip.length,
  });
}
