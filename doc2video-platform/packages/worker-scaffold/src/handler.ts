import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { StageJobPayload, WorkerHooks } from "@doc2video/shared";
import {
  injectPreviewBridge,
  nodeScaffold,
  removeExampleChapter,
  walkDirectory,
} from "./scaffold.js";

export interface ScaffoldWorkerOptions {
  hooks: WorkerHooks;
  skillRoot: string;
  skipNpm?: boolean;
}

export async function runScaffoldJob(
  options: ScaffoldWorkerOptions,
  job: StageJobPayload,
): Promise<void> {
  const { hooks, skillRoot, skipNpm } = options;
  const project = await hooks.getProject(job.projectId);
  if (!project) {
    await hooks.failStage(job.stageRunId, {
      code: "PROJECT_NOT_FOUND",
      message: `Project ${job.projectId} not found`,
    });
    return;
  }

  await hooks.markStageRunning(job.stageRunId);

  const workspace = await hooks.materialize(job.projectId, `scaffold-${job.projectId}`);
  const presentationRoot = join(workspace, "presentation");
  const themeId = project.config.themeId;

  try {
    await nodeScaffold({
      skillRoot,
      targetDir: presentationRoot,
      themeId,
      skipNpm,
    });
    await removeExampleChapter(presentationRoot);
    await injectPreviewBridge(presentationRoot);

    const themeJson = await readFile(
      join(skillRoot, "themes", themeId, "theme.json"),
      "utf8",
    ).catch(() => JSON.stringify({ themeId }, null, 2));

    const files = await walkDirectory(presentationRoot);
    const artifacts = [
      {
        type: "THEME_MANIFEST",
        logicalPath: "content/theme.json",
        content: themeJson,
        source: "stage" as const,
      },
      ...await Promise.all(
        files.map(async (f) => ({
          type: "PRESENTATION_TREE" as const,
          logicalPath: `presentation/${f.relativePath}`,
          content: await readFile(f.absolutePath),
          source: "stage" as const,
        })),
      ),
    ];

    await hooks.completeStage(job.stageRunId, {
      nextStage: "CHAPTER_ANCHOR",
      artifacts,
    });

    await hooks.emitEvent(job.projectId, "scaffold.completed", {
      stageRunId: job.stageRunId,
      fileCount: files.length,
      themeId,
    });
  } catch (e) {
    await hooks.failStage(job.stageRunId, {
      code: "STAGE_FAILED",
      message: e instanceof Error ? e.message : String(e),
    });
  }
}
