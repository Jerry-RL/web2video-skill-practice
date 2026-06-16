import { Router, type Request } from "express";
import multer from "multer";
import { Doc2VideoError } from "@doc2video/shared";
import type { AppContext } from "../context.js";
import { defaultProjectConfig, resolveLimits } from "../context.js";
import type { InputType } from "../context.js";

const upload = multer({ storage: multer.memoryStorage() });

export function createProjectsRouter(ctx: AppContext): Router {
  const router = Router();
  const pid = (req: Request) => String(req.params.id);

  router.get("/", async (_req, res, next) => {
    try {
      const projects = await ctx.repos.projects.listByTenant(ctx.tenantId);
      res.json({ projects });
    } catch (e) {
      next(e);
    }
  });

  router.post("/", async (req, res, next) => {
    try {
      const {
        title,
        locale = "zh-CN",
        inputType = "document",
        limits: limitsPartial,
      } = req.body as {
        title?: string;
        locale?: string;
        inputType?: InputType;
        limits?: Partial<typeof import("@doc2video/shared").DEFAULT_PROJECT_LIMITS>;
      };

      if (!title?.trim()) {
        throw new Doc2VideoError("LIMIT_EXCEEDED", "title is required");
      }

      const limits = resolveLimits(ctx.skillRegistry, limitsPartial);
      const config = defaultProjectConfig(ctx.skillRegistry);

      const project = await ctx.repos.projects.create({
        tenantId: ctx.tenantId,
        createdBy: ctx.userId,
        title: title.trim(),
        locale,
        inputType,
        limits,
        config,
      });

      res.status(201).json({
        id: project.id,
        status: project.status,
        limits: project.limits,
      });
    } catch (e) {
      next(e);
    }
  });

  router.get("/:id", async (req, res, next) => {
    try {
      const project = await ctx.repos.projects.get(pid(req));
      if (!project) {
        throw new Doc2VideoError("PROJECT_NOT_FOUND", "Project not found");
      }
      res.json({ project });
    } catch (e) {
      next(e);
    }
  });

  router.post(
    "/:id/upload",
    upload.single("file"),
    async (req, res, next) => {
      try {
        const project = await ctx.repos.projects.get(pid(req));
        if (!project) {
          throw new Doc2VideoError("PROJECT_NOT_FOUND", "Project not found");
        }
        if (!req.file) {
          throw new Doc2VideoError("LIMIT_EXCEEDED", "file field required");
        }

        const logicalPath =
          project.inputType === "script_only"
            ? "content/script.md"
            : "source/article.md";

        const [version] = await ctx.artifacts.commit({
          tenantId: project.tenantId,
          projectId: project.id,
          artifacts: [
            {
              type: project.inputType === "script_only" ? "SCRIPT" : "ARTICLE",
              logicalPath,
              content: req.file.buffer,
              source: "system",
              metadata: {
                originalName: req.file.originalname,
                mimeType: req.file.mimetype,
              },
            },
          ],
        });

        res.status(201).json({
          artifactVersionId: version.id,
          logicalPath: version.logicalPath,
        });
      } catch (e) {
        next(e);
      }
    },
  );

  router.post("/:id/start", async (req, res, next) => {
    try {
      const project = await ctx.repos.projects.get(pid(req));
      if (!project) {
        throw new Doc2VideoError("PROJECT_NOT_FOUND", "Project not found");
      }

      const manifest = await ctx.artifacts.resolveHead(project.id);
      const hasSource =
        project.inputType === "script_only"
          ? Boolean(manifest.head["content/script.md"])
          : Boolean(manifest.head["source/article.md"]);

      if (!hasSource) {
        throw new Doc2VideoError(
          "PIPELINE_BLOCKED",
          "Upload source document or script before starting pipeline",
        );
      }

      const firstStage =
        project.inputType === "script_only" ? "CONTENT_PLAN" : "INGEST";
      const run = await ctx.orchestrator.startPipeline(project.id, firstStage);

      res.status(202).json({
        pipelineRunId: run.id,
        currentStage: run.currentStage,
        status: run.status,
        workerAuto: true,
      });
    } catch (e) {
      next(e);
    }
  });

  router.get("/:id/pipeline", async (req, res, next) => {
    try {
      const project = await ctx.repos.projects.get(pid(req));
      if (!project) {
        throw new Doc2VideoError("PROJECT_NOT_FOUND", "Project not found");
      }

      const run =
        (await ctx.repos.pipelineRuns.getActiveForProject(project.id)) ??
        (await ctx.repos.pipelineRuns.getLatestForProject(project.id));
      if (!run) {
        res.json({ run: null, stages: [], pendingReview: null });
        return;
      }

      const stages = await ctx.repos.stageRuns.listByPipelineRun(run.id);
      const pendingReview =
        run.status === "blocked"
          ? await ctx.repos.reviews.getPendingForRun(run.id)
          : null;

      res.json({
        run: {
          id: run.id,
          currentStage: run.currentStage,
          status: run.status,
          chapterProgress: run.chapterProgress,
        },
        stages: stages.map((s) => ({
          stageId: s.stageId,
          status: s.status,
          finishedAt: s.finishedAt,
        })),
        pendingReview: pendingReview
          ? {
              id: pendingReview.id,
              kind: pendingReview.kind,
              chapterId: pendingReview.chapterId,
            }
          : null,
      });
    } catch (e) {
      next(e);
    }
  });

  router.get("/:id/delivery", async (req, res, next) => {
    try {
      const project = await ctx.repos.projects.get(pid(req));
      if (!project) {
        throw new Doc2VideoError("PROJECT_NOT_FOUND", "Project not found");
      }

      const manifest = await ctx.artifacts.resolveHead(project.id);
      const zipPath = Object.keys(manifest.head)
        .filter((p) => p.startsWith("delivery/bundle-") && p.endsWith(".zip"))
        .sort()
        .pop();

      if (!zipPath) {
        throw new Doc2VideoError(
          "PIPELINE_BLOCKED",
          "No delivery bundle — pipeline must reach DELIVER",
        );
      }

      const version = manifest.head[zipPath]!;
      const buf = await ctx.artifacts.readContent(version);

      res.json({
        logicalPath: zipPath,
        bytes: buf.length,
        artifactVersionId: version.id,
        createdAt: version.createdAt,
      });
    } catch (e) {
      next(e);
    }
  });

  router.get("/:id/delivery/download", async (req, res, next) => {
    try {
      const project = await ctx.repos.projects.get(pid(req));
      if (!project) {
        throw new Doc2VideoError("PROJECT_NOT_FOUND", "Project not found");
      }

      const manifest = await ctx.artifacts.resolveHead(project.id);
      const zipPath = Object.keys(manifest.head)
        .filter((p) => p.startsWith("delivery/bundle-") && p.endsWith(".zip"))
        .sort()
        .pop();

      if (!zipPath) {
        throw new Doc2VideoError(
          "PIPELINE_BLOCKED",
          "No delivery bundle available",
        );
      }

      const version = manifest.head[zipPath]!;
      const buf = await ctx.artifacts.readContent(version);
      const filename = zipPath.split("/").pop() ?? "bundle.zip";

      res.setHeader("Content-Type", "application/zip");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${filename}"`,
      );
      res.send(buf);
    } catch (e) {
      next(e);
    }
  });

  return router;
}
