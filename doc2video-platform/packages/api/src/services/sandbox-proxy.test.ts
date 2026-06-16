import { describe, expect, it } from "vitest";
import { buildSandboxTargetPath } from "./sandbox-proxy.js";

describe("buildSandboxTargetPath", () => {
  const prefix = "/api/v1/projects/abc/sandbox/preview";

  it("maps stripped root to Vite base path", () => {
    expect(buildSandboxTargetPath("/?token=xyz", prefix)).toBe(
      "/api/v1/projects/abc/sandbox/preview/",
    );
  });

  it("forwards asset paths under preview base", () => {
    expect(
      buildSandboxTargetPath("/assets/index.js?token=xyz", prefix),
    ).toBe("/api/v1/projects/abc/sandbox/preview/assets/index.js");
  });

  it("preserves non-token query params", () => {
    expect(
      buildSandboxTargetPath("/?chapter=1&token=xyz", prefix),
    ).toBe("/api/v1/projects/abc/sandbox/preview/?chapter=1");
  });
});
