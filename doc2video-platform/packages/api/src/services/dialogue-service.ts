import { randomUUID } from "node:crypto";
import type { StageId } from "@doc2video/shared";

export type DialogueRole = "user" | "assistant" | "system";

export interface DialogueMessage {
  id: string;
  projectId: string;
  role: DialogueRole;
  content: string;
  /** Skill phase hint for UI */
  phase?: 1 | 2;
  stepId?: string;
  createdAt: string;
}

const messagesByProject = new Map<string, DialogueMessage[]>();
const syncKeys = new Map<string, string>();

const STAGE_PROMPTS: Partial<Record<StageId, string>> = {
  INGEST: "正在解析参考文档，生成归一化 article.md…",
  REVIEW_SOURCE: "源材料已就绪。请核对归一化结果，确认无误后我将生成口播稿与 Outline。",
  CONTENT_PLAN: "正在按 Skill 流程生成 script.md + outline.md（口播稿 + 开发计划）…",
  REVIEW_PLAN:
    "Checkpoint Plan：请对齐口播稿、Outline、主题与开发模式。可在右侧编辑文档，或在对话中说明修改意见后点「继续优化」。满意后点「确认 Plan」。",
  SCAFFOLD: "Plan 已通过，正在搭建 presentation 脚手架…",
  CHAPTER_ANCHOR: "正在开发 Anchor 章（第 1 章硬验收节点）…",
  REVIEW_ANCHOR:
    "Anchor 章已完成。请在右侧预览沙箱，确认视觉与节拍。通过后进入其余章节开发。",
  CHAPTER_BATCH: "正在批量开发其余章节…",
  REVIEW_CHAPTER: "章节待审核。请在右侧预览并确认。",
  CHAPTER_REGISTRY: "正在合并 chapters.ts 注册表…",
  VALIDATE: "正在执行 L1 校验（编译 / 结构 / 对齐）…",
  AUDIO_PREP: "准备音频合成（可选阶段）…",
  DELIVER: "正在打包交付 zip…",
};

export class DialogueService {
  list(projectId: string): DialogueMessage[] {
    return [...(messagesByProject.get(projectId) ?? [])].sort(
      (a, b) => a.createdAt.localeCompare(b.createdAt),
    );
  }

  append(
    projectId: string,
    role: DialogueRole,
    content: string,
    meta?: { phase?: 1 | 2; stepId?: string },
  ): DialogueMessage {
    const msg: DialogueMessage = {
      id: randomUUID(),
      projectId,
      role,
      content,
      phase: meta?.phase,
      stepId: meta?.stepId,
      createdAt: new Date().toISOString(),
    };
    const list = messagesByProject.get(projectId) ?? [];
    list.push(msg);
    messagesByProject.set(projectId, list);
    return msg;
  }

  ensureWelcome(projectId: string, title: string): void {
    if ((messagesByProject.get(projectId)?.length ?? 0) > 0) return;
    this.append(
      projectId,
      "assistant",
      `你好，我们将为「${title}」制作可录屏网页视频。\n\n**第一步**：上传参考文档（article / 资料），并在对话中说明口播风格、时长、受众等要求。\n\n**第二步**：确认归一化口播稿与 Outline 后，严格按 Skill 流程进入章节开发与交付。`,
      { phase: 1, stepId: "welcome" },
    );
  }

  syncPipelineState(
    projectId: string,
    currentStage: StageId | null,
    status: string | null,
    pendingReviewKind?: string,
  ): DialogueMessage | null {
    const key = `${currentStage ?? "none"}:${status ?? "none"}:${pendingReviewKind ?? ""}`;
    if (syncKeys.get(projectId) === key) return null;
    syncKeys.set(projectId, key);

    if (!currentStage) return null;

    const prompt = STAGE_PROMPTS[currentStage];
    if (!prompt) return null;

    const phase = ["SCAFFOLD", "CHAPTER_ANCHOR", "REVIEW_ANCHOR", "CHAPTER_BATCH", "REVIEW_CHAPTER", "CHAPTER_REGISTRY", "VALIDATE", "AUDIO_PREP", "DELIVER"].includes(
      currentStage,
    )
      ? 2
      : 1;

    return this.append(projectId, "system", prompt, {
      phase: phase as 1 | 2,
      stepId: currentStage.toLowerCase(),
    });
  }

  replyToUser(
    projectId: string,
    userText: string,
    ctx: {
      currentStage: StageId | null;
      hasPendingPlanReview: boolean;
      hasPendingChapterReview: boolean;
    },
  ): DialogueMessage {
    const trimmed = userText.trim();
    let reply =
      "已记录你的反馈。请在右侧查看/编辑对应产出物；需要重新生成时，使用下方快捷操作。";

    if (!ctx.currentStage) {
      reply =
        "项目尚未启动流水线。请先上传参考文档，填写要求，然后点击「上传并启动」。";
    } else if (ctx.hasPendingPlanReview) {
      reply = `收到 Plan 阶段反馈：「${trimmed.slice(0, 120)}${trimmed.length > 120 ? "…" : ""}」\n\n你可以：\n1. 在右侧直接编辑口播稿 / Outline\n2. 点击「继续优化」触发 CONTENT_PLAN 重跑\n3. 满意后点击「确认 Plan」进入开发`;
    } else if (ctx.hasPendingChapterReview) {
      reply = `收到章节审核反馈。请在右侧沙箱预览中检查效果；确认后批准，或说明退回原因。`;
    } else if (ctx.currentStage === "CONTENT_PLAN") {
      reply = "正在生成归一化文档，请稍候…";
    }

    return this.append(projectId, "assistant", reply, {
      phase: ctx.currentStage && ["SCAFFOLD", "CHAPTER_ANCHOR"].includes(ctx.currentStage) ? 2 : 1,
    });
  }

  clearForTests(): void {
    messagesByProject.clear();
    syncKeys.clear();
  }
}

export const dialogueService = new DialogueService();
