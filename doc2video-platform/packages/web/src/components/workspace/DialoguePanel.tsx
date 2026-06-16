import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type DragEvent,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import type { DialogueMessage } from "../../types/workspace.js";

interface DialoguePanelProps {
  messages: DialogueMessage[];
  busy: boolean;
  canUpload: boolean;
  canConfirmPlan: boolean;
  canRefinePlan: boolean;
  canStartPipeline: boolean;
  onSend: (content: string) => Promise<void>;
  onUpload: (file: File, requirements?: string) => Promise<void>;
  onConfirmPlan: () => Promise<void>;
  onRefinePlan: () => Promise<void>;
  onStartPipeline: () => Promise<void>;
}

const isMarkdownFile = (file: File) =>
  file.name.endsWith(".md") ||
  file.type === "text/markdown" ||
  file.type === "text/plain";

export const DialoguePanel = ({
  messages,
  busy,
  canUpload,
  canConfirmPlan,
  canRefinePlan,
  canStartPipeline,
  onSend,
  onUpload,
  onConfirmPlan,
  onRefinePlan,
  onStartPipeline,
}: DialoguePanelProps) => {
  const [input, setInput] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || busy) return;
    setInput("");
    await onSend(text);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void handleSubmit(e as unknown as FormEvent);
    }
  };

  const handleFile = useCallback(
    async (file: File) => {
      if (!isMarkdownFile(file) || busy) return;
      const requirements = input.trim() || undefined;
      if (requirements) setInput("");
      await onUpload(file, requirements);
    },
    [busy, input, onUpload],
  );

  const handleDragOver = (e: DragEvent) => {
    if (!canUpload) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
    setDragOver(true);
  };

  const handleDragLeave = (e: DragEvent) => {
    if (!canUpload) return;
    e.preventDefault();
    setDragOver(false);
  };

  const handleDrop = (e: DragEvent) => {
    if (!canUpload) return;
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) void handleFile(file);
  };

  const handleFileInputChange = () => {
    const file = fileInputRef.current?.files?.[0];
    if (file) void handleFile(file);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  return (
    <div
      className="relative flex h-full min-h-0 flex-col"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {canUpload && dragOver && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-[var(--accent)]/10 backdrop-blur-[1px]">
          <div className="rounded-2xl border-2 border-dashed border-[var(--accent)] bg-[var(--surface)]/90 px-8 py-6 text-center">
            <p className="text-sm font-medium text-white">松开以上传 Markdown</p>
            <p className="mt-1 text-xs text-[var(--text-subtle)]">.md 参考文档</p>
          </div>
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3 space-y-3">
        {messages.length === 0 && canUpload && (
          <button
            type="button"
            disabled={busy}
            onClick={() => fileInputRef.current?.click()}
            className="flex w-full flex-col items-center gap-2 rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)]/40 px-4 py-8 text-center transition-colors hover:border-[var(--accent)]/50 hover:bg-[var(--surface-elevated)]/40 disabled:opacity-50"
          >
            <span className="text-2xl text-[var(--text-subtle)]">↓</span>
            <span className="text-sm text-[var(--text-muted)]">
              拖拽 Markdown 到此处
            </span>
            <span className="text-xs text-[var(--text-subtle)]">
              或点击选择文件 · 下方输入框可填写制作要求
            </span>
          </button>
        )}

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[92%] rounded-2xl px-3 py-2 text-xs leading-relaxed whitespace-pre-wrap ${
                msg.role === "user"
                  ? "bg-[var(--accent)]/20 text-zinc-100"
                  : msg.role === "system"
                    ? "border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-muted)]"
                    : "border border-[var(--border)] bg-[var(--surface)] text-zinc-200"
              }`}
            >
              {msg.role !== "user" && (
                <p className="mb-1 text-[10px] font-medium uppercase tracking-wider text-[var(--text-subtle)]">
                  {msg.role === "system" ? "系统" : "助手"}
                </p>
              )}
              {msg.content}
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      <div className="shrink-0 border-t border-[var(--border)] p-4 space-y-3">
        {(canStartPipeline || canConfirmPlan || canRefinePlan) && (
          <div className="flex flex-wrap gap-1.5">
            {canStartPipeline && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void onStartPipeline()}
                className="rounded-lg bg-gradient-to-r from-[var(--gradient-start)] to-[var(--gradient-end)] px-2.5 py-1 text-[11px] font-medium text-white disabled:opacity-50"
              >
                开始生成
              </button>
            )}
            {canRefinePlan && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void onRefinePlan()}
                className="rounded-lg border border-amber-800/50 bg-amber-950/30 px-2.5 py-1 text-[11px] text-amber-200 disabled:opacity-50"
              >
                继续优化
              </button>
            )}
            {canConfirmPlan && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void onConfirmPlan()}
                className="rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-medium text-white disabled:opacity-50"
              >
                确认 Plan
              </button>
            )}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-2">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            rows={5}
            placeholder={
              canUpload
                ? "口播风格、时长、受众…（Enter 发送；上传时作为制作要求一并保存）"
                : "说明修改意见、章节要求…（Enter 发送，Shift+Enter 换行）"
            }
            className="min-h-[7.5rem] w-full resize-y rounded-xl border border-[var(--border)] bg-[var(--canvas)] px-3 py-2.5 text-sm leading-relaxed outline-none placeholder:text-[var(--text-subtle)] focus:border-[var(--accent)]"
            aria-label="对话输入"
          />
          <div className="flex items-center justify-between gap-2">
            {canUpload && (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".md,text/markdown,text/plain"
                  className="hidden"
                  aria-hidden
                  onChange={handleFileInputChange}
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => fileInputRef.current?.click()}
                  className="rounded-xl border border-[var(--border)] px-3 py-2 text-xs text-[var(--text-muted)] hover:text-white disabled:opacity-50"
                >
                  上传文档
                </button>
              </>
            )}
            <button
              type="submit"
              disabled={busy || !input.trim()}
              className="ml-auto rounded-xl bg-[var(--surface-elevated)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--border)] disabled:opacity-40"
            >
              发送
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
