import type { ChapterStepProps } from "../../registry/types";
import "./Closing.css";

const LABELS = [
  "收响应头，3xx 重定向回 DNS，304 走缓存，2…",
  "HTML 流式下载解析，建 DOM，遇 CSS 建 C…",
  "预加载扫描器提前拉子资源。",
  "DOM 加 CSSOM 建渲染树，布局算几何，绘制出指…",
  "子资源继续加载，DOMContentLoaded 和 …",
  "优化可以按阶段记。",
  "DNS 用 CDN、dns-prefetch、拉长 T…",
  "连接上 HTTP/2 或 HTTP/3、Keep-Al…",
  "请求少重定向、CDN、gzip br 压缩、缓存头设对。",
  "解析精简 HTML、defer async 脚本、关键…",
  "渲染躲强制同步布局，动画用 transform opa…",
  "脚本砍长任务、Web Worker、代码分割、Tree…",
  "从敲 URL 到看见页面，七层协议、几十个系统一起协作。",
  "搞懂这条链，你不只能查性能，设计系统也会更稳。",
  "HTTP/3、WebTransport、边缘计算还在演…",
  "但盯住每一毫秒延迟、理清资源依赖、平衡安全和性能，这点…",
  "评论区聊聊：你踩过哪个环节的坑？DevTools 里哪…",
] as const;

export default function ClosingChapter({ step }: ChapterStepProps) {
  const label = LABELS[step] ?? "";
  return (
    <div className="cl-scene scene-pad">
      <div className="cl-visual" aria-hidden>
        <span className="cl-visual-inner" />
      </div>
      <p className="cl-step-num hero-num">{String(step + 1).padStart(2, "0")}</p>
      <h2 className="cl-label">{label}</h2>
    </div>
  );
}
