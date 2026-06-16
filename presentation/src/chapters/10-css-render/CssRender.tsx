import type { ChapterStepProps } from "../../registry/types";
import "./CssRender.css";

const LABELS = [
  "HTML 解析第一步：按 Content-Type 或…",
  "解析器是个状态机，逐字符读，吐出各种 token。",
  "开始标签、结束标签、自闭合标签、注释、文本、DOCTY…",
  "解析器按嵌套规则建 DOM 树。html、head、t…",
  "HTML 不规范？比如缺 tbody，解析器会自动补，…",
  "遇到 CSS link，会下载建 CSSOM，阻塞渲染…",
  "CSSOM 没就绪，渲染树出不来，首次绘制会推迟。",
  "普通 script 没 async 没 defer？解…",
  "因为脚本可能 document.write 改还没解析…",
  "async 脚本下载不阻塞，下完立刻执行，执行时仍会卡…",
] as const;

export default function CssRenderChapter({ step }: ChapterStepProps) {
  const label = LABELS[step] ?? "";
  return (
    <div className="cr-scene scene-pad">
      <div className="cr-visual" aria-hidden>
        <span className="cr-visual-inner" />
      </div>
      <p className="cr-step-num hero-num">{String(step + 1).padStart(2, "0")}</p>
      <h2 className="cr-label">{label}</h2>
    </div>
  );
}
