import { describe, expect, it } from "vitest";
import { Doc2VideoError } from "@doc2video/shared";
import { InMemoryPipelineLock, withPipelineLock } from "./pipeline-lock.js";

describe("withPipelineLock", () => {
  it("serializes concurrent acquires", async () => {
    const lock = new InMemoryPipelineLock();
    const token = await lock.acquire("run-1");
    expect(token).toBeTruthy();

    await expect(
      withPipelineLock(lock, "run-1", async () => "ok"),
    ).rejects.toBeInstanceOf(Doc2VideoError);

    await lock.release("run-1", token!);
    const result = await withPipelineLock(lock, "run-1", async () => "ok");
    expect(result).toBe("ok");
  });
});
