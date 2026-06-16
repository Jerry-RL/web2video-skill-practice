import {
  parseOutline,
  resolveAfterAnchorApprove,
  resolveAfterChapterApprove,
  type ChapterProgress,
  type OutlineChapter,
} from "@doc2video/shared";
import type { PipelineRun } from "../domain.js";

export function chapterProgressFromOutline(
  chapters: OutlineChapter[],
): ChapterProgress[] {
  return chapters.map((ch) => ({
    chapterId: ch.id,
    ordinal: ch.ordinal,
    slug: ch.id,
    folderName: ch.folderName,
    title: ch.title,
    status: "pending" as const,
  }));
}

export async function parseOutlineFromArtifact(
  readOutline: () => Promise<string | null>,
): Promise<OutlineChapter[]> {
  const raw = await readOutline();
  if (!raw) return [];
  return parseOutline(raw).chapters;
}

export function resolveAnchorApproveNext(
  totalChapters: number,
): ReturnType<typeof resolveAfterAnchorApprove> {
  return resolveAfterAnchorApprove(totalChapters);
}

export function resolveChapterApproveNext(
  approvedOrdinal: number,
  totalChapters: number,
) {
  return resolveAfterChapterApprove(approvedOrdinal, totalChapters);
}

export function updateChapterStatus(
  progress: ChapterProgress[],
  ordinal: number,
  status: ChapterProgress["status"],
): ChapterProgress[] {
  return progress.map((ch) =>
    ch.ordinal === ordinal ? { ...ch, status } : ch,
  );
}

export function approveAnchorChapter(
  progress: ChapterProgress[],
): ChapterProgress[] {
  return updateChapterStatus(progress, 1, "approved");
}

export function chapterForBatch(
  _progress: ChapterProgress[],
  cursor: number | undefined,
  chapters: OutlineChapter[],
): OutlineChapter | undefined {
  const ordinal = cursor ?? 2;
  return chapters.find((c) => c.ordinal === ordinal);
}

export function totalChapters(run: PipelineRun): number {
  return run.chapterProgress.length;
}

export function pendingReviewChapterId(
  progress: ChapterProgress[],
  ordinal?: number,
): string | undefined {
  const ch = ordinal
    ? progress.find((p) => p.ordinal === ordinal)
    : progress.find((p) => p.status === "awaiting_review");
  return ch?.chapterId;
}
