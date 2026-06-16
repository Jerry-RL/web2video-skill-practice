import type { ReactNode } from "react";

interface ChatWorkspaceLayoutProps {
  dialogue: ReactNode;
  main: ReactNode;
}

/** 左：对话 · 右：预览 */
export const ChatWorkspaceLayout = ({
  dialogue,
  main,
}: ChatWorkspaceLayoutProps) => (
  <div className="flex h-full min-h-0 flex-1 overflow-hidden">
    <aside className="flex w-[min(100%,24rem)] shrink-0 flex-col border-r border-[var(--border)] bg-[var(--sidebar)] lg:w-96">
      {dialogue}
    </aside>

    <section className="flex min-w-0 flex-1 flex-col overflow-hidden bg-[var(--canvas)]">
      {main}
    </section>
  </div>
);
