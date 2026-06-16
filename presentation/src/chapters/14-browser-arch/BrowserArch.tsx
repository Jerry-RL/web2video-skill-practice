import type { ChapterStepProps } from "../../registry/types";
import "./BrowserArch.css";

const LABELS = [
  "阻塞渲染的 CSS、head 里同步脚本，最高。",
  "defer 脚本、字体、视口内图片，偏高。",
  "async 脚本、视口外图片、preload 资源，偏…",
  "缓存分好几层。",
  "Memory Cache 会话内，小但快。",
  "Disk Cache 持久化，大。",
  "Service Worker Cache 编程控制，能…",
  "Push Cache 是 HTTP/2 推送的临时缓存。",
  "Cache-Control、ETag、Last-Mod…",
  "现代浏览器是多进程架构，以 Chrome 为例。",
] as const;

export default function BrowserArchChapter({ step }: ChapterStepProps) {
  const label = LABELS[step] ?? "";
  return (
    <div className="ba-scene scene-pad">
      <div className="ba-visual" aria-hidden>
        <span className="ba-visual-inner" />
      </div>
      <p className="ba-step-num hero-num">{String(step + 1).padStart(2, "0")}</p>
      <h2 className="ba-label">{label}</h2>
    </div>
  );
}
