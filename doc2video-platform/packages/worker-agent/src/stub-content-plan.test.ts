import { describe, expect, it } from "vitest";
import { DEFAULT_PROJECT_LIMITS } from "@doc2video/shared";
import { runContentPlanL1 } from "@doc2video/validation";
import { stubContentPlan } from "./stub-content-plan.js";

describe("stubContentPlan", () => {
  it("produces L1-valid script and outline", () => {
    const article = `# 浏览器工作流\n\n${"段落内容说明技术细节。".repeat(30)}`;
    const { script, outline } = stubContentPlan(article, DEFAULT_PROJECT_LIMITS);
    const l1 = runContentPlanL1(script, outline, DEFAULT_PROJECT_LIMITS);
    expect(l1.pass).toBe(true);
    expect(outline).toContain("## 1. main");
  });
});
