import { describe, expect, it } from "vitest";
import { validatePresentationStructure } from "./validate-presentation.js";

const outline = `# Video Outline

## 1. main — Title（2 steps · ~16s）

**信息池**：
- 主题：Title —— article L1
- 文件夹：01-main

**开发计划**：

- step 1 (~8s) — a
- step 2 (~8s) — b
`;

describe("validatePresentationStructure", () => {
  it("passes when registry and chapter bundle exist", async () => {
    const files = new Map<string, string>([
      ["presentation/src/registry/chapters.ts", "export const CHAPTERS = [];"],
      ["presentation/src/hooks/useStepper.ts", 'const STORAGE_KEY = "presentation-cursor-v2";'],
      ["presentation/package.json", "{}"],
      ["presentation/src/chapters/01-main/Main.tsx", "export default function Main() {}"],
      ["presentation/src/chapters/01-main/Main.css", ".x {}"],
      ["presentation/src/chapters/01-main/narrations.ts", "export const narrations = [];"],
    ]);

    const report = await validatePresentationStructure(
      async (p) => files.get(p) ?? null,
      outline,
    );

    expect(report.pass).toBe(true);
  });

  it("fails when chapters.ts missing", async () => {
    const report = await validatePresentationStructure(async () => null, outline);
    expect(report.pass).toBe(false);
    expect(report.results.some((r) => r.gate === "REGISTRY" && !r.pass)).toBe(true);
  });
});
