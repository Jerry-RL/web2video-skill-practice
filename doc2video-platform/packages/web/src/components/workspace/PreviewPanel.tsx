import { useMemo } from "react";
import { MarkdownPreview } from "../MarkdownPreview.js";
import { SandboxPreview } from "../SandboxPreview.js";
import type { WorkspaceState } from "../../types/workspace.js";
import { sandboxAvailable } from "../../utils/preview-content.js";

interface PreviewPanelProps {
  workspace: WorkspaceState;
  projectId: string;
  busy: boolean;
  onWakeSandbox: () => Promise<void>;
  onChapterDecision: (
    reviewId: string,
    decision: "approve" | "reject",
  ) => Promise<void>;
}

function documentContent(workspace: WorkspaceState): {
  content: string;
  label: string;
} | null {
  const { artifacts } = workspace;
  if (artifacts.script) {
    return { content: artifacts.script, label: "口播稿" };
  }
  if (artifacts.outline) {
    return { content: artifacts.outline, label: "开发计划" };
  }
  if (artifacts.sourceArticle) {
    return { content: artifacts.sourceArticle, label: "参考文档" };
  }
  if (artifacts.article) {
    return { content: artifacts.article, label: "归一化原文" };
  }
  if (artifacts.requirements) {
    return { content: artifacts.requirements, label: "制作要求" };
  }
  return null;
}

export const PreviewPanel = ({
  workspace,
  projectId,
  busy,
  onWakeSandbox,
  onChapterDecision,
}: PreviewPanelProps) => {
  const cr = workspace.chapterReview;
  const preview = workspace.preview;
  const hasSandbox = sandboxAvailable(workspace);
  const canWake = workspace.preview?.canWakeSandbox ?? false;
  const sandboxUrl = preview?.sandboxUrl ?? cr?.sandboxUrl ?? null;
  const chapterIndex =
    preview?.chapterOrdinal !== undefined
      ? preview.chapterOrdinal - 1
      : cr?.chapter
        ? cr.chapter.ordinal - 1
        : undefined;

  const mode = useMemo(() => {
    if (workspace.preview?.mode === "delivery" && workspace.delivery) {
      return "delivery" as const;
    }
    if (hasSandbox || canWake) {
      return "web" as const;
    }
    const doc = documentContent(workspace);
    if (doc) return "document" as const;
    return "empty" as const;
  }, [workspace, hasSandbox, canWake]);

  const doc = documentContent(workspace);

  const renderBody = () => {
    if (mode === "delivery" && workspace.delivery) {
      return (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6">
          <div className="w-full max-w-sm rounded-2xl border border-emerald-900/40 bg-emerald-950/20 p-6 text-center">
            <p className="text-base font-medium text-emerald-300">最终交付包</p>
            <p className="mt-2 text-xs text-[var(--text-subtle)]">
              {workspace.delivery.logicalPath}
            </p>
            <a
              href={workspace.delivery.downloadUrl}
              className="mt-4 inline-block rounded-xl bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-600"
              download
            >
              下载 ZIP
            </a>
          </div>
        </div>
      );
    }

    if (mode === "web") {
      if (!sandboxUrl) {
        return (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
            <div
              className="flex w-full max-w-2xl items-center justify-center rounded-xl border border-dashed border-[var(--border)] bg-black/40 text-[var(--text-subtle)]"
              style={{ aspectRatio: "16 / 9" }}
            >
              16:9 Web 预览
            </div>
            {canWake ? (
              <>
                <p className="text-xs text-[var(--text-muted)]">
                  沙箱未启动（首次约需 1–2 分钟）
                </p>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void onWakeSandbox()}
                  className="rounded-xl bg-gradient-to-r from-[var(--gradient-start)] to-[var(--gradient-end)] px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                >
                  {busy ? "正在启动…" : "启动预览"}
                </button>
              </>
            ) : (
              <p className="text-xs text-[var(--text-muted)]">
                确认 Plan 并生成 Web 工程后可预览
              </p>
            )}
          </div>
        );
      }

      return (
        <SandboxPreview
          projectId={projectId}
          previewUrl={sandboxUrl}
          chapterIndex={chapterIndex}
        />
      );
    }

    if (mode === "document" && doc) {
      return (
        <MarkdownPreview
          content={doc.content}
          emptyText="暂无内容"
          className="min-h-0 flex-1"
        />
      );
    }

    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center text-[var(--text-muted)]">
        <div className="rounded-2xl border border-dashed border-[var(--border)] px-8 py-10">
          <p className="text-sm">预览区</p>
          <p className="mt-2 max-w-xs text-xs text-[var(--text-subtle)]">
            将 Markdown 文档拖入左侧对话区，或在对话中说明要求后开始生成
          </p>
        </div>
      </div>
    );
  };

  const subtitle =
    mode === "web"
      ? sandboxUrl
        ? "Web · 16:9 沙箱"
        : "Web · 待启动"
      : mode === "document"
        ? `${doc?.label ?? "文档"} · Markdown`
        : mode === "delivery"
          ? "交付包"
          : "等待内容";

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="flex shrink-0 items-center justify-between border-b border-[var(--border)] px-4 py-3">
        <div>
          <h2 className="text-sm font-medium text-white">预览</h2>
          <p className="text-[10px] text-[var(--text-subtle)]">{subtitle}</p>
        </div>
      </div>

      <div className="canvas-texture flex min-h-0 flex-1 flex-col overflow-hidden">
        {renderBody()}
      </div>

      {mode === "web" && cr?.reviewId && sandboxUrl && (
        <div className="flex shrink-0 gap-2 border-t border-[var(--border)] p-3">
          <button
            type="button"
            disabled={busy}
            onClick={() => void onChapterDecision(cr.reviewId, "approve")}
            className="flex-1 rounded-xl bg-emerald-600 py-2 text-xs font-medium text-white disabled:opacity-50"
          >
            批准章节
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void onChapterDecision(cr.reviewId, "reject")}
            className="flex-1 rounded-xl border border-[var(--border)] py-2 text-xs text-[var(--text-muted)] disabled:opacity-50"
          >
            退回
          </button>
        </div>
      )}
    </div>
  );
};
