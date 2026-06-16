import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { SkillPackManifest } from "@doc2video/shared";
import { Doc2VideoError } from "@doc2video/shared";

const REQUIRED_API = "doc2video.skill/v1";

export async function loadSkillPackFromDir(
  packRoot: string,
): Promise<SkillPackManifest> {
  const manifestPath = join(packRoot, "skill.pack.json");
  let raw: string;
  try {
    raw = await readFile(manifestPath, "utf8");
  } catch {
    throw new Doc2VideoError(
      "SKILL_PACK_NOT_FOUND",
      `Missing skill.pack.json at ${manifestPath}`,
    );
  }

  let manifest: SkillPackManifest;
  try {
    manifest = JSON.parse(raw) as SkillPackManifest;
  } catch (e) {
    throw new Doc2VideoError(
      "SKILL_PACK_INVALID",
      `Invalid JSON in skill.pack.json`,
      { cause: String(e) },
    );
  }

  validateSkillPackManifest(manifest, packRoot);
  return manifest;
}

export function validateSkillPackManifest(
  manifest: SkillPackManifest,
  packRoot: string,
): void {
  const errors: string[] = [];

  if (!manifest.id?.match(/^[a-z0-9][a-z0-9-]{0,63}$/)) {
    errors.push("id must match ^[a-z0-9][a-z0-9-]{0,63}$");
  }
  if (!manifest.version?.match(/^\d+\.\d+\.\d+/)) {
    errors.push("version must be semver");
  }
  if (manifest.apiVersion !== REQUIRED_API) {
    errors.push(`apiVersion must be ${REQUIRED_API}`);
  }
  if (!manifest.pipelineProfile) errors.push("pipelineProfile required");
  if (!manifest.artifacts?.layout) errors.push("artifacts.layout required");
  if (!manifest.artifacts?.paths?.script) errors.push("artifacts.paths.script required");
  if (!manifest.stages || Object.keys(manifest.stages).length === 0) {
    errors.push("stages required");
  }

  for (const [stageId, def] of Object.entries(manifest.stages ?? {})) {
    if (!def.handler) errors.push(`stages.${stageId}: handler required`);
    if (def.handler === "agent") {
      const a = def as { promptTemplate?: string };
      if (!a.promptTemplate) {
        errors.push(`stages.${stageId}: promptTemplate required for agent`);
      }
    }
    if (def.handler === "shell") {
      const s = def as { entry?: string };
      if (!s.entry) errors.push(`stages.${stageId}: entry required for shell`);
    }
    if (def.handler === "platform") {
      const p = def as { delegate?: string };
      if (!p.delegate) errors.push(`stages.${stageId}: delegate required`);
    }
  }

  if (errors.length > 0) {
    throw new Doc2VideoError("SKILL_PACK_INVALID", "Skill pack validation failed", {
      packRoot,
      errors,
    });
  }
}
