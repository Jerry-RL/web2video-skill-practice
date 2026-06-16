import { describe, expect, it } from "vitest";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { DEFAULT_PROJECT_LIMITS } from "@doc2video/shared";
import { SkillRegistry, SkillRuntime } from "../src/skill-runtime.js";
import { renderTemplate } from "../src/template.js";

const REPO_ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "../../..");
const BUILTIN_DIR = join(REPO_ROOT, "skills/builtin");

describe("renderTemplate", () => {
  it("resolves nested paths", () => {
    const out = renderTemplate("theme={{config.themeId}} root={{paths.script}}", {
      config: { themeId: "swiss-ikb" },
      paths: { script: "content/script.md" },
    });
    expect(out).toContain("swiss-ikb");
    expect(out).toContain("content/script.md");
  });
});

describe("SkillRegistry builtin", () => {
  it("loads web-video-presentation pack", async () => {
    const registry = new SkillRegistry({ builtinDir: BUILTIN_DIR });
    await registry.loadBuiltin();
    const inst = registry.getByPackId("web-video-presentation", "1.2.2");
    expect(inst).toBeDefined();
    expect(inst!.manifest.stages.CONTENT_PLAN?.handler).toBe("agent");

    const runtime = new SkillRuntime(
      inst!,
      "/tmp/workspace",
      DEFAULT_PROJECT_LIMITS,
    );
    const result = await runtime.executeStage("CONTENT_PLAN", {
      workspace: "/tmp/workspace",
      config: {
        themeId: "swiss-ikb",
        developmentMode: "per_chapter",
        skill: {
          installationId: inst!.id,
          packId: "web-video-presentation",
          version: "1.2.2",
        },
        agent: {
          runtime: "local",
          model: "composer-2.5",
          timeoutMs: 1_800_000,
          maxAttempts: 3,
        },
        sandbox: { autoSleepMinutes: 15, pinDuringReview: true },
        validation: { enableL2Llm: false, strictNarrationsGate: true },
        notifications: { reviewTimeoutHours: 72 },
        locale: "zh-CN",
      },
      limits: DEFAULT_PROJECT_LIMITS,
    });

    expect(result.handler).toBe("agent");
    expect(result.prompt).toContain("script.md");
    expect(result.references?.length).toBe(2);
  });
});
