import type { ChapterStepProps } from "../../registry/types";
import "./Javascript.css";

const LABELS = [
  "背景、边框、文字、阴影，拆成绘制指令，按 z-inde…",
  "浏览器还会分层。3D transform、will-c…",
  "每层画成位图，合成器再合并。动画只重绘变的层，不用整页…",
  "合成在 GPU 上跑，图层当纹理上传，三角形网格渲染，…",
  "几个性能指标你得认识。",
  "FP 是首次画出任何像素。",
  "FCP 是首次画出有意义内容，文字、图、非空 canv…",
  "LCP 是最大内容元素画完，Core Web Vita…",
  "TTI 是页面完全可交互的时间。",
  "脚本执行跟事件循环绑在一起。",
  "同步脚本阻塞解析，立刻跑。",
  "defer 在 HTML 解析完、DOMContent…",
  "async 下完就跑，顺序不保证。",
  "document.createElement 动态插脚…",
] as const;

export default function JavascriptChapter({ step }: ChapterStepProps) {
  const label = LABELS[step] ?? "";
  return (
    <div className="js-scene scene-pad">
      <div className="js-visual" aria-hidden>
        <span className="js-visual-inner" />
      </div>
      <p className="js-step-num hero-num">{String(step + 1).padStart(2, "0")}</p>
      <h2 className="js-label">{label}</h2>
    </div>
  );
}
