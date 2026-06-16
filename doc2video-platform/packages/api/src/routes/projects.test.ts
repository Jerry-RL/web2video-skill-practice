import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import type { Express } from "express";
import { createApp } from "../app.js";
import { createAppContext } from "../context.js";

const SAMPLE_ARTICLE = `# 浏览器工作流

## 第一章 导航

${"用户在地址栏输入 URL 后，浏览器会执行 DNS 解析、TCP 连接与 TLS 握手。".repeat(12)}

## 第二章 渲染

${"HTML 解析后构建 DOM，CSSOM 与布局树合并，最终绘制到屏幕。".repeat(12)}
`;

function delay(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

function testApiConfig(dataRoot: string) {
  const builtinSkillsDir = join(import.meta.dirname, "../../../../skills/builtin");
  return {
    dataRoot,
    builtinSkillsDir,
    skillPackRoot: join(builtinSkillsDir, "web-video-presentation", "1.2.2"),
    port: 0,
    skipSandboxSpawn: true,
    skipScaffoldNpm: true,
    skipBuild: true,
  };
}

async function waitForPipeline(
  app: Express,
  projectId: string,
  predicate: (body: {
    run: { currentStage: string; status: string } | null;
    pendingReview: { id: string; kind: string } | null;
  }) => boolean,
  timeoutMs = 12_000,
) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const res = await request(app)
      .get(`/api/v1/projects/${projectId}/pipeline`)
      .expect(200);
    if (predicate(res.body)) return res.body;
    await delay(80);
  }
  throw new Error("timeout waiting for pipeline state");
}

describe("projects API", () => {
  let dataRoot: string;
  let ctx: Awaited<ReturnType<typeof createAppContext>>;

  beforeEach(async () => {
    dataRoot = await mkdtemp(join(tmpdir(), "doc2video-api-"));
    ctx = await createAppContext(testApiConfig(dataRoot));
  });

  afterEach(async () => {
    await delay(400);
    await rm(dataRoot, { recursive: true, force: true });
  });

  it("creates project, uploads, starts ingest pipeline", async () => {
    const app = createApp(ctx);

    const createRes = await request(app)
      .post("/api/v1/projects")
      .send({ title: "Test Project" })
      .expect(201);

    const projectId = createRes.body.id as string;

    await request(app)
      .post(`/api/v1/projects/${projectId}/upload`)
      .attach("file", Buffer.from(SAMPLE_ARTICLE, "utf8"), {
        filename: "article.md",
        contentType: "text/markdown",
      })
      .expect(201);

    const startRes = await request(app)
      .post(`/api/v1/projects/${projectId}/start`)
      .expect(202);

    expect(startRes.body.currentStage).toBe("INGEST");
    expect(startRes.body.workerAuto).toBe(true);
  });

  it("script_only starts at CONTENT_PLAN", async () => {
    const app = createApp(ctx);

    const { body } = await request(app)
      .post("/api/v1/projects")
      .send({ title: "Script only", inputType: "script_only" })
      .expect(201);

    const script = `${"口播内容。".repeat(120)}\n\n---\n\n${"第二段。".repeat(60)}`;

    await request(app)
      .post(`/api/v1/projects/${body.id}/upload`)
      .attach("file", Buffer.from(script), { filename: "script.md" })
      .expect(201);

    const start = await request(app)
      .post(`/api/v1/projects/${body.id}/start`)
      .expect(202);

    expect(start.body.currentStage).toBe("CONTENT_PLAN");
  });
});

describe("pipeline E2E (M2)", () => {
  let dataRoot: string;
  let ctx: Awaited<ReturnType<typeof createAppContext>>;

  beforeEach(async () => {
    dataRoot = await mkdtemp(join(tmpdir(), "doc2video-pipe-"));
    ctx = await createAppContext(testApiConfig(dataRoot));
  });

  afterEach(async () => {
    await delay(400);
    await rm(dataRoot, { recursive: true, force: true });
  });

  it("runs INGEST → CONTENT_PLAN → REVIEW_PLAN", async () => {
    const app = createApp(ctx);

    const { body: created } = await request(app)
      .post("/api/v1/projects")
      .send({ title: "E2E" })
      .expect(201);

    await request(app)
      .post(`/api/v1/projects/${created.id}/upload`)
      .attach("file", Buffer.from(SAMPLE_ARTICLE, "utf8"), {
        filename: "article.md",
        contentType: "text/markdown",
      })
      .expect(201);

    await request(app).post(`/api/v1/projects/${created.id}/start`).expect(202);

    const atPlanReview = await waitForPipeline(
      app,
      created.id,
      (p) =>
        p.run?.currentStage === "REVIEW_PLAN" &&
        p.run?.status === "blocked" &&
        p.pendingReview?.kind === "plan",
    );

    expect(atPlanReview.pendingReview).toBeTruthy();

    const reviewRes = await request(app)
      .get(`/api/v1/reviews/${atPlanReview.pendingReview!.id}`)
      .expect(200);

    expect(reviewRes.body.script).toContain("---");
    expect(reviewRes.body.outline).toContain("## 1. main");

    await request(app)
      .post(`/api/v1/reviews/${atPlanReview.pendingReview!.id}/decision`)
      .send({
        decision: "approve",
        payload: {
          planSelections: {
            themeId: "swiss-ikb",
            developmentMode: "per_chapter",
          },
        },
      })
      .expect(200);

    const afterApprove = await waitForPipeline(
      app,
      created.id,
      (p) => p.run?.currentStage === "SCAFFOLD",
    );

    expect(afterApprove.run?.status).toBe("running");
  });
});

describe("pipeline E2E (M3)", () => {
  let dataRoot: string;
  let ctx: Awaited<ReturnType<typeof createAppContext>>;

  beforeEach(async () => {
    dataRoot = await mkdtemp(join(tmpdir(), "doc2video-m3-"));
    ctx = await createAppContext(testApiConfig(dataRoot));
  });

  afterEach(async () => {
    await delay(600);
    await rm(dataRoot, { recursive: true, force: true });
  });

  it("SCAFFOLD → CHAPTER_ANCHOR → REVIEW_ANCHOR + sandbox wake", async () => {
    const app = createApp(ctx);

    const { body: created } = await request(app)
      .post("/api/v1/projects")
      .send({ title: "M3 E2E" })
      .expect(201);

    await request(app)
      .post(`/api/v1/projects/${created.id}/upload`)
      .attach("file", Buffer.from(SAMPLE_ARTICLE, "utf8"), {
        filename: "article.md",
        contentType: "text/markdown",
      })
      .expect(201);

    await request(app).post(`/api/v1/projects/${created.id}/start`).expect(202);

    const atPlan = await waitForPipeline(
      app,
      created.id,
      (p) => p.run?.currentStage === "REVIEW_PLAN" && p.pendingReview?.kind === "plan",
    );

    await request(app)
      .post(`/api/v1/reviews/${atPlan.pendingReview!.id}/decision`)
      .send({
        decision: "approve",
        payload: { planSelections: { themeId: "swiss-ikb", developmentMode: "per_chapter" } },
      })
      .expect(200);

    const atAnchorReview = await waitForPipeline(
      app,
      created.id,
      (p) =>
        p.run?.currentStage === "REVIEW_ANCHOR" &&
        p.pendingReview?.kind === "chapter_anchor",
      15_000,
    );

    expect(atAnchorReview.pendingReview).toBeTruthy();

    const wake = await request(app)
      .post(`/api/v1/projects/${created.id}/sandbox/wake`)
      .expect(200);

    expect(wake.body.status).toBe("running");
    expect(wake.body.port).toBeGreaterThan(0);

    const urlRes = await request(app)
      .get(`/api/v1/projects/${created.id}/sandbox/url`)
      .expect(200);

    expect(urlRes.body.url).toMatch(
      /^\/api\/v1\/projects\/[^/]+\/sandbox\/preview\/\?token=/,
    );
  });
});

const TWO_CHAPTER_ARTICLE = `# TWO_CHAPTERS 双章演示

## 第一章 导航

${"用户在地址栏输入 URL 后，浏览器会执行 DNS 解析、TCP 连接与 TLS 握手。".repeat(12)}

## 第二章 渲染

${"HTML 解析后构建 DOM，CSSOM 与布局树合并，最终绘制到屏幕。".repeat(12)}
`;

describe("pipeline E2E (M4)", () => {
  let dataRoot: string;
  let ctx: Awaited<ReturnType<typeof createAppContext>>;

  beforeEach(async () => {
    dataRoot = await mkdtemp(join(tmpdir(), "doc2video-m4-"));
    ctx = await createAppContext(testApiConfig(dataRoot));
  });

  afterEach(async () => {
    await delay(600);
    await rm(dataRoot, { recursive: true, force: true });
  });

  async function approvePlan(app: Express, projectId: string) {
    const atPlan = await waitForPipeline(
      app,
      projectId,
      (p) => p.run?.currentStage === "REVIEW_PLAN" && p.pendingReview?.kind === "plan",
    );
    await request(app)
      .post(`/api/v1/reviews/${atPlan.pendingReview!.id}/decision`)
      .send({
        decision: "approve",
        payload: { planSelections: { themeId: "swiss-ikb", developmentMode: "per_chapter" } },
      })
      .expect(200);
  }

  it("two-chapter: ANCHOR → BATCH → REGISTRY merges chapters.ts", async () => {
    const app = createApp(ctx);

    const { body: created } = await request(app)
      .post("/api/v1/projects")
      .send({ title: "M4 E2E" })
      .expect(201);

    await request(app)
      .post(`/api/v1/projects/${created.id}/upload`)
      .attach("file", Buffer.from(TWO_CHAPTER_ARTICLE, "utf8"), {
        filename: "article.md",
        contentType: "text/markdown",
      })
      .expect(201);

    await request(app).post(`/api/v1/projects/${created.id}/start`).expect(202);

    await approvePlan(app, created.id);

    const atAnchor = await waitForPipeline(
      app,
      created.id,
      (p) =>
        p.run?.currentStage === "REVIEW_ANCHOR" &&
        p.pendingReview?.kind === "chapter_anchor",
      20_000,
    );

    expect(atAnchor.run?.chapterProgress).toHaveLength(2);

    const anchorBundle = await request(app)
      .get(`/api/v1/reviews/${atAnchor.pendingReview!.id}`)
      .expect(200);

    expect(anchorBundle.body.files.tsx).toContain("export default");

    await request(app)
      .post(`/api/v1/reviews/${atAnchor.pendingReview!.id}/decision`)
      .send({ decision: "approve" })
      .expect(200);

    const atChapterReview = await waitForPipeline(
      app,
      created.id,
      (p) =>
        p.run?.currentStage === "REVIEW_CHAPTER" &&
        p.pendingReview?.kind === "chapter",
      20_000,
    );

    expect(atChapterReview.pendingReview?.chapterId).toBeTruthy();

    await request(app)
      .post(`/api/v1/reviews/${atChapterReview.pendingReview!.id}/decision`)
      .send({ decision: "approve" })
      .expect(200);

    const atRegistry = await waitForPipeline(
      app,
      created.id,
      (p) =>
        p.run?.currentStage === "VALIDATE" ||
        p.run?.status === "completed",
      20_000,
    );

    expect(atRegistry.run?.chapterProgress?.every((c) => c.status === "approved")).toBe(
      true,
    );

    const chaptersTs = await ctx.artifacts.readLogicalPath(
      created.id,
      "presentation/src/registry/chapters.ts",
    );

    expect(chaptersTs).toContain("CHAPTERS");
    expect(chaptersTs).toContain('id: "main"');
    expect(chaptersTs).toContain('id: "part-2"');
  }, 60_000);
});

describe("pipeline E2E (M5)", () => {
  let dataRoot: string;
  let ctx: Awaited<ReturnType<typeof createAppContext>>;

  beforeEach(async () => {
    dataRoot = await mkdtemp(join(tmpdir(), "doc2video-m5-"));
    ctx = await createAppContext(testApiConfig(dataRoot));
  });

  afterEach(async () => {
    await delay(600);
    await rm(dataRoot, { recursive: true, force: true });
  });

  async function approvePlan(app: Express, projectId: string) {
    const atPlan = await waitForPipeline(
      app,
      projectId,
      (p) => p.run?.currentStage === "REVIEW_PLAN" && p.pendingReview?.kind === "plan",
    );
    await request(app)
      .post(`/api/v1/reviews/${atPlan.pendingReview!.id}/decision`)
      .send({
        decision: "approve",
        payload: { planSelections: { themeId: "swiss-ikb", developmentMode: "per_chapter" } },
      })
      .expect(200);
  }

  async function runTwoChapterToRegistry(app: Express, projectId: string) {
    await approvePlan(app, projectId);

    const atAnchor = await waitForPipeline(
      app,
      projectId,
      (p) =>
        p.run?.currentStage === "REVIEW_ANCHOR" &&
        p.pendingReview?.kind === "chapter_anchor",
      20_000,
    );

    await request(app)
      .post(`/api/v1/reviews/${atAnchor.pendingReview!.id}/decision`)
      .send({ decision: "approve" })
      .expect(200);

    const atChapter = await waitForPipeline(
      app,
      projectId,
      (p) =>
        p.run?.currentStage === "REVIEW_CHAPTER" &&
        p.pendingReview?.kind === "chapter",
      20_000,
    );

    await request(app)
      .post(`/api/v1/reviews/${atChapter.pendingReview!.id}/decision`)
      .send({ decision: "approve" })
      .expect(200);

    await waitForPipeline(
      app,
      projectId,
      (p) =>
        p.run?.currentStage === "VALIDATE" ||
        p.run?.status === "completed",
      20_000,
    );
  }

  it("VALIDATE → DELIVER produces zip and completes pipeline", async () => {
    const app = createApp(ctx);

    const { body: created } = await request(app)
      .post("/api/v1/projects")
      .send({ title: "M5 E2E" })
      .expect(201);

    await request(app)
      .post(`/api/v1/projects/${created.id}/upload`)
      .attach("file", Buffer.from(TWO_CHAPTER_ARTICLE, "utf8"), {
        filename: "article.md",
        contentType: "text/markdown",
      })
      .expect(201);

    await request(app).post(`/api/v1/projects/${created.id}/start`).expect(202);

    await runTwoChapterToRegistry(app, created.id);

    const delivered = await waitForPipeline(
      app,
      created.id,
      (p) => p.run?.status === "completed",
      25_000,
    );

    expect(delivered.run?.currentStage).toBe("DELIVER");

    const project = await ctx.repos.projects.get(created.id);
    expect(project?.status).toBe("delivered");

    const validation = await ctx.artifacts.readLogicalPath(
      created.id,
      "build/validation-report.json",
    );
    expect(validation).toContain('"pass": true');

    const deliveryRes = await request(app)
      .get(`/api/v1/projects/${created.id}/delivery`)
      .expect(200);

    expect(deliveryRes.body.logicalPath).toMatch(/^delivery\/bundle-\d+\.zip$/);
    expect(deliveryRes.body.bytes).toBeGreaterThan(100);

    const download = await request(app)
      .get(`/api/v1/projects/${created.id}/delivery/download`)
      .expect(200);

    expect(download.headers["content-type"]).toMatch(/zip/);
    const contentLength = Number(download.headers["content-length"]);
    expect(contentLength).toBeGreaterThan(100);
  }, 60_000);
});
