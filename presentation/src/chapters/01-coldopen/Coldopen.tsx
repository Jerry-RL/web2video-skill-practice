import { MaskReveal } from "../../components/MaskReveal";
import type { ChapterStepProps } from "../../registry/types";
import "./Coldopen.css";

const PIPELINE = [
  { id: "os", label: "操作系统", sub: "OS" },
  { id: "net", label: "网络", sub: "Network Stack" },
  { id: "kernel", label: "浏览器内核", sub: "Browser Process" },
  { id: "render", label: "渲染引擎", sub: "Renderer" },
] as const;

const AUDIENCE = ["前端", "后端", "架构"] as const;

export default function ColdopenChapter({ step }: ChapterStepProps) {
  if (step === 0) {
    return (
      <div className="co-scene scene-pad">
        <div className="co-browser" aria-label="浏览器地址栏示意（待替换真素材）">
          <div className="co-browser-chrome">
            <span className="co-dot" />
            <span className="co-dot" />
            <span className="co-dot" />
            <div className="co-addr">
              <span className="co-lock" aria-hidden>
                <svg viewBox="0 0 12 14" width="14" height="16">
                  <path
                    d="M2 6V4a4 4 0 1 1 8 0v2"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                  />
                  <rect
                    x="1"
                    y="6"
                    width="10"
                    height="7"
                    rx="1"
                    fill="currentColor"
                  />
                </svg>
              </span>
              <span className="co-url">example.com</span>
              <span className="co-caret" aria-hidden />
            </div>
          </div>
          <div className="co-viewport">
            <div className="co-page-flash" />
            <div className="co-page-skeleton">
              <div className="co-sk-bar" />
              <div className="co-sk-line co-sk-w80" />
              <div className="co-sk-line co-sk-w60" />
              <div className="co-sk-line co-sk-w70" />
            </div>
          </div>
          <div className="co-enter-key" aria-hidden>
            <span>↵</span>
            <span className="co-enter-label">Enter</span>
          </div>
        </div>
        <p className="co-caption label-mono">browser UI · placeholder — 可替换真录屏</p>
      </div>
    );
  }

  if (step === 1) {
    return (
      <div className="co-scene scene-pad co-instant">
        <div className="co-instant-ring" aria-hidden />
        <div className="co-instant-core">
          <MaskReveal show duration={700}>
            <span className="co-instant-word">一瞬间</span>
          </MaskReveal>
          <MaskReveal show delay={280} duration={600}>
            <span className="hero-num co-instant-num">&lt;1s</span>
          </MaskReveal>
        </div>
        <MaskReveal show delay={500} duration={650}>
          <p className="co-instant-sub">按下回车 → 页面出现</p>
        </MaskReveal>
      </div>
    );
  }

  if (step === 2) {
    return (
      <div className="co-scene scene-pad co-pipeline">
        <div className="kicker">背后其实在协作</div>
        <div className="co-pipe-track" aria-label="四层子系统协作示意">
          <svg className="co-pipe-svg" viewBox="0 0 1200 120" preserveAspectRatio="none">
            <line x1="80" y1="60" x2="1120" y2="60" className="co-pipe-line" />
          </svg>
          <ul className="co-pipe-nodes">
            {PIPELINE.map((node, idx) => (
              <li
                key={node.id}
                className="co-pipe-node"
                style={{ animationDelay: `${idx * 420}ms` }}
              >
                <span className="co-pipe-idx hero-num">{String(idx + 1).padStart(2, "0")}</span>
                <span className="co-pipe-label">{node.label}</span>
                <span className="co-pipe-sub">{node.sub}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="co-pipe-foot label-mono">article L5 — 多子系统精密协作</p>
      </div>
    );
  }

  return (
    <div className="co-scene scene-pad co-benefit">
      <div className="co-benefit-grid">
        <div className="co-benefit-main">
          <div className="kicker">搞懂这条链路</div>
          <h2 className="co-benefit-h">
            <MaskReveal show duration={800}>
              <span>查瓶颈</span>
            </MaskReveal>
            <MaskReveal show delay={220} duration={800}>
              <span className="co-benefit-accent">更准</span>
            </MaskReveal>
          </h2>
          <MaskReveal show delay={450} duration={750}>
            <p className="co-benefit-p">设计 Web 应用，也会稳很多。</p>
          </MaskReveal>
        </div>
        <div className="co-benefit-side">
          <span className="co-benefit-side-label label-mono">适用</span>
          <ul className="co-audience">
            {AUDIENCE.map((role, idx) => (
              <li
                key={role}
                className="co-audience-item"
                style={{ animationDelay: `${600 + idx * 180}ms` }}
              >
                {role}
              </li>
            ))}
          </ul>
          <p className="co-benefit-quote">都值得把这一趟走明白</p>
          <span className="co-benefit-src label-mono">article L6</span>
        </div>
      </div>
    </div>
  );
}
