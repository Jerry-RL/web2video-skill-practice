import type { ChapterStepProps } from "../../registry/types";
import "./Subresources.css";

const LABELS = [
  "主线程跑事件循环，不断从队列取任务。",
  "宏任务：整段 script、setTimeout、I/…",
  "微任务：Promise.then、MutationOb…",
  "微任务在当前宏任务结束后立刻清空，下一个宏任务之前。",
  "浏览器通常在宏任务间隙渲染，一帧夹在两个宏任务之间。",
  "同步代码或微任务堆太多，渲染被堵住，页面就卡。",
  "DOMContentLoaded：初始 HTML 解析…",
  "defer 脚本在这事件前执行。",
  "load：所有依赖资源，样式、图、脚本，全加载完才触发。",
  "子资源加载也有策略。预加载扫描器边解析边扫剩余字节流。",
  "提前发现 link、img、script，尽早开下载，…",
  "优先级也分层。",
] as const;

export default function SubresourcesChapter({ step }: ChapterStepProps) {
  const label = LABELS[step] ?? "";
  return (
    <div className="sr2-scene scene-pad">
      <div className="sr2-visual" aria-hidden>
        <span className="sr2-visual-inner" />
      </div>
      <p className="sr2-step-num hero-num">{String(step + 1).padStart(2, "0")}</p>
      <h2 className="sr2-label">{label}</h2>
    </div>
  );
}
