import type { StageId } from "@doc2video/shared";
import type { PipelineRun, StageRun } from "../domain.js";

export interface ExecutionStage {
  stageId: StageId;
  label: string;
  status: "pending" | "running" | "succeeded" | "failed" | "blocked" | "skipped";
  finishedAt?: string;
}

const STAGE_LABELS: Record<StageId, string> = {
  INGEST: "文档解析",
  REVIEW_SOURCE: "源材料审核",
  CONTENT_PLAN: "生成口播稿 & Outline",
  REVIEW_PLAN: "Plan 审核",
  SCAFFOLD: "脚手架搭建",
  CHAPTER_ANCHOR: "Anchor 章开发",
  REVIEW_ANCHOR: "Anchor 章审核",
  CHAPTER_BATCH: "批量章节开发",
  REVIEW_CHAPTER: "章节审核",
  CHAPTER_REGISTRY: "章节注册表合并",
  AUDIO_PREP: "音频准备",
  REVIEW_AUDIO: "音频审核",
  AUDIO_SYNTH: "音频合成",
  VALIDATE: "L1 校验",
  DELIVER: "打包交付",
};

/** MVP profile — matches doc2video-presentation-v1 without audio optional skip */
const EXECUTION_PROFILE: StageId[] = [
  "INGEST",
  "CONTENT_PLAN",
  "REVIEW_PLAN",
  "SCAFFOLD",
  "CHAPTER_ANCHOR",
  "REVIEW_ANCHOR",
  "CHAPTER_BATCH",
  "REVIEW_CHAPTER",
  "CHAPTER_REGISTRY",
  "VALIDATE",
  "DELIVER",
];

export function buildExecutionTimeline(
  run: PipelineRun | null,
  stageRuns: StageRun[],
): ExecutionStage[] {
  const currentIdx = run
    ? EXECUTION_PROFILE.indexOf(run.currentStage as StageId)
    : -1;

  return EXECUTION_PROFILE.map((stageId, idx) => {
    const label = STAGE_LABELS[stageId];
    const stageRun = stageRuns
      .filter((s) => s.stageId === stageId)
      .sort(
        (a, b) =>
          (b.finishedAt?.getTime() ?? 0) - (a.finishedAt?.getTime() ?? 0),
      )[0];

    if (stageRun?.status === "failed") {
      return {
        stageId,
        label,
        status: "failed" as const,
        finishedAt: stageRun.finishedAt?.toISOString(),
      };
    }

    if (stageRun?.status === "succeeded") {
      return {
        stageId,
        label,
        status: "succeeded" as const,
        finishedAt: stageRun.finishedAt?.toISOString(),
      };
    }

    if (!run) {
      return { stageId, label, status: "pending" as const };
    }

    if (idx < currentIdx) {
      return {
        stageId,
        label,
        status: "succeeded" as const,
        finishedAt: stageRun?.finishedAt?.toISOString(),
      };
    }

    if (idx === currentIdx) {
      if (run.status === "blocked") {
        return { stageId, label, status: "blocked" as const };
      }
      if (run.status === "failed") {
        return { stageId, label, status: "failed" as const };
      }
      return { stageId, label, status: "running" as const };
    }

    return { stageId, label, status: "pending" as const };
  });
}

export interface ExecutionEvent {
  id: number;
  type: string;
  message: string;
  createdAt: string;
}

const EVENT_MESSAGES: Record<string, string> = {
  "stage.queued": "阶段已入队",
  "stage.completed": "阶段完成",
  "stage.failed": "阶段失败",
  "review.approved": "审核通过",
  "review.rejected": "审核退回",
  "pipeline.completed": "流水线完成",
  "sandbox.state": "沙箱状态更新",
};

export function formatExecutionEvents(
  events: Array<{ id: number; type: string; payload: Record<string, unknown>; createdAt: Date }>,
): ExecutionEvent[] {
  return events.slice(-15).reverse().map((e) => {
    const base = EVENT_MESSAGES[e.type] ?? e.type;
    const stageId = e.payload.stageId as string | undefined;
    const next = e.payload.next as string | undefined;
    const message = stageId
      ? `${base} · ${stageId}${next ? ` → ${next}` : ""}`
      : base;
    return {
      id: e.id,
      type: e.type,
      message,
      createdAt: e.createdAt.toISOString(),
    };
  });
}
