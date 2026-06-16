import type { ChapterStepProps } from "../../registry/types";
import "./Pipeline.css";

const LABELS = [
  "浏览器进程管地址栏、书签、网络、文件，就一个。",
  "渲染进程通常一标签页一个，管解析、布局、绘制、JS，跑…",
  "GPU 进程专门搞合成和光栅化。",
  "网络进程隔离网络栈。",
  "站点隔离更狠：不同源页面，哪怕同标签 iframe，也…",
  "防 Spectre 这类侧信道攻击，代价是内存多占一些。",
  "跨源导航可能启新渲染进程，旧进程回收，叫跨进程导航。",
  "创建进程有开销，但一个标签崩了不影响别的，稳。",
  "把整条链路串一遍。",
  "你输入 URL 回车，先规范化，过 HSTS、Safe…",
  "DNS 多级缓存加递归查询，拿到 IP。",
  "TCP 三次握手，可能复用连接池。",
  "TLS 握手，验证书，协商密钥。",
  "发 HTTP 请求，带 Cookie 和条件缓存头。",
] as const;

export default function PipelineChapter({ step }: ChapterStepProps) {
  const label = LABELS[step] ?? "";
  return (
    <div className="pl-scene scene-pad">
      <div className="pl-visual" aria-hidden>
        <span className="pl-visual-inner" />
      </div>
      <p className="pl-step-num hero-num">{String(step + 1).padStart(2, "0")}</p>
      <h2 className="pl-label">{label}</h2>
    </div>
  );
}
