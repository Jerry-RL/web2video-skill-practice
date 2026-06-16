import type { ReactNode } from "react";

interface WorkspaceLayoutProps {
  sidebar: ReactNode;
  main: ReactNode;
}

export const WorkspaceLayout = ({ sidebar, main }: WorkspaceLayoutProps) => (
  <div className="flex h-full min-h-0 flex-1 overflow-hidden">
    <aside className="flex w-80 shrink-0 flex-col border-r border-[var(--border)] bg-[var(--sidebar)] xl:w-96">
      {sidebar}
    </aside>
    <section className="flex min-w-0 flex-1 flex-col overflow-hidden bg-[var(--canvas)]">
      {main}
    </section>
  </div>
);
