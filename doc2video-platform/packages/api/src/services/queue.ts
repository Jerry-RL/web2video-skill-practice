import type { StageJobPayload } from "../domain.js";

export interface JobQueue {
  add(jobName: string, payload: StageJobPayload): Promise<void>;
  drain(): StageJobPayload[];
  setOnEnqueue(handler: (payload: StageJobPayload) => Promise<void>): void;
}

export class InMemoryJobQueue implements JobQueue {
  private readonly jobs: Array<{ jobName: string; payload: StageJobPayload }> =
    [];
  private onEnqueue?: (payload: StageJobPayload) => Promise<void>;

  setOnEnqueue(handler: (payload: StageJobPayload) => Promise<void>): void {
    this.onEnqueue = handler;
  }

  async add(jobName: string, payload: StageJobPayload): Promise<void> {
    if (this.onEnqueue) {
      const job = payload;
      setImmediate(() => {
        void this.onEnqueue!(job).catch((err) => {
          console.error("[worker] job failed", job.stageRunId, err);
        });
      });
      return;
    }
    this.jobs.push({ jobName, payload });
  }

  drain(): StageJobPayload[] {
    return this.jobs.splice(0).map((j) => j.payload);
  }
}
