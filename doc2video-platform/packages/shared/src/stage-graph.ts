import type { ReviewKind, StageId } from "./types.js";

export type StageType = "auto" | "human";

export interface StageDef {
  id: StageId;
  type: StageType;
  reviewKind?: ReviewKind;
  jobName?: string;
  /** After human approve */
  onApprove?: StageId;
  /** Default reject jump target */
  onReject?: StageId;
}

export const STAGE_GRAPH: Record<StageId, StageDef> = {
  INGEST: { id: "INGEST", type: "auto", jobName: "ingest" },
  REVIEW_SOURCE: {
    id: "REVIEW_SOURCE",
    type: "human",
    reviewKind: "source",
    onApprove: "CONTENT_PLAN",
    onReject: "INGEST",
  },
  CONTENT_PLAN: { id: "CONTENT_PLAN", type: "auto", jobName: "agent" },
  REVIEW_PLAN: {
    id: "REVIEW_PLAN",
    type: "human",
    reviewKind: "plan",
    onApprove: "SCAFFOLD",
    onReject: "CONTENT_PLAN",
  },
  SCAFFOLD: { id: "SCAFFOLD", type: "auto", jobName: "scaffold" },
  CHAPTER_ANCHOR: { id: "CHAPTER_ANCHOR", type: "auto", jobName: "agent" },
  REVIEW_ANCHOR: {
    id: "REVIEW_ANCHOR",
    type: "human",
    reviewKind: "chapter_anchor",
    onApprove: "CHAPTER_BATCH",
    onReject: "CHAPTER_ANCHOR",
  },
  CHAPTER_BATCH: { id: "CHAPTER_BATCH", type: "auto", jobName: "agent" },
  REVIEW_CHAPTER: {
    id: "REVIEW_CHAPTER",
    type: "human",
    reviewKind: "chapter",
    onApprove: "CHAPTER_BATCH",
    onReject: "CHAPTER_BATCH",
  },
  CHAPTER_REGISTRY: {
    id: "CHAPTER_REGISTRY",
    type: "auto",
    jobName: "registry",
  },
  AUDIO_PREP: { id: "AUDIO_PREP", type: "auto", jobName: "build" },
  REVIEW_AUDIO: {
    id: "REVIEW_AUDIO",
    type: "human",
    reviewKind: "audio",
    onApprove: "AUDIO_SYNTH",
    onReject: "AUDIO_PREP",
  },
  AUDIO_SYNTH: { id: "AUDIO_SYNTH", type: "auto", jobName: "audio" },
  VALIDATE: { id: "VALIDATE", type: "auto", jobName: "build" },
  DELIVER: { id: "DELIVER", type: "auto", jobName: "deliver" },
};

export const PIPELINE_PROFILES = {
  "doc2video-presentation-v1": [
    "INGEST",
    "REVIEW_SOURCE",
    "CONTENT_PLAN",
    "REVIEW_PLAN",
    "SCAFFOLD",
    "CHAPTER_ANCHOR",
    "REVIEW_ANCHOR",
    "CHAPTER_BATCH",
    "REVIEW_CHAPTER",
    "CHAPTER_REGISTRY",
    "AUDIO_PREP",
    "REVIEW_AUDIO",
    "AUDIO_SYNTH",
    "VALIDATE",
    "DELIVER",
  ] as StageId[],
} as const;

export type PipelineProfileId = keyof typeof PIPELINE_PROFILES;

export function isHumanStage(stageId: StageId): boolean {
  return STAGE_GRAPH[stageId].type === "human";
}

/**
 * After REVIEW_ANCHOR: single-chapter outline skips BATCH loop.
 */
export function resolveAfterAnchorApprove(totalChapters: number): StageId {
  return totalChapters <= 1 ? "CHAPTER_REGISTRY" : "CHAPTER_BATCH";
}

/**
 * After REVIEW_CHAPTER approve: more chapters → BATCH; else REGISTRY.
 */
export function resolveAfterChapterApprove(
  approvedOrdinal: number,
  totalChapters: number,
): StageId {
  return approvedOrdinal >= totalChapters ? "CHAPTER_REGISTRY" : "CHAPTER_BATCH";
}

/** Next chapter ordinal to generate (1-based). Anchor = chapter 1. */
export function nextChapterOrdinal(
  chapterCursor: number | undefined,
  totalChapters: number,
): number | null {
  const start = chapterCursor ?? 2;
  if (totalChapters <= 1) return null;
  if (start > totalChapters) return null;
  return start;
}
