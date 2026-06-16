interface CodeViewerProps {
  code: string;
  language?: string;
  emptyText?: string;
}

export const CodeViewer = ({
  code,
  language = "typescript",
  emptyText = "暂无内容",
}: CodeViewerProps) => (
  <div className="flex h-full flex-col overflow-hidden">
    <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-2">
      <span className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
        {language}
      </span>
      <span className="text-xs text-[var(--text-subtle)]">
        {code ? `${code.split("\n").length} 行` : "—"}
      </span>
    </div>
    <pre className="flex-1 overflow-auto p-4 font-mono text-[13px] leading-relaxed text-[var(--code-text)]">
      <code>{code || emptyText}</code>
    </pre>
  </div>
);
