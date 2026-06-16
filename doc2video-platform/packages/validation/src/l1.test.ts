import { describe, expect, it } from "vitest";
import { DEFAULT_PROJECT_LIMITS } from "@doc2video/shared";
import { runContentPlanL1, validateScriptStruct } from "./l1.js";

const VALID_SCRIPT = `${"口播节拍内容。".repeat(90)}\n\n---\n\n${"第二段节拍。".repeat(40)}`;

const VALID_OUTLINE = `# Video Outline

## 1. intro — 开场（3 steps · ~30s）

**信息池**：
- 主题：测试 —— article L1

**开发计划**：

- step 1 (~8s) — hero
- step 2 (~8s) — 标语
- step 3 (~8s) — 收尾
`;

describe("validateScriptStruct", () => {
  it("passes well-formed script", () => {
    const r = validateScriptStruct(VALID_SCRIPT, DEFAULT_PROJECT_LIMITS);
    expect(r.pass).toBe(true);
  });

  it("fails without beat separators", () => {
    const r = validateScriptStruct("x".repeat(600), DEFAULT_PROJECT_LIMITS);
    expect(r.pass).toBe(false);
    expect(r.gate).toBe("SCRIPT-STRUCT");
  });
});

describe("runContentPlanL1", () => {
  it("passes script + outline together", () => {
    const r = runContentPlanL1(VALID_SCRIPT, VALID_OUTLINE, DEFAULT_PROJECT_LIMITS);
    expect(r.pass).toBe(true);
  });
});
