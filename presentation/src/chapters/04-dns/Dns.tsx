import { MaskReveal } from "../../components/MaskReveal";
import type { ChapterStepProps } from "../../registry/types";
import "./Dns.css";

const LAYERS = [
  { n: "01", title: "浏览器 DNS 缓存", sub: "TTL ~60s", hit: true },
  { n: "02", title: "操作系统缓存", sub: "ipconfig / nscd" },
  { n: "03", title: "本地解析器", sub: "ISP · 8.8.8.8" },
  { n: "04", title: "递归 DNS", sub: "根 → TLD → 权威" },
] as const;

export default function DnsChapter({ step }: ChapterStepProps) {
  if (step === 0) {
    return (
      <div className="dns-scene scene-pad">
        <span className="hero-num dns-hero-num">DNS</span>
        <h2 className="dns-hero-title">解析</h2>
      </div>
    );
  }

  if (step === 1) {
    return (
      <div className="dns-scene scene-pad dns-arrow">
        <div className="dns-flow">
          <span className="dns-domain">example.com</span>
          <span className="dns-flow-arrow">→</span>
          <span className="dns-ip hero-num">93.184.216.34</span>
        </div>
      </div>
    );
  }

  if (step >= 2 && step <= 5) {
    const layer = LAYERS[step - 2];
    const prev = LAYERS.slice(0, step - 2);
    return (
      <div className="dns-scene scene-pad dns-layer">
        <div className="dns-layer-stack">
          {prev.map((l) => (
            <div key={l.n} className="dns-layer-past">
              <span className="label-mono">{l.n}</span> {l.title}
            </div>
          ))}
          <div className={`dns-layer-active${"hit" in layer && layer.hit ? " dns-hit" : ""}`}>
            <span className="hero-num dns-layer-num">{layer.n}</span>
            <div>
              <h3 className="dns-layer-title">{layer.title}</h3>
              <p className="dns-layer-sub">{layer.sub}</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (step === 6) {
    return (
      <div className="dns-scene scene-pad dns-cname">
        <code className="dns-code">www.example.com</code>
        <span className="dns-cname-arrow">CNAME →</span>
        <code className="dns-code">cdn.example.net</code>
      </div>
    );
  }

  if (step === 7) {
    return (
      <div className="dns-scene scene-pad dns-happy">
        <div className="dns-dual">
          <div className="dns-dual-lane dns-ipv6">IPv6</div>
          <div className="dns-dual-lane dns-ipv4 dns-winner">IPv4 ✓</div>
        </div>
        <p className="label-mono">Happy Eyeballs · 谁快用谁</p>
      </div>
    );
  }

  if (step === 8) {
    return (
      <div className="dns-scene scene-pad dns-doh">
        <div className="dns-compare">
          <div className="dns-compare-col">
            <span className="dns-compare-tag">DoH</span>
            <span>加密</span>
          </div>
          <div className="dns-compare-col dns-compare-muted">
            <span className="dns-compare-tag">代价</span>
            <span>+延迟</span>
          </div>
        </div>
      </div>
    );
  }

  if (step === 9) {
    return (
      <div className="dns-scene scene-pad dns-devtools">
        <div className="dns-timing">
          <span className="label-mono">Network · Timing</span>
          <div className="dns-timing-bar">
            <span className="dns-timing-label">DNS Lookup</span>
            <span className="dns-timing-fill" />
          </div>
        </div>
      </div>
    );
  }

  if (step === 10) {
    return (
      <div className="dns-scene scene-pad dns-zero">
        <MaskReveal show duration={700}>
          <span className="hero-num dns-zero-num">0</span>
        </MaskReveal>
        <p className="dns-zero-sub">ms · 命中缓存</p>
      </div>
    );
  }

  return (
    <div className="dns-scene scene-pad dns-close">
      <h2 className="dns-close-h">最容易忽视</h2>
      <p className="dns-close-p">影响却最显著</p>
    </div>
  );
}
