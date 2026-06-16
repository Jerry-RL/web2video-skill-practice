import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api.js";
import { CodeViewer } from "../components/CodeViewer.js";
import { PanelTabs } from "../components/PanelTabs.js";
import { WorkspaceLayout } from "../components/WorkspaceLayout.js";

interface PlanBundle {
  script?: string;
  outline?: string;
  themeId?: string;
  review: { id: string };
}

type DocTab = "script" | "outline";

export const PlanReviewPage = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [bundle, setBundle] = useState<PlanBundle | null>(null);
  const [tab, setTab] = useState<DocTab>("script");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!id) return;
    const load = async () => {
      const pipe = await api.getPipeline(id);
      if (!pipe.pendingReview || pipe.pendingReview.kind !== "plan") return;
      setBundle(await api.getReview<PlanBundle>(pipe.pendingReview.id));
    };
    void load();
  }, [id]);

  const handleDecision = async (decision: "approve" | "reject") => {
    if (!bundle || !id) return;
    setBusy(true);
    try {
      await api.reviewDecision(bundle.review.id, decision, {
        planSelections: {
          themeId: bundle.themeId ?? "swiss-ikb",
          developmentMode: "per_chapter",
        },
      });
      navigate(`/projects/${id}`);
    } finally {
      setBusy(false);
    }
  };

  if (!bundle) {
    return (
      <div className="flex flex-1 items-center justify-center text-sm text-[var(--text-muted)]">
        等待 REVIEW_PLAN 或加载中…
      </div>
    );
  }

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
            Plan 审核
          </p>
          <h1 className="text-xl font-semibold text-white">口播稿 & Outline</h1>
        </div>

        <div className="rounded-xl border border-[var(--border)] bg-gradient-to-br from-[var(--gradient-start)]/10 to-[var(--gradient-end)]/10 p-3 space-y-2">
          <p className="text-xs text-[var(--text-muted)]">主题配置</p>
          <p className="text-sm font-medium text-white">{bundle.themeId ?? "swiss-ikb"}</p>
          <p className="text-xs text-[var(--text-subtle)]">开发模式：逐章 (per_chapter)</p>
        </div>

        <div className="space-y-2 text-sm text-[var(--text-muted)]">
          <p className="text-xs font-medium text-[var(--text-muted)]">审核要点</p>
          <ul className="space-y-1.5 text-xs leading-relaxed">
            <li>· 口播稿节奏与信息密度合理</li>
            <li>· Outline 章节划分清晰</li>
            <li>· 主题与素材方向一致</li>
          </ul>
        </div>
      </div>

      <div className="shrink-0 border-t border-[var(--border)] p-4">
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
        <h2 className="text-sm font-medium text-white">
          {tab === "script" ? "口播稿 script.md" : "开发计划 outline.md"}
        </h2>
        <PanelTabs
          tabs={[
            { id: "script", label: "口播稿" },
            { id: "outline", label: "Outline" },
          ]}
          active={tab}
          onChange={(t) => setTab(t as DocTab)}
        />
      </div>
      <div className="canvas-texture min-h-0 flex-1 overflow-hidden bg-[#0d0d0f]">
        <CodeViewer
          code={tab === "script" ? (bundle.script ?? "") : (bundle.outline ?? "")}
          language="markdown"
          emptyText="暂无内容"
        />
      </div>
    </>
  );

  return <WorkspaceLayout sidebar={sidebar} main={main} />;
};
