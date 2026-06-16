import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type {
  CheckpointTemplate,
  ProjectConfig,
  ProjectLimits,
  SkillInstallation,
  StageId,
} from "@doc2video/shared";
import {
  DEFAULT_PROJECT_LIMITS,
  Doc2VideoError,
  mergeLimits,
  type ReviewKind,
  type SkillPackManifest,
} from "@doc2video/shared";
import { loadSkillPackFromDir } from "./load-pack.js";
import { renderTemplate } from "./template.js";

export interface SkillRegistryOptions {
  builtinDir: string;
}

/** In-memory registry; M2+ persists to PostgreSQL. */
export class SkillRegistry {
  private installations = new Map<string, SkillInstallation>();

  constructor(private readonly options: SkillRegistryOptions) {}

  async loadBuiltin(): Promise<void> {
    const entries = [
      { packId: "web-video-presentation", version: "1.2.2" },
    ] as const;

    for (const { packId, version } of entries) {
      const rootPath = join(this.options.builtinDir, packId, version);
      const manifest = await loadSkillPackFromDir(rootPath);
      const id = `builtin:${packId}@${version}`;
      this.installations.set(id, {
        id,
        tenantId: "builtin",
        packId,
        version,
        displayName: manifest.displayName,
        status: "published",
        source: "builtin",
        rootPath,
        manifest,
      });
    }
  }

  get(installationId: string): SkillInstallation {
    const inst = this.installations.get(installationId);
    if (!inst) {
      throw new Doc2VideoError(
        "SKILL_PACK_NOT_FOUND",
        `Skill installation not found: ${installationId}`,
      );
    }
    return inst;
  }

  getByPackId(
    packId: string,
    version?: string,
  ): SkillInstallation | undefined {
    for (const inst of this.installations.values()) {
      if (inst.packId !== packId) continue;
      if (version && inst.version !== version) continue;
      if (inst.status !== "published") continue;
      return inst;
    }
    return undefined;
  }

  listPublished(tenantId = "builtin"): SkillInstallation[] {
    return [...this.installations.values()].filter(
      (i) =>
        i.status === "published" &&
        (i.tenantId === tenantId || i.source === "builtin"),
    );
  }
}

export interface StageContext {
  workspace: string;
  config: ProjectConfig;
  limits: ProjectLimits;
  chapter?: {
    ordinal: number;
    id: string;
    slug: string;
    folderName: string;
    componentName: string;
    cssPrefix: string;
    title: string;
    mode: "anchor" | "single";
  };
}

export interface StageResult {
  handler: string;
  /** Resolved prompt for agent stages (for logging / agent worker). */
  prompt?: string;
  references?: string[];
  shell?: { entry: string; args: string[]; cwd: string };
  compose?: Array<{ shell: string; cwd: string }>;
  delegate?: string;
  forbiddenGlobs?: string[];
}

export class SkillRuntime {
  private readonly manifest: SkillPackManifest;
  private readonly limits: ProjectLimits;

  constructor(
    private readonly installation: SkillInstallation,
    private readonly workspaceRoot: string,
    projectLimits: ProjectLimits = DEFAULT_PROJECT_LIMITS,
  ) {
    this.manifest = installation.manifest;
    this.limits = mergeLimits(
      projectLimits,
      (installation.manifest.limits?.default ?? {}) as ProjectLimits,
    );
  }

  getManifest(): SkillPackManifest {
    return this.manifest;
  }

  getArtifactPaths(): Record<string, string> {
    return this.manifest.artifacts.paths;
  }

  getEffectiveLimits(): ProjectLimits {
    return this.limits;
  }

  getStageDef(stageId: StageId) {
    const def = this.manifest.stages[stageId];
    if (!def) {
      throw new Doc2VideoError(
        "SKILL_STAGE_NOT_DEFINED",
        `Stage ${stageId} not defined in pack ${this.installation.packId}@${this.installation.version}`,
      );
    }
    return def;
  }

  async executeStage(
    stageId: StageId,
    ctx: StageContext,
  ): Promise<StageResult> {
    const def = this.getStageDef(stageId);
    const templateCtx = buildTemplateContext(
      this.workspaceRoot,
      this.manifest,
      ctx,
      this.limits,
    );

    switch (def.handler) {
      case "agent": {
        const promptPath = join(
          this.installation.rootPath,
          def.promptTemplate,
        );
        const promptRaw = await readFile(promptPath, "utf8");
        const prompt = renderTemplate(promptRaw, templateCtx);
        const references = (def.references ?? []).map((r) =>
          join(this.installation.rootPath, r),
        );
        return {
          handler: "agent",
          prompt,
          references,
          forbiddenGlobs: def.forbiddenGlobs,
        };
      }
      case "shell": {
        const entry = renderTemplate(def.entry, templateCtx);
        const args = (def.args ?? []).map((a) => renderTemplate(a, templateCtx));
        const cwd = renderTemplate(def.cwd ?? "{{workspace}}", templateCtx);
        return {
          handler: "shell",
          shell: {
            entry: join(this.installation.rootPath, entry),
            args,
            cwd: cwd === "{{workspace}}" ? this.workspaceRoot : cwd,
          },
        };
      }
      case "compose": {
        return {
          handler: "compose",
          compose: def.steps.map((step) => ({
            shell: renderTemplate(step.shell, templateCtx),
            cwd: renderTemplate(
              step.cwd ?? "{{workspace}}",
              templateCtx,
            ).replace("{{workspace}}", this.workspaceRoot),
          })),
        };
      }
      case "platform": {
        return { handler: "platform", delegate: def.delegate };
      }
      default:
        throw new Doc2VideoError(
          "UNSUPPORTED_HANDLER",
          `Unknown handler on stage ${stageId}`,
        );
    }
  }

  async loadCheckpoint(kind: ReviewKind): Promise<CheckpointTemplate> {
    const key =
      kind === "chapter_anchor"
        ? "chapter_anchor"
        : kind === "source"
          ? "plan"
          : kind;
    const cp = this.manifest.checkpoints?.[key];
    if (!cp) {
      throw new Doc2VideoError(
        "SKILL_PACK_INVALID",
        `Checkpoint ${kind} not in pack`,
      );
    }
    const raw = await readFile(
      join(this.installation.rootPath, cp.template),
      "utf8",
    );
    return JSON.parse(raw) as CheckpointTemplate;
  }

  listThemeIds(): string[] {
    // Sync scan deferred to worker; return default for MVP skeleton
    return [this.manifest.themes?.default ?? "swiss-ikb"];
  }
}

function buildTemplateContext(
  workspace: string,
  manifest: SkillPackManifest,
  ctx: StageContext,
  limits: ProjectLimits,
): Record<string, unknown> {
  return {
    workspace,
    paths: manifest.artifacts.paths,
    config: ctx.config,
    limits,
    chapter: ctx.chapter
      ? { ...ctx.chapter, mode: ctx.chapter.mode }
      : undefined,
  };
}
