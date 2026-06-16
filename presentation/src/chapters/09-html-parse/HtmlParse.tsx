import type { ChapterStepProps } from "../../registry/types";
import "./HtmlParse.css";

const LABELS = [
  "301、308 永久重定向，浏览器会缓存映射。",
  "302、307 临时重定向，跟着 Location 头…",
  "304 Not Modified，缓存有效，本地磁盘或…",
  "401、403 可能弹认证或显示错误页。",
  "500 就是服务端炸了，给你错误页。",
  "响应头里的安全策略，这时候开始管页面行为。",
  "CSP 规定脚、样式、图、字体能从哪加载，违规就拦，控…",
  "X-Frame-Options 管能不能被 ifram…",
  "COOP 配合 COEP，做跨域窗口隔离，沙箱更安全。",
  "Strict-Transport-Security 再…",
  "Set-Cookie 按 Secure、HttpOnl…",
  "浏览器不会傻等整个 HTML 下完才动手。",
  "现代浏览器支持流式解析，边收包边做词法分析，边建 DO…",
  "首屏内容能更快冒出来。",
] as const;

export default function HtmlParseChapter({ step }: ChapterStepProps) {
  const label = LABELS[step] ?? "";
  return (
    <div className="hp-scene scene-pad">
      <div className="hp-visual" aria-hidden>
        <span className="hp-visual-inner" />
      </div>
      <p className="hp-step-num hero-num">{String(step + 1).padStart(2, "0")}</p>
      <h2 className="hp-label">{label}</h2>
    </div>
  );
}
