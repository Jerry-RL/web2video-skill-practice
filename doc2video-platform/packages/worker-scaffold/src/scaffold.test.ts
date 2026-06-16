import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { nodeScaffold, removeExampleChapter, walkDirectory } from "./scaffold.js";

const SKILL_ROOT = join(
  import.meta.dirname,
  "../../../skills/builtin/web-video-presentation/1.2.2",
);

describe("nodeScaffold", () => {
  let target: string;

  beforeEach(async () => {
    target = await mkdtemp(join(tmpdir(), "scaffold-"));
  });

  afterEach(async () => {
    await rm(target, { recursive: true, force: true });
  });

  it("creates presentation tree with swiss-ikb theme", async () => {
    await nodeScaffold({
      skillRoot: SKILL_ROOT,
      targetDir: target,
      themeId: "swiss-ikb",
      skipNpm: true,
    });
    await removeExampleChapter(target);

    const files = await walkDirectory(target);
    expect(files.some((f) => f.relativePath === "src/App.tsx")).toBe(true);
    expect(files.some((f) => f.relativePath === "src/styles/tokens.css")).toBe(true);
    expect(files.some((f) => f.relativePath.includes("01-example"))).toBe(false);
  });
});
