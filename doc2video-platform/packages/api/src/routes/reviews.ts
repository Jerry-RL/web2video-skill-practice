import { Router, type Request } from "express";
import { Doc2VideoError, parseOutline } from "@doc2video/shared";
import type { AppContext } from "../context.js";
import { previewUrlIfRunning } from "../services/sandbox-preview.js";

async function chapterReviewBundle(
  ctx: AppContext,
  projectId: string,
  chapterId: string | undefined,
) {
  const outlineRaw = await ctx.artifacts.readLogicalPath(
    projectId,
    "content/outline.md",
  );
  const chapters = outlineRaw ? parseOutline(outlineRaw).chapters : [];
  const chapter =
    chapters.find((c) => c.id === chapterId) ?? chapters[0];
  if (!chapter) {
    return { chapter: null, files: {} };
  }

  const base = `presentation/src/chapters/${chapter.folderName}`;
  const [tsx, css, narrations] = await Promise.all([
    ctx.artifacts.readLogicalPath(
      projectId,
      `${base}/${chapter.componentName}.tsx`,
    ),
    ctx.artifacts.readLogicalPath(
      projectId,
      `${base}/${chapter.componentName}.css`,
    ),
    ctx.artifacts.readLogicalPath(projectId, `${base}/narrations.ts`),
  ]);

  let sandboxUrl: string | null = null;
  const preview = previewUrlIfRunning(ctx, projectId, ctx.sandbox, {
    chapter: chapter ? chapter.ordinal - 1 : undefined,
    step: 0,
  });
  sandboxUrl = preview.url;

  return {
    chapter: {
      id: chapter.id,
      ordinal: chapter.ordinal,
      title: chapter.title,
      folderName: chapter.folderName,
      componentName: chapter.componentName,
    },
    files: { tsx, css, narrations },
    sandboxUrl,
  };
}

export function createReviewsRouter(ctx: AppContext): Router {
  const router = Router();
  const rid = (req: Request) => String(req.params.id);

  router.get("/:id", async (req, res, next) => {
    try {
      const review = await ctx.repos.reviews.get(rid(req));
      if (!review) {
        throw new Doc2VideoError("PROJECT_NOT_FOUND", "Review not found");
      }

      const run = await ctx.repos.pipelineRuns.get(review.pipelineRunId);
      const projectId = run?.projectId;
      let bundle: Record<string, unknown> = { review };

      if (review.kind === "plan" && projectId) {
        const [script, outline] = await Promise.all([
          ctx.artifacts.readLogicalPath(projectId, "content/script.md"),
          ctx.artifacts.readLogicalPath(projectId, "content/outline.md"),
        ]);
        bundle = {
          review,
          script,
          outline,
          themeId: run?.config.themeId,
        };
      }

      if (
        (review.kind === "chapter_anchor" || review.kind === "chapter") &&
        projectId
      ) {
        const chapterBundle = await chapterReviewBundle(
          ctx,
          projectId,
          review.chapterId,
        );
        bundle = {
          review,
          ...chapterBundle,
          chapterProgress: run?.chapterProgress ?? [],
        };
      }

      res.json(bundle);
    } catch (e) {
      next(e);
    }
  });

  router.post("/:id/decision", async (req, res, next) => {
    try {
      const review = await ctx.repos.reviews.get(rid(req));
      if (!review) {
        throw new Doc2VideoError("PROJECT_NOT_FOUND", "Review not found");
      }

      const { decision, payload, comment } = req.body as {
        decision?: "approve" | "reject";
        payload?: Record<string, unknown>;
        comment?: string;
      };

      if (decision !== "approve" && decision !== "reject") {
        throw new Doc2VideoError("LIMIT_EXCEEDED", "decision must be approve or reject");
      }

      await ctx.orchestrator.onReviewDecision(review.id, decision, {
        planSelections: payload?.planSelections as {
          themeId?: string;
          developmentMode?: "per_chapter" | "sequential" | "parallel";
        },
        comment,
      });

      const run = await ctx.repos.pipelineRuns.get(review.pipelineRunId);
      res.json({
        reviewId: review.id,
        decision,
        currentStage: run?.currentStage,
        status: run?.status,
      });
    } catch (e) {
      next(e);
    }
  });

  return router;
}
