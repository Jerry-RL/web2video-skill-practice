import { MaskReveal } from "../../components/MaskReveal";
import type { ChapterStepProps } from "../../registry/types";
import "./SecurityGate.css";

const GATES = [
  { id: "hsts", num: "01", label: "HSTS", sub: "强制 HTTPS" },
  { id: "mixed", num: "02", label: "混合内容", sub: "HTTPS 页拦截 HTTP" },
  { id: "safe", num: "03", label: "Safe Browsing", sub: "黑名单" },
  { id: "ext", num: "04", label: "webRequest", sub: "企业 / 扩展" },
] as const;

const MIXED_RESOURCES = [
  { kind: "script", url: "http://cdn.example/app.js", blocked: true },
  { kind: "img", url: "http://img.example/logo.png", blocked: true },
  { kind: "style", url: "https://cdn.example/main.css", blocked: false },
] as const;

function ShieldIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 48 56"
      width="48"
      height="56"
      aria-hidden
    >
      <path
        d="M24 2 L44 12 V28 C44 42 24 54 24 54 C24 54 4 42 4 28 V12 Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      />
      <path
        d="M16 28 L22 34 L34 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="square"
      />
    </svg>
  );
}

export default function SecurityGateChapter({ step }: ChapterStepProps) {
  if (step === 0) {
    return (
      <div className="sg-scene scene-pad sg-hero">
        <div className="kicker">真正发请求之前</div>
        <div className="sg-hero-core">
          <div className="sg-gate-frame" aria-label="安全检查关卡示意">
            <div className="sg-gate-bar sg-gate-bar-top" />
            <div className="sg-gate-body">
              <ShieldIcon className="sg-gate-shield" />
              <MaskReveal show duration={750}>
                <h2 className="sg-hero-title">安全关卡</h2>
              </MaskReveal>
              <p className="sg-hero-sub">拦截层 · 零网络开销</p>
            </div>
            <div className="sg-gate-bar sg-gate-bar-bottom" />
            <div className="sg-packet" aria-hidden>
              <span className="sg-packet-dot" />
              <span className="sg-packet-label label-mono">request</span>
            </div>
          </div>
          <ul className="sg-gate-lanes" aria-label="四道检查预览">
            {GATES.map((gate, idx) => (
              <li
                key={gate.id}
                className="sg-gate-lane"
                style={{ animationDelay: `${400 + idx * 160}ms` }}
              >
                <span className="sg-lane-num hero-num">{gate.num}</span>
                <span className="sg-lane-label">{gate.label}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    );
  }

  if (step === 1) {
    return (
      <div className="sg-scene scene-pad sg-hsts">
        <div className="sg-step-head">
          <span className="sg-step-badge label-mono">01 · HSTS</span>
          <MaskReveal show duration={700}>
            <h2 className="sg-step-title">强制 HTTPS</h2>
          </MaskReveal>
        </div>
        <div className="sg-hsts-demo" aria-label="HSTS 将 http 重写为 https">
          <div className="sg-url-row sg-url-before">
            <span className="sg-url-scheme sg-url-http">http://</span>
            <span className="sg-url-host">example.com</span>
          </div>
          <div className="sg-rewrite-arrow" aria-hidden>
            <svg viewBox="0 0 48 80" width="48" height="80">
              <line x1="24" y1="8" x2="24" y2="64" className="sg-arrow-line" />
              <polyline points="14,54 24,68 34,54" className="sg-arrow-head" />
            </svg>
            <span className="sg-rewrite-tag label-mono">rewrite</span>
          </div>
          <div className="sg-url-row sg-url-after">
            <span className="sg-url-scheme sg-url-https">https://</span>
            <span className="sg-url-host">example.com</span>
            <span className="sg-lock" aria-hidden>
              <svg viewBox="0 0 12 14" width="14" height="16">
                <path
                  d="M2 6V4a4 4 0 1 1 8 0v2"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                />
                <rect x="1" y="6" width="10" height="7" rx="1" fill="currentColor" />
              </svg>
            </span>
          </div>
        </div>
        <div className="sg-hsts-meta">
          <div className="sg-cache-chip">
            <span className="sg-cache-label label-mono">本地缓存</span>
            <span className="sg-cache-val">无需网络请求</span>
          </div>
          <code className="sg-header-snippet label-mono">
            Strict-Transport-Security: max-age=31536000
          </code>
        </div>
        <p className="sg-src label-mono">article L44</p>
      </div>
    );
  }

  if (step === 2) {
    return (
      <div className="sg-scene scene-pad sg-mixed">
        <div className="sg-step-head">
          <span className="sg-step-badge label-mono">02 · 混合内容</span>
          <MaskReveal show duration={700}>
            <h2 className="sg-step-title">HTTPS 页拦截 HTTP</h2>
          </MaskReveal>
        </div>
        <div className="sg-mixed-layout">
          <div className="sg-page-badge">
            <span className="sg-page-lock" aria-hidden>
              <svg viewBox="0 0 12 14" width="16" height="18">
                <path
                  d="M2 6V4a4 4 0 1 1 8 0v2"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                />
                <rect x="1" y="6" width="10" height="7" rx="1" fill="currentColor" />
              </svg>
            </span>
            <span className="sg-page-url">https://app.example</span>
          </div>
          <ul className="sg-resource-list" aria-label="子资源混合内容检查">
            {MIXED_RESOURCES.map((res, idx) => (
              <li
                key={res.url}
                className={`sg-resource ${res.blocked ? "sg-resource-blocked" : "sg-resource-ok"}`}
                style={{ animationDelay: `${300 + idx * 220}ms` }}
              >
                <span className="sg-res-kind label-mono">{res.kind}</span>
                <span className="sg-res-url">{res.url}</span>
                <span className="sg-res-verdict">
                  {res.blocked ? (
                    <>
                      <ShieldIcon className="sg-res-shield" />
                      <span className="label-mono">blocked</span>
                    </>
                  ) : (
                    <span className="label-mono">allowed</span>
                  )}
                </span>
              </li>
            ))}
          </ul>
          <div className="sg-filter-bar" aria-hidden>
            <span className="sg-filter-label label-mono">mixed content policy</span>
          </div>
        </div>
        <p className="sg-src label-mono">article L46</p>
      </div>
    );
  }

  if (step === 3) {
    return (
      <div className="sg-scene scene-pad sg-safe">
        <div className="sg-step-head">
          <span className="sg-step-badge label-mono">03 · Safe Browsing</span>
          <MaskReveal show duration={700}>
            <h2 className="sg-step-title">黑名单检查</h2>
          </MaskReveal>
        </div>
        <div className="sg-safe-demo" aria-label="Safe Browsing 黑名单扫描">
          <div className="sg-scan-pipeline">
            <div className="sg-scan-url">
              <span className="label-mono">URL</span>
              <span className="sg-scan-target">phish-site.example/login</span>
            </div>
            <div className="sg-scan-beam" aria-hidden />
            <div className="sg-blacklist">
              <span className="label-mono">blacklist</span>
              <ul className="sg-bl-entries">
                <li className="sg-bl-hit">phish-site.example</li>
                <li>malware-cdn.net</li>
                <li>scam-redirect.io</li>
              </ul>
            </div>
          </div>
          <div className="sg-warning-card">
            <div className="sg-warning-icon" aria-hidden>!</div>
            <div className="sg-warning-copy">
              <span className="sg-warning-title">危险网站</span>
              <span className="sg-warning-sub">Google Safe Browsing 警告页</span>
            </div>
          </div>
        </div>
        <p className="sg-src label-mono">article L48</p>
      </div>
    );
  }

  if (step === 4) {
    return (
      <div className="sg-scene scene-pad sg-ext">
        <div className="sg-step-head">
          <span className="sg-step-badge label-mono">04 · webRequest</span>
          <MaskReveal show duration={700}>
            <h2 className="sg-step-title">企业策略 / 扩展拦截</h2>
          </MaskReveal>
        </div>
        <div className="sg-ext-grid" aria-label="组策略与扩展在请求发出前拦截">
          <div className="sg-ext-channel sg-ext-policy">
            <span className="sg-ext-type label-mono">Group Policy</span>
            <div className="sg-ext-card">
              <span className="sg-ext-rule">BlockThirdPartyCookies</span>
              <span className="sg-ext-rule">URLBlocklist</span>
            </div>
          </div>
          <div className="sg-ext-channel sg-ext-addon">
            <span className="sg-ext-type label-mono">Extension API</span>
            <div className="sg-ext-card">
              <span className="sg-ext-api label-mono">chrome.webRequest</span>
              <span className="sg-ext-action">onBeforeRequest → cancel</span>
            </div>
          </div>
          <div className="sg-ext-flow">
            <div className="sg-ext-req label-mono">outgoing request</div>
            <div className="sg-ext-cancel" aria-hidden>
              <span className="sg-cancel-x">×</span>
              <span className="label-mono">cancelled</span>
            </div>
          </div>
        </div>
        <p className="sg-src label-mono">article L50 · uBlock Origin 等</p>
      </div>
    );
  }

  return (
    <div className="sg-scene scene-pad sg-pass">
      <div className="sg-pass-track" aria-label="全部关卡通过后才进入网络层">
        <ul className="sg-pass-gates">
          {GATES.map((gate, idx) => (
            <li
              key={gate.id}
              className="sg-pass-node"
              style={{ animationDelay: `${idx * 200}ms` }}
            >
              <ShieldIcon className="sg-pass-shield" />
              <span className="sg-pass-label">{gate.label}</span>
            </li>
          ))}
        </ul>
        <svg className="sg-pass-line" viewBox="0 0 800 4" preserveAspectRatio="none">
          <line x1="0" y1="2" x2="800" y2="2" className="sg-pass-stroke" />
        </svg>
      </div>
      <div className="sg-pass-core">
        <MaskReveal show duration={800}>
          <h2 className="sg-pass-title">
            <span>过关后</span>
            <span className="sg-pass-accent">才发网络请求</span>
          </h2>
        </MaskReveal>
        <MaskReveal show delay={350} duration={700}>
          <div className="sg-pass-next">
            <span className="label-mono">next</span>
            <span className="sg-pass-layer">网络层 · DNS</span>
          </div>
        </MaskReveal>
      </div>
    </div>
  );
}
