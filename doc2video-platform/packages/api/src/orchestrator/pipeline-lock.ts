import { randomUUID } from "node:crypto";
import { Doc2VideoError } from "@doc2video/shared";

const LOCK_TTL_MS = 120_000;

export interface PipelineLock {
  acquire(runId: string, ttlMs?: number): Promise<string | null>;
  release(runId: string, token: string): Promise<void>;
}

/** In-process lock for MVP-A skeleton; swap for Redis in production. */
export class InMemoryPipelineLock implements PipelineLock {
  private readonly locks = new Map<string, { token: string; expiresAt: number }>();

  async acquire(runId: string, ttlMs = LOCK_TTL_MS): Promise<string | null> {
    const now = Date.now();
    const existing = this.locks.get(runId);
    if (existing && existing.expiresAt > now) return null;
    const token = randomUUID();
    this.locks.set(runId, { token, expiresAt: now + ttlMs });
    return token;
  }

  async release(runId: string, token: string): Promise<void> {
    const existing = this.locks.get(runId);
    if (existing?.token === token) this.locks.delete(runId);
  }
}

export async function withPipelineLock<T>(
  lock: PipelineLock,
  runId: string,
  fn: () => Promise<T>,
): Promise<T> {
  const token = await lock.acquire(runId);
  if (!token) {
    throw new Doc2VideoError(
      "PIPELINE_BUSY",
      `Pipeline run ${runId} is locked`,
      { runId },
    );
  }
  try {
    return await fn();
  } finally {
    await lock.release(runId, token);
  }
}
