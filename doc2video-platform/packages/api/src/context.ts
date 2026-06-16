import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  DEFAULT_PROJECT_LIMITS,
  mergeLimits,
  type InputType,
  type ProjectConfig,
} from "@doc2video/shared";
import { SkillRegistry } from "@doc2video/skill-runtime";
import { LocalSandboxManager } from "@doc2video/sandbox-manager";
import { ArtifactService } from "./services/artifact-service.js";
import { InMemoryJobQueue } from "./services/queue.js";
import { Orchestrator } from "./orchestrator/orchestrator.js";
import { InMemoryPipelineLock } from "./orchestrator/pipeline-lock.js";
import { attachAutoWorker } from "./workers/dispatcher.js";
import {
  createMemoryRepositories,
  SEED_TENANT_ID,
  SEED_USER_ID,
} from "./repos/memory.js";
import type { Repositories } from "./repos/interfaces.js";

const repoRoot = join(fileURLToPath(new URL(".", import.meta.url)), "../../..");

export interface ApiConfig {
  dataRoot: string;
  builtinSkillsDir: string;
  skillPackRoot: string;
  port: number;
  skipSandboxSpawn: boolean;
  skipScaffoldNpm: boolean;
  skipBuild: boolean;
}

export function loadConfig(): ApiConfig {
  const builtinSkillsDir =
    process.env.SKILLS_BUILTIN_DIR ?? join(repoRoot, "skills/builtin");
  return {
    dataRoot: process.env.DATA_ROOT ?? join(repoRoot, ".data"),
    builtinSkillsDir,
    skillPackRoot: join(builtinSkillsDir, "web-video-presentation", "1.2.2"),
    port: Number(process.env.PORT ?? 3001),
    skipSandboxSpawn: process.env.SKIP_SANDBOX_SPAWN === "1",
    skipScaffoldNpm: process.env.SKIP_SCAFFOLD_NPM === "1",
    skipBuild: process.env.SKIP_BUILD === "1",
  };
}

export interface AppContext {
  config: ApiConfig;
  repos: Repositories;
  artifacts: ArtifactService;
  queue: InMemoryJobQueue;
  orchestrator: Orchestrator;
  skillRegistry: SkillRegistry;
  sandbox: LocalSandboxManager;
  workerDispatcher: ReturnType<typeof attachAutoWorker>;
  tenantId: string;
  userId: string;
}

export async function createAppContext(
  config: ApiConfig = loadConfig(),
): Promise<AppContext> {
  const repos = createMemoryRepositories();
  const artifacts = new ArtifactService({ dataRoot: config.dataRoot, repos });
  const queue = new InMemoryJobQueue();
  const lock = new InMemoryPipelineLock();
  const orchestrator = new Orchestrator({ repos, artifacts, queue, lock });

  const skillRegistry = new SkillRegistry({ builtinDir: config.builtinSkillsDir });
  await skillRegistry.loadBuiltin();

  const sandbox = new LocalSandboxManager({
    sandboxesRoot: join(config.dataRoot, "sandboxes"),
    skipSpawn: config.skipSandboxSpawn,
    syncPresentation: async (projectId, targetDir) => {
      await artifacts.syncPresentationTree(projectId, targetDir);
    },
  });

  const base = {
    config,
    repos,
    artifacts,
    queue,
    orchestrator,
    skillRegistry,
    sandbox,
    tenantId: SEED_TENANT_ID,
    userId: SEED_USER_ID,
  };

  const workerDispatcher = attachAutoWorker(base as AppContext);

  return { ...base, workerDispatcher };
}

export function defaultProjectConfig(
  skillRegistry: SkillRegistry,
  overrides: Partial<ProjectConfig> = {},
): ProjectConfig {
  const inst = skillRegistry.getByPackId("web-video-presentation", "1.2.2");
  if (!inst) {
    throw new Error("Builtin skill pack web-video-presentation@1.2.2 not found");
  }

  return {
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
    locale: "zh-CN",
    ...overrides,
  };
}

export function resolveLimits(
  skillRegistry: SkillRegistry,
  partial?: Partial<typeof DEFAULT_PROJECT_LIMITS>,
) {
  const inst = skillRegistry.getByPackId("web-video-presentation", "1.2.2");
  const packLimits = (inst?.manifest.limits?.default ??
    {}) as typeof DEFAULT_PROJECT_LIMITS;
  return mergeLimits(
    { ...DEFAULT_PROJECT_LIMITS, ...partial },
    packLimits,
  );
}

export type { InputType };
