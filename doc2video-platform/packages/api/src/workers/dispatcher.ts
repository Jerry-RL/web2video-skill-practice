import type { StageJobPayload } from "@doc2video/shared";
import { runIngestJob } from "@doc2video/worker-ingest";
import { runAgentJob } from "@doc2video/worker-agent";
import { runScaffoldJob } from "@doc2video/worker-scaffold";
import { runRegistryJob } from "@doc2video/worker-registry";
import { runBuildJob } from "@doc2video/worker-build";
import { runDeliverJob } from "@doc2video/worker-deliver";
import type { AppContext } from "../context.js";
import { createWorkerHooks } from "./hooks.js";

export class WorkerDispatcher {
  private readonly hooks;

  constructor(private readonly ctx: AppContext) {
    this.hooks = createWorkerHooks(ctx);
  }

  async dispatch(job: StageJobPayload): Promise<void> {
    switch (job.jobName) {
      case "ingest":
        return runIngestJob(this.hooks, job);
      case "agent":
        return runAgentJob(
          { hooks: this.hooks, skillRegistry: this.ctx.skillRegistry },
          job,
        );
      case "scaffold":
        return runScaffoldJob(
          {
            hooks: this.hooks,
            skillRoot: this.ctx.config.skillPackRoot,
            skipNpm: this.ctx.config.skipScaffoldNpm,
          },
          job,
        );
      case "registry":
        return runRegistryJob(this.hooks, job);
      case "build":
        return runBuildJob(
          { hooks: this.hooks, skipBuild: this.ctx.config.skipBuild },
          job,
        );
      case "deliver":
        return runDeliverJob(this.hooks, job);
      default:
        console.warn(`No worker registered for job: ${job.jobName}`);
    }
  }

  async processPending(): Promise<number> {
    const jobs = this.ctx.queue.drain();
    for (const job of jobs) {
      await this.dispatch(job);
    }
    return jobs.length;
  }
}

export function attachAutoWorker(
  ctx: Omit<AppContext, "workerDispatcher">,
): WorkerDispatcher {
  const dispatcher = new WorkerDispatcher(ctx as AppContext);
  ctx.queue.setOnEnqueue(async (job) => {
    try {
      await dispatcher.dispatch(job);
    } catch (err) {
      console.error("[worker] job failed", job.stageRunId, err);
      const hooks = createWorkerHooks(ctx as AppContext);
      await hooks.failStage(job.stageRunId, {
        code: "STAGE_FAILED",
        message: err instanceof Error ? err.message : String(err),
      });
    }
  });
  return dispatcher;
}
