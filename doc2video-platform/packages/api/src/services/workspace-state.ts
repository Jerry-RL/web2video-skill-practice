import type { StageId } from "@doc2video/shared";
import type { PipelineRun } from "../domain.js";

export type StepStatus = "pending" | "active" | "done" | "skipped";

export interface WorkflowStep {
  id: string;
  phase: 1 | 2;
  label: string;
  description: string;
  status: StepStatus;
  /** Primary artifact logical path or special key */
  artifactKey?: string;
  reviewId?: string;
  chapterOrdinal?: number;
}

function stepStatus(
  order: number,
  activeOrder: number,
  done: boolean,
): StepStatus {
  if (done) return "done";
  if (order === activeOrder) return "active";
  if (order < activeOrder) return "done";
  return "pending";
}

const STAGE_ORDER: Record<string, number> = {
  draft: 0,
  ingesting: 1,
  awaiting_source_review: 2,
  content_plan: 3,
  awaiting_plan_review: 4,
  scaffolding: 5,
  chapter_anchor: 6,
  awaiting_anchor_review: 7,
  chapter_batch: 8,
  awaiting_chapter_review: 9,
  chapter_registry: 10,
  validating: 11,
  delivered: 12,
  failed: -1,
};

export function buildWorkflowSteps(
  projectStatus: string,
  run: PipelineRun | null,
  pendingReview: { id: string; kind: string; chapterId?: string } | null,
  artifactPaths: string[],
): WorkflowStep[] {
  const has = (p: string) => artifactPaths.some((k) => k === p || k.startsWith(p));
  const order = STAGE_ORDER[projectStatus] ?? 0;

  const steps: WorkflowStep[] = [
    {
      id: "source",
      phase: 1,
      label: "参考文档",
      description: "用户上传的原始材料",
      status: has("source/article.md") || has("content/script.md") ? "done" : order > 0 ? "active" : "pending",
      artifactKey: "source/article.md",
    },
    {
      id: "requirements",
      phase: 1,
      label: "输入要求",
      description: "口播风格、时长、受众等约束",
      status: has("content/requirements.md") ? "done" : order >= 0 ? (order === 0 ? "active" : "pending") : "pending",
      artifactKey: "content/requirements.md",
    },
    {
      id: "article",
      phase: 1,
      label: "归一化原文",
      description: "article.md — 视频信息源",
      status: has("content/article.md") ? "done" : stepStatus(2, order, false),
      artifactKey: "content/article.md",
    },
    {
      id: "script",
      phase: 1,
      label: "口播稿",
      description: "script.md — 节拍唯一真相",
      status: has("content/script.md") ? (pendingReview?.kind === "plan" ? "active" : "done") : stepStatus(3, order, false),
      artifactKey: "content/script.md",
    },
    {
      id: "outline",
      phase: 1,
      label: "开发计划",
      description: "outline.md — 章节与 step 切分",
      status: has("content/outline.md") ? (pendingReview?.kind === "plan" ? "active" : "done") : stepStatus(3, order, false),
      artifactKey: "content/outline.md",
    },
    {
      id: "plan_checkpoint",
      phase: 1,
      label: "Plan 确认",
      description: "Checkpoint Plan — 五项对齐",
      status:
        pendingReview?.kind === "plan"
          ? "active"
          : order > STAGE_ORDER.awaiting_plan_review!
            ? "done"
            : "pending",
      reviewId: pendingReview?.kind === "plan" ? pendingReview.id : undefined,
    },
    {
      id: "scaffold",
      phase: 2,
      label: "脚手架",
      description: "presentation 工程初始化",
      status: has("presentation/package.json") ? "done" : stepStatus(5, order, false),
      artifactKey: "presentation/",
    },
    {
      id: "anchor",
      phase: 2,
      label: "Anchor 章",
      description: "第 1 章硬验收",
      status:
        pendingReview?.kind === "chapter_anchor"
          ? "active"
          : run?.chapterProgress.some((c) => c.ordinal === 1 && c.status === "approved")
            ? "done"
            : stepStatus(6, order, false),
      reviewId: pendingReview?.kind === "chapter_anchor" ? pendingReview.id : undefined,
      chapterOrdinal: 1,
    },
    {
      id: "chapters",
      phase: 2,
      label: "其余章节",
      description: "CHAPTER_BATCH 批量开发",
      status:
        pendingReview?.kind === "chapter"
          ? "active"
          : run?.chapterProgress.every((c) => c.status === "approved") &&
              (run.chapterProgress.length ?? 0) > 1
            ? "done"
            : stepStatus(8, order, false),
      reviewId: pendingReview?.kind === "chapter" ? pendingReview.id : undefined,
    },
    {
      id: "delivery",
      phase: 2,
      label: "交付包",
      description: "可录屏 zip + README",
      status: projectStatus === "delivered" ? "done" : stepStatus(12, order, false),
      artifactKey: "delivery/",
    },
  ];

  return steps;
}

export function stageToPhase(stage: StageId | null): 1 | 2 {
  if (!stage) return 1;
  const phase2: StageId[] = [
    "SCAFFOLD",
    "CHAPTER_ANCHOR",
    "REVIEW_ANCHOR",
    "CHAPTER_BATCH",
    "REVIEW_CHAPTER",
    "CHAPTER_REGISTRY",
    "VALIDATE",
    "AUDIO_PREP",
    "DELIVER",
  ];
  return phase2.includes(stage) ? 2 : 1;
}
