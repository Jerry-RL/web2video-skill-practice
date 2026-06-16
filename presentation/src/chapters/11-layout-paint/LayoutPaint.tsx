import type { ChapterStepProps } from "../../registry/types";
import "./LayoutPaint.css";

const LABELS = [
  "defer 下载不阻塞，解析完、DOMContentL…",
  'type="module" 默认像 defer，还要 …',
  "CSS 也一样流式解析，但样式表下载会卡渲染树。",
  "@import 会串行再拉一张表，尽量别用。",
  "媒体查询不匹配的样式不阻塞渲染，但可能还是会下载。",
  "DOM 加 CSSOM，拼出渲染树。",
  "display:none 的元素和子孙不要，visib…",
  "每个可见节点变成 RenderObject，带着布局要…",
  "布局阶段算几何：宽、高、x、y 坐标。",
  "从根往下递归，盒模型、包含块、浮动、定位、flex、g…",
  "窗口 resize、DOM 增删、改尺寸位置属性，都会…",
  "读 offsetHeight 这类属性，可能强制同步布…",
  "优化思路：少改布局属性，动画尽量用 transform…",
  "绘制阶段把渲染对象变成屏幕像素。",
] as const;

export default function LayoutPaintChapter({ step }: ChapterStepProps) {
  const label = LABELS[step] ?? "";
  return (
    <div className="lp-scene scene-pad">
      <div className="lp-visual" aria-hidden>
        <span className="lp-visual-inner" />
      </div>
      <p className="lp-step-num hero-num">{String(step + 1).padStart(2, "0")}</p>
      <h2 className="lp-label">{label}</h2>
    </div>
  );
}
