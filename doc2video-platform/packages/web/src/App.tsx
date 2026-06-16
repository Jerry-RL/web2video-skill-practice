import { Link, Navigate, Route, Routes, useParams } from "react-router-dom";
import { ProjectListPage } from "./pages/ProjectListPage.js";
import { ProjectWorkspacePage } from "./pages/ProjectWorkspacePage.js";

const LegacyProjectRedirect = () => {
  const { id } = useParams<{ id: string }>();
  return <Navigate to={`/projects/${id}`} replace />;
};

const App = () => (
  <div className="flex h-full flex-col overflow-hidden">
    <header className="flex h-11 shrink-0 items-center justify-between border-b border-[var(--border)] bg-[var(--sidebar)] px-4">
      <div className="flex items-center gap-3">
        <Link
          to="/"
          className="flex items-center gap-2 text-sm font-semibold tracking-tight text-white"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-gradient-to-br from-[var(--gradient-start)] to-[var(--gradient-end)] text-[10px] font-bold text-white">
            D2
          </span>
          doc2video
        </Link>
        <span className="hidden text-xs text-[var(--text-subtle)] sm:inline">
          对话驱动 · 归一化文档 → Skill 开发 → 录屏交付
        </span>
      </div>
      <span className="rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 py-0.5 text-[11px] text-[var(--text-muted)]">
        Dialogue Workspace
      </span>
    </header>

    <main className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <Routes>
        <Route path="/" element={<ProjectListPage />} />
        <Route path="/projects/:id" element={<ProjectWorkspacePage />} />
        <Route path="/projects/:id/plan" element={<LegacyProjectRedirect />} />
        <Route
          path="/projects/:id/chapters/:reviewId"
          element={<LegacyProjectRedirect />}
        />
        <Route path="/projects/:id/pipeline" element={<LegacyProjectRedirect />} />
      </Routes>
    </main>
  </div>
);

export default App;
