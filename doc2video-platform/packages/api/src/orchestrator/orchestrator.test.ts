import { describe, expect, it } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DEFAULT_PROJECT_LIMITS } from "@doc2video/shared";
import { createAppContext, defaultProjectConfig } from "../context.js";
import { Orchestrator } from "./orchestrator.js";
import { InMemoryPipelineLock } from "./pipeline-lock.js";
import { ArtifactService } from "../services/artifact-service.js";
import { InMemoryJobQueue } from "../services/queue.js";
import { createMemoryRepositories, SEED_TENANT_ID } from "../repos/memory.js";

describe("Orchestrator INGEST completion", () => {
  it("advances to REVIEW_SOURCE after ingest", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "doc2video-orch-"));
    const repos = createMemoryRepositories();
    const artifacts = new ArtifactService({ dataRoot, repos });
    const queue = new InMemoryJobQueue();
    const orchestrator = new Orchestrator({
      repos,
      artifacts,
      queue,
      lock: new InMemoryPipelineLock(),
    });

    const ctx = await createAppContext({
      dataRoot,
      builtinSkillsDir: join(import.meta.dirname, "../../../../skills/builtin"),
      skillPackRoot: join(
        import.meta.dirname,
        "../../../../skills/builtin/web-video-presentation/1.2.2",
      ),
      port: 0,
      skipSandboxSpawn: true,
      skipScaffoldNpm: true,
    });

    const project = await repos.projects.create({
      tenantId: SEED_TENANT_ID,
      createdBy: "u1",
      title: "t",
      locale: "zh-CN",
      inputType: "document",
      limits: DEFAULT_PROJECT_LIMITS,
      config: defaultProjectConfig(ctx.skillRegistry),
    });

    await artifacts.commit({
      tenantId: SEED_TENANT_ID,
      projectId: project.id,
      artifacts: [
        {
          type: "ARTICLE",
          logicalPath: "source/article.md",
          content: "# x",
        },
      ],
    });

    const run = await orchestrator.startPipeline(project.id, "INGEST");
    const jobs = queue.drain();
    expect(jobs).toHaveLength(1);

    await orchestrator.onStageCompleted(jobs[0].stageRunId, {
      nextStage: "REVIEW_SOURCE",
    });

    const updated = await repos.pipelineRuns.get(run.id);
    expect(updated?.currentStage).toBe("REVIEW_SOURCE");
    expect(updated?.status).toBe("blocked");

    const review = await repos.reviews.getPendingForRun(run.id);
    expect(review?.kind).toBe("source");

    await rm(dataRoot, { recursive: true, force: true });
  });
});
