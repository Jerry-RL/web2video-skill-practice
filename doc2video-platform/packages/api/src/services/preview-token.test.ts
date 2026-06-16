import { describe, expect, it, afterEach } from "vitest";
import {
  clearPreviewSessionsForTests,
  createPreviewSession,
  createPreviewToken,
  getPreviewSession,
  verifyPreviewToken,
} from "./preview-token.js";

describe("preview-token", () => {
  const secret = "test-secret";

  afterEach(() => {
    clearPreviewSessionsForTests();
  });

  it("signs and verifies preview tokens", () => {
    const claims = {
      projectId: "proj-1",
      userId: "user-1",
      tenantId: "tenant-1",
      exp: Date.now() + 60_000,
      ro: true,
    };

    const token = createPreviewToken(claims, secret);
    const verified = verifyPreviewToken(token, secret, "proj-1");

    expect(verified).toMatchObject({
      projectId: "proj-1",
      userId: "user-1",
      ro: true,
    });
  });

  it("rejects expired tokens", () => {
    const token = createPreviewToken(
      {
        projectId: "proj-1",
        userId: "user-1",
        tenantId: "tenant-1",
        exp: Date.now() - 1,
      },
      secret,
    );

    expect(verifyPreviewToken(token, secret, "proj-1")).toBeNull();
  });

  it("tracks preview sessions", () => {
    const session = createPreviewSession({
      projectId: "proj-1",
      userId: "user-1",
      tenantId: "tenant-1",
      exp: Date.now() + 60_000,
    });

    expect(getPreviewSession(session.id)?.projectId).toBe("proj-1");
  });
});
