import { MaskReveal } from "../../components/MaskReveal";
import type { ChapterStepProps } from "../../registry/types";
import "./Tcp.css";

const HANDSHAKE = [
  { who: "客户端", msg: "SYN", sub: "+ ISN" },
  { who: "服务器", msg: "SYN-ACK", sub: "确认 SYN" },
  { who: "客户端", msg: "ACK", sub: "可带 HTTP 数据" },
] as const;

export default function TcpChapter({ step }: ChapterStepProps) {
  if (step === 0) {
    return (
      <div className="tcp-scene scene-pad">
        <h2 className="tcp-hero">TCP</h2>
        <p className="tcp-hero-sub">三次握手</p>
        <svg className="tcp-handshake-preview" viewBox="0 0 400 200" aria-hidden>
          <line x1="80" y1="40" x2="320" y2="160" className="tcp-svg-line" />
          <line x1="80" y1="160" x2="320" y2="40" className="tcp-svg-line tcp-svg-delay" />
          <line x1="80" y1="100" x2="320" y2="100" className="tcp-svg-line tcp-svg-delay2" />
          <text x="40" y="105" className="tcp-svg-label">C</text>
          <text x="340" y="105" className="tcp-svg-label">S</text>
        </svg>
      </div>
    );
  }

  if (step === 1) {
    return (
      <div className="tcp-scene scene-pad tcp-ports">
        <div className="tcp-port-card"><span className="hero-num">80</span><span>HTTP</span></div>
        <div className="tcp-port-card tcp-port-accent"><span className="hero-num">443</span><span>HTTPS</span></div>
      </div>
    );
  }

  if (step === 2) {
    return (
      <div className="tcp-scene scene-pad tcp-pool">
        <div className="kicker">per-origin 连接池</div>
        <div className="tcp-pool-grid">
          {["idle", "idle", "active"].map((s, i) => (
            <div key={i} className={`tcp-pool-slot tcp-${s}`} style={{ animationDelay: `${i * 150}ms` }} />
          ))}
        </div>
        <code className="tcp-code">keep-alive</code>
      </div>
    );
  }

  if (step === 3) {
    return (
      <div className="tcp-scene scene-pad tcp-tagline">
        <MaskReveal show duration={800}>
          <h2 className="tcp-tag-h">重复访问同站</h2>
        </MaskReveal>
        <p className="tcp-tag-p">跳过握手</p>
      </div>
    );
  }

  if (step >= 4 && step <= 6) {
    const h = HANDSHAKE[step - 4];
    return (
      <div className="tcp-scene scene-pad tcp-step">
        <div className="tcp-step-num hero-num">0{step - 3}</div>
        <div className="tcp-step-body">
          <span className="tcp-step-who label-mono">{h.who}</span>
          <h3 className="tcp-step-msg">{h.msg}</h3>
          <p className="tcp-step-sub">{h.sub}</p>
        </div>
        <svg className="tcp-step-svg" viewBox="0 0 300 80" aria-hidden>
          <line x1="40" y1="40" x2="260" y2="40" className="tcp-packet-line" />
          <polygon points="260,40 248,34 248,46" className="tcp-packet-head" />
        </svg>
      </div>
    );
  }

  return (
    <div className="tcp-scene scene-pad tcp-rtt">
      <span className="hero-num tcp-rtt-num">≥1</span>
      <div>
        <p className="tcp-rtt-label">RTT</p>
        <p className="tcp-rtt-sub">跨国 · 几十~几百 ms</p>
      </div>
    </div>
  );
}
