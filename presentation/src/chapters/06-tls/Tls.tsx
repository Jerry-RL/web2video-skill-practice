import { MaskReveal } from "../../components/MaskReveal";
import type { ChapterStepProps } from "../../registry/types";
import "./Tls.css";

const STEPS = [
  { label: "ClientHello", sub: "+ SNI" },
  { label: "ServerHello", sub: "证书链" },
  { label: "校验证书", sub: "CA · 域名 · 过期" },
  { label: "ECDHE", sub: "前向安全" },
  { label: "Finished", sub: "加密通信" },
] as const;

export default function TlsChapter({ step }: ChapterStepProps) {
  if (step === 0) {
    return (
      <div className="tls-scene scene-pad">
        <h2 className="tls-hero">TLS 握手</h2>
        <p className="tls-sub">HTTPS</p>
      </div>
    );
  }
  if (step === 1) {
    return (
      <div className="tls-scene scene-pad tls-goals">
        {["加密算法", "密钥", "身份验证"].map((g, i) => (
          <span key={g} className="tls-goal" style={{ animationDelay: `${i * 180}ms` }}>{g}</span>
        ))}
      </div>
    );
  }
  if (step >= 2 && step <= 6) {
    const s = STEPS[step - 2];
    return (
      <div className="tls-scene scene-pad tls-flow">
        <span className="hero-num tls-step-idx">0{step - 1}</span>
        <h3 className="tls-step-label">{s.label}</h3>
        <p className="tls-step-sub">{s.sub}</p>
      </div>
    );
  }
  if (step === 7) {
    return (
      <div className="tls-scene scene-pad tls-compare">
        <div className="tls-ver"><span className="hero-num">1.3</span><span>1-RTT</span></div>
        <div className="tls-ver tls-muted"><span className="hero-num">1.2</span><span>2-RTT</span></div>
      </div>
    );
  }
  if (step === 8) {
    return (
      <div className="tls-scene scene-pad tls-tag">
        <span className="tls-badge">0-RTT</span>
        <p>重放风险 · 幂等请求</p>
      </div>
    );
  }
  if (step === 9) {
    return (
      <div className="tls-scene scene-pad tls-tag">
        <span className="tls-badge">Session Ticket</span>
        <p>会话恢复</p>
      </div>
    );
  }
  return (
    <div className="tls-scene scene-pad tls-done">
      <MaskReveal show duration={800}><h2>Finished</h2></MaskReveal>
      <p>加密通信开始</p>
    </div>
  );
}
