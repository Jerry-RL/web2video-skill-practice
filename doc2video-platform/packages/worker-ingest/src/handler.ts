import type { StageJobPayload, WorkerHooks } from "@doc2video/shared";

const GARBLED_RATIO_THRESHOLD = 0.05;

function detectLowConfidence(text: string): {
  low: boolean;
  reasons: string[];
} {
  const reasons: string[] = [];
  const trimmed = text.trim();
  if (!trimmed) reasons.push("empty");

  const garbled = (trimmed.match(/[\uFFFD\u0000-\u0008]/g) ?? []).length;
  const ratio = trimmed.length ? garbled / trimmed.length : 1;
  if (ratio > GARBLED_RATIO_THRESHOLD) reasons.push("garbled_ratio");

  const hasHeading = /^#{1,3}\s+\S/m.test(trimmed) || /^第.+章/m.test(trimmed);
  if (!hasHeading && trimmed.length > 200) reasons.push("no_heading_structure");

  return { low: reasons.length > 0, reasons };
}

function normalizeArticle(raw: string, originalName?: string): string {
  let text = raw.replace(/\r\n/g, "\n").trim();
  if (!text.startsWith("#")) {
    const title = originalName?.replace(/\.[^.]+$/, "") ?? "Untitled";
    text = `# ${title}\n\n${text}`;
  }
  return text;
}

export async function runIngestJob(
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

  const sourcePath =
    project.inputType === "script_only"
      ? "content/script.md"
      : "source/article.md";

  const raw = await hooks.readArtifact(job.projectId, sourcePath);
  if (!raw) {
    await hooks.failStage(job.stageRunId, {
      code: "STAGE_FAILED",
      message: `Missing upload at ${sourcePath}`,
    });
    return;
  }

  const meta = project.inputType === "script_only"
    ? { inputType: "script_only" as const }
    : detectLowConfidence(raw);

  const article =
    project.inputType === "script_only"
      ? raw
      : normalizeArticle(raw);

  const extractionNotes = [
    "# Extraction Notes",
    "",
    `- inputType: ${project.inputType}`,
    `- ingestedAt: ${new Date().toISOString()}`,
    `- charCount: ${article.length}`,
    ...(meta && "reasons" in meta && meta.reasons.length
      ? [`- lowConfidenceReasons: ${meta.reasons.join(", ")}`]
      : []),
    "",
    "## Summary",
    "",
    article.split("\n").slice(0, 8).join("\n"),
  ].join("\n");

  const requiresSourceReview =
    project.inputType === "document" &&
    "low" in meta &&
    meta.low === true;

  const artifacts =
    project.inputType === "script_only"
      ? []
      : [
          {
            type: "ARTICLE",
            logicalPath: "source/article.md",
            content: article,
            source: "stage" as const,
          },
          {
            type: "EXTRACTION_NOTES",
            logicalPath: "source/extraction-notes.md",
            content: extractionNotes,
            source: "stage" as const,
          },
        ];

  await hooks.completeStage(job.stageRunId, {
    artifacts,
    requiresSourceReview,
    nextStage: requiresSourceReview ? "REVIEW_SOURCE" : "CONTENT_PLAN",
  });

  await hooks.emitEvent(job.projectId, "ingest.completed", {
    stageRunId: job.stageRunId,
    requiresSourceReview,
  });
}
