import type { ChapterStepProps } from "../../registry/types";
import "./HttpRequest.css";

const LABELS = [
  "SNI · ClientHello",
  "ServerHello · 证书链",
  "校验 CA · 域名 · 过期",
  "OCSP 异步检查",
  "ECDHE · 前向安全",
  "Finished · 加密就绪",
  "TLS 1.3 · 1-RTT",
  "0-RTT · 幂等请求",
  "Session Ticket",
  "组装 HTTP 请求",
  "GET /path HTTP/1.1",
  "Host 虚拟主机",
  "User-Agent",
  "Accept 响应格式",
] as const;

export default function HttpRequestChapter({ step }: ChapterStepProps) {
  const label = LABELS[step] ?? "";
  const isTls = step < 9;
  return (
    <div className={`hr-scene scene-pad${isTls ? " hr-tls" : " hr-http"}`}>
      <span className="hr-phase label-mono">{isTls ? "TLS" : "HTTP"}</span>
      <h2 className="hr-label">{label}</h2>
      {isTls ? (
        <svg className="hr-lock-svg" viewBox="0 0 120 140" aria-hidden>
          <rect x="20" y="60" width="80" height="70" fill="none" stroke="currentColor" strokeWidth="3" />
          <path d="M35 60 V40 a25 25 0 0 1 50 0 v20" fill="none" stroke="currentColor" strokeWidth="3" />
        </svg>
      ) : (
        <pre className="hr-pre">{`GET /path HTTP/1.1\nHost: example.com`}</pre>
      )}
    </div>
  );
}
