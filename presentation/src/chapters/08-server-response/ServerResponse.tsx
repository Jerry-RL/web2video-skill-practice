import type { ChapterStepProps } from "../../registry/types";
import "./ServerResponse.css";

const LABELS = [
  "Accept-Encoding: gzip, br",
  "Cookie · domain · SameSite",
  "If-None-Match 条件请求",
  "304 · 本地缓存",
  "Priority · HTML 最高",
  "HTTP 版本选择",
  "HTTP/1.1 · ~6 连接",
  "HTTP/2 多路复用",
  "ALPN → HTTP/2",
  "HTTP/3 · QUIC/UDP",
  "状态码分支",
  "200 OK",
] as const;

export default function ServerResponseChapter({ step }: ChapterStepProps) {
  const label = LABELS[step] ?? "";
  const isCode = step >= 10;
  return (
    <div className="sr-scene scene-pad">
      {isCode ? (
        <span className="sr-status sr-ok">200</span>
      ) : (
        <div className="sr-header-line" />
      )}
      <h2 className="sr-label">{label}</h2>
    </div>
  );
}
