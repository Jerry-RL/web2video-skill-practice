import { useEffect, useState, type KeyboardEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, type ProjectSummary } from "../api.js";
import { StatusBadge } from "../components/StatusBadge.js";
import { WorkspaceLayout } from "../components/WorkspaceLayout.js";

export const ProjectListPage = () => {
  const navigate = useNavigate();
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [title, setTitle] = useState("");
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      setProjects(await api.listProjects());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleCreate = async () => {
    if (!title.trim()) return;
    const { id } = await api.createProject(title.trim());
    setTitle("");
    navigate(`/projects/${id}`);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") void handleCreate();
  };

  const sidebar = (
    <div className="flex h-full flex-col p-4">
      <div className="space-y-2">
        <h1 className="text-xl font-semibold text-white">项目</h1>
        <p className="text-xs leading-relaxed text-[var(--text-muted)]">
          上传参考文档，在对话中优化归一化口播稿与 Outline，确认后按 Skill 流程开发章节并交付。
        </p>
      </div>

      <div className="mt-6 space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-3">
        <label htmlFor="new-project" className="block text-xs font-medium text-[var(--text-muted)]">
          新建项目
        </label>
        <input
          id="new-project"
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="例如：从 URL 到像素"
          className="w-full rounded-lg border border-[var(--border)] bg-[var(--canvas)] px-3 py-2 text-sm outline-none placeholder:text-[var(--text-subtle)] focus:border-[var(--accent)]"
        />
        <button
          type="button"
          onClick={() => void handleCreate()}
          className="w-full rounded-lg bg-gradient-to-r from-[var(--gradient-start)] to-[var(--gradient-end)] py-2 text-sm font-medium text-white hover:opacity-90"
        >
          创建
        </button>
      </div>

      <p className="mt-auto pt-4 text-xs text-[var(--text-subtle)]">
        {loading ? "加载中…" : `${projects.length} 个项目`}
      </p>
    </div>
  );

  const main = (
    <>
      <div className="shrink-0 border-b border-[var(--border)] px-4 py-3">
        <h2 className="text-sm font-medium text-white">全部项目</h2>
      </div>
      <div className="canvas-texture min-h-0 flex-1 overflow-y-auto p-4">
        {loading ? (
          <p className="text-sm text-[var(--text-muted)]">加载中…</p>
        ) : projects.length === 0 ? (
          <div className="flex h-full min-h-[12rem] items-center justify-center rounded-xl border border-dashed border-[var(--border)]">
            <p className="text-sm text-[var(--text-muted)]">暂无项目，在左侧创建第一个</p>
          </div>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {projects.map((p) => (
              <li key={p.id}>
                <Link
                  to={`/projects/${p.id}`}
                  className="group flex h-full flex-col gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 transition-colors hover:border-[var(--accent)]/40 hover:bg-[var(--surface-elevated)]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-medium text-white group-hover:text-[var(--accent)]">
                      {p.title}
                    </span>
                    <StatusBadge status={p.status} />
                  </div>
                  <span className="truncate font-mono text-[11px] text-[var(--text-subtle)]">
                    {p.id}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );

  return <WorkspaceLayout sidebar={sidebar} main={main} />;
};
