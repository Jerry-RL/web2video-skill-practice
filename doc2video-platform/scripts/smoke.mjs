/**
 * Smoke: load builtin skill pack and run CONTENT_PLAN stage resolution.
 * Run from repo root: npm run smoke
 */
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { DEFAULT_PROJECT_LIMITS } from "@doc2video/shared";
import { SkillRegistry, SkillRuntime } from "@doc2video/skill-runtime";

const __dirname = dirname(fileURLToPath(import.meta.url));
const builtinDir = join(__dirname, "../skills/builtin");

const registry = new SkillRegistry({ builtinDir });
await registry.loadBuiltin();

const inst = registry.getByPackId("web-video-presentation", "1.2.2");
if (!inst) {
  console.error("FAIL: builtin pack not found");
  process.exit(1);
}

const runtime = new SkillRuntime(inst, process.cwd(), DEFAULT_PROJECT_LIMITS);

const result = await runtime.executeStage("SCAFFOLD", {
  workspace: process.cwd(),
  config: {
    themeId: inst.manifest.themes?.default ?? "swiss-ikb",
    developmentMode: "per_chapter",
    skill: {
      installationId: inst.id,
      packId: inst.packId,
      version: inst.version,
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
  },
  limits: DEFAULT_PROJECT_LIMITS,
});

console.log("OK skill-runtime smoke");
console.log("  pack:", inst.packId, inst.version);
console.log("  SCAFFOLD shell:", result.shell?.entry);
console.log("  themes:", runtime.listThemeIds());
