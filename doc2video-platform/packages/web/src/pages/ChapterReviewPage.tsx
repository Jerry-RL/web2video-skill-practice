import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api.js";
import { CodeViewer } from "../components/CodeViewer.js";
import { PanelTabs } from "../components/PanelTabs.js";
import { ReviewChecklist } from "../components/ReviewChecklist.js";
import { SandboxPreview } from "../components/SandboxPreview.js";
import { WorkspaceLayout } from "../components/WorkspaceLayout.js";

interface ChapterBundle {
  review: { id: string; kind: string };
  chapter?: { id: string; title: string; ordinal: number };
  files?: { tsx?: string | null; css?: string | null; narrations?: string | null };
  sandboxUrl?: string | null;
}

type MainTab = "preview" | "code";
type CodeFile = "tsx" | "css" | "narrations";

export const ChapterReviewPage = () => {
  const { id, reviewId } = useParams<{ id: string; reviewId: string }>();
  const navigate = useNavigate();
  const [bundle, setBundle] = useState<ChapterBundle | null>(null);
  const [busy, setBusy] = useState(false);
  const [mainTab, setMainTab] = useState<MainTab>("preview");
  const [codeFile, setCodeFile] = useState<CodeFile>("tsx");

  useEffect(() => {
    if (!reviewId) return;
    void api.getReview<ChapterBundle>(reviewId).then(setBundle);
  }, [reviewId]);

  useEffect(() => {
    if (!id) return;
    void api.pinSandbox(id, true);
    return () => {
      void api.pinSandbox(id, false);
    };
  }, [id]);

  const handleDecision = async (decision: "approve" | "reject") => {
    if (!bundle || !id) return;
    setBusy(true);
    try {
      await api.reviewDecision(bundle.review.id, decision);
      navigate(`/projects/${id}`);
    } finally {
      setBusy(false);
    }
  };

  if (!bundle) {
    return (
      <div className="flex flex-1 items-center justify-center text-sm text-[var(--text-muted)]">
        加载章节审核包…
      </div>
    );
  }

  const label =
    bundle.review.kind === "chapter_anchor" ? "Anchor 审核" : "章节审核";
  const chapterTitle = bundle.chapter
    ? `Ch${String(bundle.chapter.ordinal).padStart(2, "0")} ${bundle.chapter.title}`
    : "章节";

  const chapterIndex =
    bundle.chapter !== undefined ? bundle.chapter.ordinal - 1 : undefined;

  const codeMap: Record<CodeFile, { code: string; lang: string }> = {
    tsx: { code: bundle.files?.tsx ?? "", lang: "tsx" },
    css: { code: bundle.files?.css ?? "", lang: "css" },
    narrations: { code: bundle.files?.narrations ?? "", lang: "typescript" },
  };

  const sidebar = (
    <>
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        <Link
          to={`/projects/${id}`}
          className="inline-flex text-xs text-[var(--text-muted)] hover:text-white"
        >
          ← 返回流水线
        </Link>

        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-subtle)]">
            {label}
          </p>
          <h1 className="text-xl font-semibold text-white">{chapterTitle}</h1>
        </div>

        <div className="rounded-xl border border-[var(--border)] bg-gradient-to-br from-[var(--gradient-start)]/10 to-[var(--gradient-end)]/10 p-3">
          <p className="text-xs text-[var(--text-muted)]">当前产物</p>
          <p className="mt-1 text-sm font-medium text-white">{chapterTitle}</p>
          <p className="mt-0.5 text-xs text-[var(--text-subtle)]">
            沙箱 {bundle.sandboxUrl ? "已连接" : "未就绪"}
          </p>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-medium text-[var(--text-muted)]">审核清单</p>
          <ReviewChecklist
            items={[
              { label: "章节组件可加载" },
              { label: "narrations 与口播节拍对齐" },
              { label: "视觉风格符合主题" },
            ]}
          />
        </div>
      </div>

      <div className="shrink-0 border-t border-[var(--border)] p-4 space-y-2">
        <div className="flex gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleDecision("approve")}
            className="flex-1 rounded-xl bg-emerald-600 py-2.5 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            批准
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleDecision("reject")}
            className="flex-1 rounded-xl border border-[var(--border)] py-2.5 text-sm text-[var(--text-muted)] hover:bg-[var(--surface-elevated)] disabled:opacity-50"
          >
            退回
          </button>
        </div>
      </div>
    </>
  );

  const main = (
    <>
      <div className="flex shrink-0 items-center justify-between border-b border-[var(--border)] px-4 py-3">
        <h2 className="text-sm font-medium text-white">{chapterTitle}</h2>
        <PanelTabs
          tabs={[
            { id: "preview", label: "预览" },
            { id: "code", label: "代码" },
          ]}
          active={mainTab}
          onChange={(t) => setMainTab(t as MainTab)}
        />
      </div>

      <div className="canvas-texture flex min-h-0 flex-1 flex-col overflow-hidden">
        {mainTab === "preview" ? (
          bundle.sandboxUrl && id ? (
            <SandboxPreview
              projectId={id}
              previewUrl={bundle.sandboxUrl}
              chapterIndex={chapterIndex}
            />
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 text-[var(--text-muted)]">
              <span className="text-4xl opacity-30">⬚</span>
              <p className="text-sm">Sandbox 未就绪</p>
              <p className="text-xs text-[var(--text-subtle)]">
                需完成 SCAFFOLD 阶段后自动唤醒
              </p>
            </div>
          )
        ) : (
          <>
            <div className="flex shrink-0 gap-1 border-b border-[var(--border)] px-4 py-2">
              {(
                [
                  ["tsx", "Main.tsx"],
                  ["css", "Main.css"],
                  ["narrations", "narrations.ts"],
                ] as const
              ).map(([key, name]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setCodeFile(key)}
                  className={`rounded-md px-3 py-1 text-xs font-medium ${
                    codeFile === key
                      ? "bg-[var(--surface-elevated)] text-white"
                      : "text-[var(--text-subtle)] hover:text-[var(--text-muted)]"
                  }`}
                >
                  {name}
                </button>
              ))}
            </div>
            <div className="min-h-0 flex-1 overflow-hidden bg-[#0d0d0f]">
              <CodeViewer
                code={codeMap[codeFile].code}
                language={codeMap[codeFile].lang}
                emptyText="无源码"
              />
            </div>
          </>
        )}
      </div>
    </>
  );

  return <WorkspaceLayout sidebar={sidebar} main={main} />;
};
