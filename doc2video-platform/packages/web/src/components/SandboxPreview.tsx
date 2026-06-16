import { useCallback, useEffect, useRef, useState } from "react";
import { previewUrlStableKey } from "../utils/preview-url.js";

interface SandboxPreviewProps {
  projectId: string;
  previewUrl: string;
  /** 0-based chapter index for postMessage jump */
  chapterIndex?: number;
  onPin?: (pinned: boolean) => void;
}

type LoadState = "loading" | "ready" | "error";

export const SandboxPreview = ({
  projectId,
  previewUrl,
  chapterIndex,
  onPin,
}: SandboxPreviewProps) => {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const stableKeyRef = useRef(previewUrlStableKey(previewUrl));
  const [iframeSrc, setIframeSrc] = useState(previewUrl);
  const [loadState, setLoadState] = useState<LoadState>("loading");

  const handleJumpToChapter = useCallback(() => {
    if (chapterIndex === undefined) return;
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(
      { type: "doc2video:jump", chapter: chapterIndex, step: 0 },
      window.location.origin,
    );
  }, [chapterIndex]);

  useEffect(() => {
    onPin?.(true);
    return () => {
      onPin?.(false);
    };
  }, [onPin]);

  // Only reload iframe when path/chapter changes — not when poll rotates token.
  useEffect(() => {
    const nextKey = previewUrlStableKey(previewUrl);
    if (nextKey === stableKeyRef.current) return;
    stableKeyRef.current = nextKey;
    setIframeSrc(previewUrl);
    setLoadState("loading");
  }, [previewUrl]);

  useEffect(() => {
    if (loadState !== "ready") return;
    handleJumpToChapter();
  }, [loadState, handleJumpToChapter, chapterIndex]);

  const handleOpenFullscreen = () => {
    window.open(previewUrl, "_blank", "noopener,noreferrer");
  };

  const handleRefresh = () => {
    stableKeyRef.current = previewUrlStableKey(previewUrl);
    setIframeSrc(previewUrl);
    setLoadState("loading");
    const iframe = iframeRef.current;
    if (iframe) {
      iframe.src = previewUrl;
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 items-center justify-between border-b border-[var(--border)] px-4 py-2">
        <p className="text-xs text-[var(--text-muted)]">
          16:9 沙箱预览 · 项目 {projectId.slice(0, 8)}
        </p>
        <div className="flex items-center gap-2">
          {chapterIndex !== undefined && (
            <button
              type="button"
              onClick={handleJumpToChapter}
              className="rounded-lg border border-[var(--border)] px-2.5 py-1 text-xs text-[var(--text-muted)] hover:bg-[var(--surface-elevated)] hover:text-white"
              aria-label="跳转到当前章节"
            >
              跳转本章
            </button>
          )}
          <button
            type="button"
            onClick={handleRefresh}
            className="rounded-lg border border-[var(--border)] px-2.5 py-1 text-xs text-[var(--text-muted)] hover:bg-[var(--surface-elevated)] hover:text-white"
            aria-label="刷新预览"
          >
            刷新
          </button>
          <button
            type="button"
            onClick={handleOpenFullscreen}
            className="rounded-lg border border-[var(--border)] px-2.5 py-1 text-xs text-[var(--text-muted)] hover:bg-[var(--surface-elevated)] hover:text-white"
            aria-label="新标签页打开预览"
          >
            全屏打开
          </button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden p-4">
        <div
          className="relative w-full max-w-[960px] overflow-hidden rounded-xl border border-[var(--border)] bg-black shadow-2xl"
          style={{ aspectRatio: "16 / 9" }}
        >
          {loadState === "loading" && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-black/80 text-[var(--text-muted)]">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-[var(--border)] border-t-[var(--gradient-start)]" />
              <p className="text-xs">正在加载沙箱…</p>
            </div>
          )}

          {loadState === "error" && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-black/90 text-[var(--text-muted)]">
              <p className="text-sm">预览加载失败</p>
              <button
                type="button"
                onClick={handleRefresh}
                className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs hover:bg-[var(--surface-elevated)]"
              >
                重试
              </button>
            </div>
          )}

          <iframe
            ref={iframeRef}
            title="Sandbox preview"
            src={iframeSrc}
            className="h-full w-full border-0 bg-black"
            allow="autoplay"
            onLoad={() => setLoadState("ready")}
            onError={() => setLoadState("error")}
          />
        </div>
      </div>
    </div>
  );
};
