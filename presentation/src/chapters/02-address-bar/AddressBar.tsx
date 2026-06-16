import { MaskReveal } from "../../components/MaskReveal";
import type { ChapterStepProps } from "../../registry/types";
import "./AddressBar.css";

const BROWSERS = ["Chrome", "Firefox", "Edge"] as const;
const AUTOCOMPLETE = ["历史记录", "书签", "搜索词"] as const;
const PROTOCOLS = [
  { id: "web", label: "http · https", path: "标准导航", active: true },
  { id: "app", label: "javascript · mailto · file", path: "专用处理程序", active: false },
  { id: "inline", label: "data · blob", path: "内联渲染", active: false },
] as const;

export default function AddressBarChapter({ step }: ChapterStepProps) {
  if (step === 0) {
    return (
      <div className="ab-scene scene-pad">
        <div className="kicker">地址栏</div>
        <div className="ab-addr-live">
          <span className="ab-caret-blink" />
          <span className="ab-typed">exam</span>
          <span className="ab-ghost">ple.com</span>
        </div>
        <p className="ab-hint label-mono">未按回车 · 浏览器已在动</p>
      </div>
    );
  }

  if (step === 1) {
    return (
      <div className="ab-scene scene-pad ab-browsers">
        <div className="kicker">现代浏览器</div>
        <ul className="ab-browser-row">
          {BROWSERS.map((name, i) => (
            <li key={name} className="ab-browser-chip" style={{ animationDelay: `${i * 200}ms` }}>
              {name}
            </li>
          ))}
        </ul>
        <p className="ab-tag">边打字边干活</p>
      </div>
    );
  }

  if (step === 2) {
    return (
      <div className="ab-scene scene-pad ab-dropdown">
        <div className="ab-addr-mini">example.com</div>
        <ul className="ab-suggest-list">
          {AUTOCOMPLETE.map((item, i) => (
            <li key={item} className="ab-suggest-item" style={{ animationDelay: `${i * 220}ms` }}>
              <span className="ab-suggest-icon" />
              {item}
            </li>
          ))}
        </ul>
      </div>
    );
  }

  if (step === 3) {
    return (
      <div className="ab-scene scene-pad ab-mono">
        <span className="hero-num ab-mono-num">UI</span>
        <div className="ab-mono-block">
          <span className="label-mono">Browser Process</span>
          <span className="ab-mono-title">UI 线程</span>
          <p className="ab-mono-sub">跟网络还没关系</p>
        </div>
      </div>
    );
  }

  if (step === 4) {
    return (
      <div className="ab-scene scene-pad ab-prefetch">
        <div className="kicker">试探性预操作</div>
        <div className="ab-prefetch-card">
          <code className="ab-code">&lt;link rel="dns-prefetch"&gt;</code>
          <svg className="ab-dns-svg" viewBox="0 0 200 60" aria-hidden>
            <circle cx="30" cy="30" r="8" className="ab-svg-node" />
            <circle cx="100" cy="30" r="8" className="ab-svg-node ab-svg-delay" />
            <circle cx="170" cy="30" r="8" className="ab-svg-node ab-svg-delay2" />
            <line x1="38" y1="30" x2="92" y2="30" className="ab-svg-line" />
            <line x1="108" y1="30" x2="162" y2="30" className="ab-svg-line" />
          </svg>
          <span className="label-mono">DNS 预解析</span>
        </div>
      </div>
    );
  }

  if (step === 5) {
    return (
      <div className="ab-scene scene-pad ab-preconnect">
        <div className="ab-prefetch-card">
          <code className="ab-code">&lt;link rel="preconnect"&gt;</code>
          <div className="ab-tunnel">
            <span className="ab-tunnel-label">TCP</span>
            <span className="ab-tunnel-bar" />
            <span className="ab-tunnel-label">TLS</span>
          </div>
          <span className="label-mono">提前握手 · article L16</span>
        </div>
      </div>
    );
  }

  if (step === 6) {
    return (
      <div className="ab-scene scene-pad ab-tagline">
        <MaskReveal show duration={800}>
          <h2 className="ab-hero-line">试探性操作</h2>
        </MaskReveal>
        <MaskReveal show delay={300} duration={800}>
          <p className="ab-hero-sub">不占正式导航 · 省延迟</p>
        </MaskReveal>
      </div>
    );
  }

  if (step === 7) {
    return (
      <div className="ab-scene scene-pad ab-enter">
        <div className="ab-enter-key">↵</div>
        <h2 className="ab-hero-line">按下回车</h2>
        <p className="label-mono">导航提交</p>
      </div>
    );
  }

  if (step === 8) {
    return (
      <div className="ab-scene scene-pad ab-normalize">
        <div className="ab-norm-row">
          <span className="ab-norm-from">example.com</span>
          <span className="ab-norm-arrow">→</span>
          <span className="ab-norm-to">http://example.com</span>
        </div>
        <span className="label-mono">自动补 http:// 前缀</span>
      </div>
    );
  }

  if (step === 9) {
    return (
      <div className="ab-scene scene-pad ab-normalize">
        <div className="ab-norm-row">
          <span className="ab-norm-from">例え.jp</span>
          <span className="ab-norm-arrow">→</span>
          <span className="ab-norm-to ab-mono-idn">xn--r8jz45g.jp</span>
        </div>
        <span className="label-mono">IDN → Punycode</span>
      </div>
    );
  }

  if (step === 10) {
    return (
      <div className="ab-scene scene-pad ab-normalize">
        <ul className="ab-norm-list">
          <li>多余斜杠</li>
          <li>百分号编码</li>
          <li>片段 #fragment</li>
        </ul>
        <span className="label-mono">URL 规范化</span>
      </div>
    );
  }

  if (step === 11) {
    return (
      <div className="ab-scene scene-pad ab-protocols">
        <div className="kicker">协议分支</div>
        <ul className="ab-protocol-grid">
          {PROTOCOLS.map((p, i) => (
            <li
              key={p.id}
              className={`ab-protocol-card${p.active ? " ab-protocol-active" : ""}`}
              style={{ animationDelay: `${i * 200}ms` }}
            >
              <span className="ab-protocol-label">{p.label}</span>
              <span className="ab-protocol-path">{p.path}</span>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  if (step === 12) {
    return (
      <div className="ab-scene scene-pad ab-warning">
        <div className="ab-warning-box">
          <span className="ab-warning-icon">!</span>
          <div>
            <strong>beforeunload</strong>
            <p>未保存的表单 · 确认离开？</p>
          </div>
        </div>
        <span className="label-mono">article L35-L38</span>
      </div>
    );
  }

  return (
    <div className="ab-scene scene-pad ab-history">
      <div className="ab-history-stack">
        <div className="ab-history-item ab-history-old">当前 document</div>
        <div className="ab-history-item ab-history-new">新 Session History 条目</div>
      </div>
      <span className="label-mono">Session History · 新 document</span>
    </div>
  );
}
