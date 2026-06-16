import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, ApiError } from "../api.js";
import { StatusBadge } from "../components/StatusBadge.js";
import { ChatWorkspaceLayout } from "../components/workspace/ChatWorkspaceLayout.js";
import { DialoguePanel } from "../components/workspace/DialoguePanel.js";
import { PreviewPanel } from "../components/workspace/PreviewPanel.js";
import type { WorkspaceState } from "../types/workspace.js";

export const ProjectWorkspacePage = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [workspace, setWorkspace] = useState<WorkspaceState | null>(null);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState<ApiError | null>(null);
  const [alternatives, setAlternatives] = useState<
    Array<{ id: string; title: string; status: string }>
  >([]);
  const stopPolling = useRef(false);

  const refresh = useCallback(async () => {
    if (!id || stopPolling.current) return;
    try {
      const ws = await api.getWorkspace(id);
      setWorkspace(ws);
      setLoadError(null);
      stopPolling.current = false;
    } catch (e) {
      const err = e instanceof ApiError ? e : new ApiError(String(e));
      setLoadError(err);
      if (err.isProjectNotFound) {
        stopPolling.current = true;
        try {
          setAlternatives(await api.listProjects());
        } catch {
          setAlternatives([]);
        }
      }
    }
  }, [id]);

  useEffect(() => {
    if (!id) return;
    stopPolling.current = false;
    setWorkspace(null);
    setLoadError(null);
    setAlternatives([]);
    void refresh();
    const t = setInterval(() => {
      if (!stopPolling.current) void refresh();
    }, 2500);
    return () => clearInterval(t);
  }, [id, refresh]);

  useEffect(() => {
    if (!id) return;
    const isChapterReview =
      workspace?.pendingReview?.kind === "chapter_anchor" ||
      workspace?.pendingReview?.kind === "chapter";
    if (isChapterReview) {
      void api.pinSandbox(id, true);
      return () => {
        void api.pinSandbox(id, false);
      };
    }
  }, [id, workspace?.pendingReview?.kind]);

  const handleSend = async (content: string) => {
    if (!id) return;
    setBusy(true);
    try {
      await api.sendDialogue(id, content);
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  const handleUpload = async (file: File, requirements?: string) => {
    if (!id) return;
    setBusy(true);
    try {
      await api.setupWorkspace(id, { file, requirements });
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  const handleStartPipeline = async () => {
    if (!id) return;
    setBusy(true);
    try {
      await api.startPipeline(id);
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmPlan = async () => {
    if (!id) return;
    setBusy(true);
    try {
      await api.confirmPlan(id);
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  const handleRefinePlan = async () => {
    if (!id) return;
    setBusy(true);
    try {
      await api.refinePlan(id, "请根据对话中的最新反馈优化口播稿与 Outline");
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  const handleChapterDecision = async (
    reviewId: string,
    decision: "approve" | "reject",
  ) => {
    if (!id) return;
    setBusy(true);
    try {
      await api.chapterDecision(id, reviewId, decision);
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  const handleWakeSandbox = async () => {
    if (!id) return;
    setBusy(true);
    try {
      await api.wakeSandbox(id);
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  if (!id) return null;

  if (loadError && !workspace) {
    const notFound = loadError.isProjectNotFound;
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
        <p className="text-sm text-red-300">
          {notFound ? "项目不存在（链接已失效）" : "工作区加载失败"}
        </p>
        <p className="max-w-md text-xs text-[var(--text-subtle)]">
          {notFound ? (
            <>
              地址中的项目 ID{" "}
              <code className="text-[10px] text-zinc-400">{id}</code>{" "}
              在 API 中找不到。API 重启后内存项目会清空，旧书签会失效。
            </>
          ) : (
            loadError.message
          )}
        </p>

        {alternatives.length > 0 && (
          <div className="w-full max-w-md space-y-2 text-left">
            <p className="text-xs font-medium text-[var(--text-muted)]">
              当前可用项目：
            </p>
            {alternatives.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => navigate(`/projects/${p.id}`)}
                className="flex w-full items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-left hover:border-[var(--accent)]/40"
              >
                <span className="text-sm text-white">{p.title}</span>
                <span className="text-[10px] text-[var(--text-subtle)]">
                  {p.status}
                </span>
              </button>
            ))}
          </div>
        )}

        <div className="flex gap-2">
          <Link
            to="/"
            className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs text-[var(--text-muted)] hover:text-white"
          >
            返回项目列表
          </Link>
          {!notFound && (
            <button
              type="button"
              onClick={() => {
                stopPolling.current = false;
                void refresh();
              }}
              className="rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs text-white"
            >
              重试
            </button>
          )}
        </div>
      </div>
    );
  }

  if (!workspace) {
    return (
      <div className="flex flex-1 items-center justify-center text-sm text-[var(--text-muted)]">
        加载工作区…
      </div>
    );
  }

  const hasSource =
    Boolean(workspace.artifacts.sourceArticle) ||
    Boolean(workspace.artifacts.script);
  const canStartPipeline = hasSource && !workspace.pipeline;
  const canConfirmPlan = workspace.pendingReview?.kind === "plan";
  const canRefinePlan = workspace.pendingReview?.kind === "plan";
  const canUpload = !workspace.pipeline;

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col overflow-hidden">
      <div className="flex h-10 shrink-0 items-center justify-between border-b border-[var(--border)] bg-[var(--sidebar)] px-4">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            to="/"
            className="shrink-0 text-xs text-[var(--text-muted)] hover:text-white"
          >
            ← 项目
          </Link>
          <h1 className="truncate text-sm font-semibold text-white">
            {workspace.project.title}
          </h1>
          <StatusBadge status={workspace.project.status} />
        </div>
      </div>

      <ChatWorkspaceLayout
        dialogue={
          <DialoguePanel
            messages={workspace.dialogue}
            busy={busy}
            canUpload={canUpload}
            canStartPipeline={canStartPipeline}
            canConfirmPlan={canConfirmPlan}
            canRefinePlan={canRefinePlan}
            onSend={handleSend}
            onUpload={handleUpload}
            onConfirmPlan={handleConfirmPlan}
            onRefinePlan={handleRefinePlan}
            onStartPipeline={handleStartPipeline}
          />
        }
        main={
          <PreviewPanel
            workspace={workspace}
            projectId={id}
            busy={busy}
            onWakeSandbox={handleWakeSandbox}
            onChapterDecision={handleChapterDecision}
          />
        }
      />
    </div>
  );
};
