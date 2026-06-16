import { Router, type Request } from "express";
import { Doc2VideoError } from "@doc2video/shared";
import type { AppContext } from "../context.js";
import { proxyToSandbox } from "../services/sandbox-proxy.js";
import {
  authorizePreviewRequest,
  issuePreviewUrl,
  previewBase,
  previewSessionCookie,
} from "../services/sandbox-preview.js";
import { previewPath } from "../services/preview-token.js";

async function ensurePresentationReady(ctx: AppContext, projectId: string) {
  const manifest = await ctx.artifacts.resolveHead(projectId);
  const hasPresentation = Object.keys(manifest.head).some((p) =>
    p.startsWith("presentation/"),
  );
  if (!hasPresentation) {
    throw new Doc2VideoError(
      "SANDBOX_UNAVAILABLE",
      "SCAFFOLD must complete before sandbox preview",
    );
  }
}

export function createSandboxRouter(ctx: AppContext): Router {
  const router = Router();
  const pid = (req: Request) => String(req.params.id);

  router.post("/:id/sandbox/wake", async (req, res, next) => {
    try {
      const project = await ctx.repos.projects.get(pid(req));
      if (!project) {
        throw new Doc2VideoError("PROJECT_NOT_FOUND", "Project not found");
      }

      await ensurePresentationReady(ctx, project.id);

      const result = await ctx.sandbox.wake(project.id, {
        viteBase: previewBase(project.id),
      });
      await ctx.repos.events.append({
        projectId: project.id,
        type: "sandbox.state",
        payload: { status: result.status, port: result.port },
      });

      res.json({ status: result.status, port: result.port });
    } catch (e) {
      next(e);
    }
  });

  router.get("/:id/sandbox/url", async (req, res, next) => {
    try {
      const project = await ctx.repos.projects.get(pid(req));
      if (!project) {
        throw new Doc2VideoError("PROJECT_NOT_FOUND", "Project not found");
      }

      const inst = ctx.sandbox.getInstance(project.id);
      if (!inst?.port || (inst.status !== "running" && inst.status !== "pinned")) {
        throw new Doc2VideoError(
          "SANDBOX_UNAVAILABLE",
          "Sandbox not running — call POST sandbox/wake first",
        );
      }

      const chapter =
        typeof req.query.chapter === "string"
          ? Number.parseInt(req.query.chapter, 10)
          : undefined;
      const step =
        typeof req.query.step === "string"
          ? Number.parseInt(req.query.step, 10)
          : undefined;

      const urlInfo = issuePreviewUrl(ctx, project.id, {
        chapter: Number.isFinite(chapter) ? chapter : undefined,
        step: Number.isFinite(step) ? step : undefined,
      });

      res.json(urlInfo);
    } catch (e) {
      next(e);
    }
  });

  router.post("/:id/sandbox/pin", async (req, res, next) => {
    try {
      const project = await ctx.repos.projects.get(pid(req));
      if (!project) {
        throw new Doc2VideoError("PROJECT_NOT_FOUND", "Project not found");
      }

      const pinned = Boolean((req.body as { pinned?: boolean }).pinned ?? true);
      const result = await ctx.sandbox.pin(project.id, pinned);
      res.json(result);
    } catch (e) {
      next(e);
    }
  });

  const handlePreviewProxy = (req: Request, res: import("express").Response) => {
    const projectId = pid(req);
    const claims = authorizePreviewRequest(ctx, projectId, {
      query: req.query as Record<string, unknown>,
      headers: req.headers as Record<string, unknown>,
    });

    if (!claims) {
      res.status(401).json({ error: "Invalid or expired preview token" });
      return;
    }

    const inst = ctx.sandbox.getInstance(projectId);
    if (!inst?.port || (inst.status !== "running" && inst.status !== "pinned")) {
      res.status(503).json({ error: "Sandbox not running" });
      return;
    }

    inst.lastActiveAt = new Date();

    if (typeof req.query.token === "string") {
      res.setHeader("Set-Cookie", previewSessionCookie(claims));
    }

    proxyToSandbox(req, res, inst.port, previewPath(projectId));
  };

  router.use("/:id/sandbox/preview", (req, res) => {
    handlePreviewProxy(req, res);
  });

  return router;
}
