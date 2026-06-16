import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, type DeliveryInfo, type PipelineState } from "../api.js";
import { StatusBadge } from "../components/StatusBadge.js";
import { WorkspaceLayout } from "../components/WorkspaceLayout.js";

export const ProjectPipelinePage = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const [pipeline, setPipeline] = useState<PipelineState | null>(null);
  const [projectTitle, setProjectTitle] = useState("");
  const [projectStatus, setProjectStatus] = useState("");
  const [delivery, setDelivery] = useState<DeliveryInfo | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;

    const tick = async () => {
      const [pipe, proj] = await Promise.all([
        api.getPipeline(id),
        api.getProject(id),
      ]);
      setPipeline(pipe);
      setProjectTitle(proj.project.title);
      setProjectStatus(proj.project.status);

      if (proj.project.status === "delivered") {
        try {
          setDelivery(await api.getDelivery(id));
        } catch {
          setDelivery(null);
        }
      }
    };

    void tick();
    const t = setInterval(() => void tick(), 2000);
    return () => clearInterval(t);
  }, [id]);

  if (!id) return null;

  const review = pipeline?.pendingReview;
  const reviewHref =
    review?.kind === "plan"
      ? `/projects/${id}/plan`
      : review?.kind === "chapter_anchor" || review?.kind === "chapter"
        ? `/projects/${id}/chapters/${review.id}`
        : null;

  const handleUploadAndStart = async () => {
    const file = fileRef.current?.files?.[0];
    if (!file) {
      setError("请选择 article.md 或 script.md");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.uploadFile(id, file);
      await api.startPipeline(id);
      fileRef.current!.value = "";
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const handleStartOnly = async () => {
    setBusy(true);
    setError(null);
    try {
      await api.startPipeline(id);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const sidebar = (
    <div className="flex h-full flex-col p-4 space-y-4">
      <Link
        to="/"
        className="inline-flex text-xs text-[var(--text-muted)] hover:text-white"
      >
        ← 项目列表
      </Link>

      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <h1 className="text-lg font-semibold text-white">
            {projectTitle || "Pipeline"}
          </h1>
          {projectStatus && <StatusBadge status={projectStatus} />}
        </div>
        <p className="truncate font-mono text-xs text-[var(--text-subtle)]">{id}</p>
      </div>

      {!pipeline?.run && (
        <div className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-3">
          <p className="text-xs font-medium text-[var(--text-muted)]">启动流水线</p>
          <input
            ref={fileRef}
            type="file"
            accept=".md,text/markdown"
            className="block w-full text-xs text-[var(--text-muted)] file:mr-2 file:rounded-lg file:border-0 file:bg-[var(--canvas)] file:px-2 file:py-1.5 file:text-xs file:text-zinc-200"
            aria-label="上传文档"
          />
          <div className="flex flex-col gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleUploadAndStart()}
              className="rounded-xl bg-gradient-to-r from-[var(--gradient-start)] to-[var(--gradient-end)] py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              上传并启动
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleStartOnly()}
              className="rounded-xl border border-[var(--border)] py-2 text-sm text-[var(--text-muted)] hover:bg-[var(--canvas)] disabled:opacity-50"
            >
              重新启动
            </button>
          </div>
          {error && <p className="text-xs text-red-400">{error}</p>}
        </div>
      )}

      {review && reviewHref && (
        <button
          type="button"
          onClick={() => navigate(reviewHref)}
          className="w-full rounded-xl bg-amber-600 py-2.5 text-sm font-medium text-white hover:bg-amber-500"
        >
          打开审核 · {review.kind}
        </button>
      )}

      {delivery && (
        <a
          href={api.deliveryDownloadUrl(id)}
          className="block rounded-xl border border-emerald-800/50 bg-emerald-950/30 p-3 text-center text-sm font-medium text-emerald-300 hover:bg-emerald-950/50"
          download
        >
          下载交付包 ZIP
        </a>
      )}
    </div>
  );

  const main = (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="shrink-0 border-b border-[var(--border)] px-4 py-3">
        <h2 className="text-sm font-medium text-white">流水线状态</h2>
      </div>

      <div className="canvas-texture flex-1 overflow-y-auto p-4">
        {pipeline?.run ? (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
                <p className="text-xs text-[var(--text-subtle)]">当前阶段</p>
                <p className="mt-1 text-lg font-semibold text-sky-400">
                  {pipeline.run.currentStage}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
                <p className="text-xs text-[var(--text-subtle)]">运行状态</p>
                <p className="mt-1 text-lg font-semibold text-white">
                  {pipeline.run.status}
                </p>
              </div>
            </div>

            {pipeline.run.chapterProgress.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-medium text-[var(--text-muted)]">章节进度</p>
                <ul className="space-y-2">
                  {pipeline.run.chapterProgress.map((ch) => (
                    <li
                      key={ch.chapterId}
                      className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm"
                    >
                      <span className="text-white">
                        Ch{ch.ordinal} {ch.title}
                      </span>
                      <span className="text-xs text-[var(--text-muted)]">{ch.status}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ) : pipeline !== null ? (
          <div className="flex h-full min-h-[16rem] flex-col items-center justify-center text-center text-[var(--text-muted)]">
            <p className="text-sm">无活跃流水线</p>
            <p className="mt-1 text-xs text-[var(--text-subtle)]">
              请在左侧上传 Markdown 文档并启动
            </p>
          </div>
        ) : (
          <p className="text-sm text-[var(--text-muted)]">加载中…</p>
        )}

        {delivery && (
          <div className="mt-6 rounded-xl border border-emerald-900/40 bg-emerald-950/20 p-4">
            <p className="text-sm font-medium text-emerald-300">交付包已就绪</p>
            <p className="mt-1 text-xs text-[var(--text-subtle)]">
              {delivery.logicalPath} · {(delivery.bytes / 1024).toFixed(1)} KB
            </p>
          </div>
        )}
      </div>
    </div>
  );

  return <WorkspaceLayout sidebar={sidebar} main={main} />;
};
