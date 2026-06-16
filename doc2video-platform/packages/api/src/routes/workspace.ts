import { Router, type Request } from "express";
import multer from "multer";
import { Doc2VideoError, parseOutline } from "@doc2video/shared";
import type { AppContext } from "../context.js";
import { dialogueService } from "../services/dialogue-service.js";
import {
  hasPresentationArtifacts,
  previewUrlIfRunning,
} from "../services/sandbox-preview.js";
import {
  buildExecutionTimeline,
  formatExecutionEvents,
} from "../services/execution-timeline.js";
import { buildWorkflowSteps, stageToPhase } from "../services/workspace-state.js";

const upload = multer({ storage: multer.memoryStorage() });

const EDITABLE_ARTIFACTS: Record<
  string,
  "ARTICLE" | "SCRIPT" | "OUTLINE" | "SOURCE_UPLOAD"
> = {
  "source/article.md": "ARTICLE",
  "content/article.md": "ARTICLE",
  "content/script.md": "SCRIPT",
  "content/outline.md": "OUTLINE",
  "content/requirements.md": "SOURCE_UPLOAD",
};

export function createWorkspaceRouter(ctx: AppContext): Router {
  const router = Router();
  const pid = (req: Request) => String(req.params.id);

  router.get("/:id/workspace", async (req, res, next) => {
    try {
      const project = await ctx.repos.projects.get(pid(req));
      if (!project) {
        throw new Doc2VideoError("PROJECT_NOT_FOUND", "Project not found");
      }

      dialogueService.ensureWelcome(project.id, project.title);

      const run =
        (await ctx.repos.pipelineRuns.getActiveForProject(project.id)) ??
        (await ctx.repos.pipelineRuns.getLatestForProject(project.id));

      const pendingReview =
        run?.status === "blocked"
          ? await ctx.repos.reviews.getPendingForRun(run.id)
          : null;

      dialogueService.syncPipelineState(
        project.id,
        run?.currentStage ?? null,
        run?.status ?? null,
        pendingReview?.kind,
      );

      const manifest = await ctx.artifacts.resolveHead(project.id);
      const artifactPaths = Object.keys(manifest.head);

      const [article, script, outline, requirements, sourceArticle] =
        await Promise.all([
          ctx.artifacts.readLogicalPath(project.id, "content/article.md"),
          ctx.artifacts.readLogicalPath(project.id, "content/script.md"),
          ctx.artifacts.readLogicalPath(project.id, "content/outline.md"),
          ctx.artifacts.readLogicalPath(project.id, "content/requirements.md"),
          ctx.artifacts.readLogicalPath(project.id, "source/article.md"),
        ]);

      let sandboxUrl: string | null = null;
      let sandboxStatus: "cold" | "running" = "cold";
      let chapterReview: Record<string, unknown> | null = null;
      let previewChapterOrdinal: number | undefined;

      const hasPresentation = hasPresentationArtifacts(artifactPaths);

      if (
        pendingReview &&
        (pendingReview.kind === "chapter_anchor" ||
          pendingReview.kind === "chapter")
      ) {
        const outlineRaw = outline;
        let chapters: ReturnType<typeof parseOutline>["chapters"] = [];
        try {
          chapters = outlineRaw ? parseOutline(outlineRaw).chapters : [];
        } catch {
          chapters = [];
        }
        const chapter =
          chapters.find((c) => c.id === pendingReview.chapterId) ??
          chapters[0];

        if (chapter) {
          const base = `presentation/src/chapters/${chapter.folderName}`;
          const [tsx, css, narrations] = await Promise.all([
            ctx.artifacts.readLogicalPath(
              project.id,
              `${base}/${chapter.componentName}.tsx`,
            ),
            ctx.artifacts.readLogicalPath(
              project.id,
              `${base}/${chapter.componentName}.css`,
            ),
            ctx.artifacts.readLogicalPath(
              project.id,
              `${base}/narrations.ts`,
            ),
          ]);

          const preview = previewUrlIfRunning(ctx, project.id, ctx.sandbox, {
            chapter: chapter.ordinal - 1,
            step: 0,
          });
          sandboxUrl = preview.url;
          sandboxStatus = preview.sandboxStatus;
          previewChapterOrdinal = chapter.ordinal;

          chapterReview = {
            reviewId: pendingReview.id,
            chapter: {
              id: chapter.id,
              ordinal: chapter.ordinal,
              title: chapter.title,
            },
            files: { tsx, css, narrations },
            sandboxUrl,
          };
        }
      } else if (hasPresentation) {
        const preview = previewUrlIfRunning(ctx, project.id, ctx.sandbox);
        sandboxUrl = preview.url;
        sandboxStatus = preview.sandboxStatus;
      }

      const deliveryPath = artifactPaths
        .filter((p) => p.startsWith("delivery/bundle-") && p.endsWith(".zip"))
        .sort()
        .pop();

      const stageRuns = run
        ? await ctx.repos.stageRuns.listByPipelineRun(run.id)
        : [];
      const events = await ctx.repos.events.listByProject(project.id, 20);

      let previewMode: "chapter" | "presentation" | "document" | "delivery" | "empty" =
        "empty";
      if (deliveryPath) previewMode = "delivery";
      else if (sandboxUrl && chapterReview) previewMode = "chapter";
      else if (sandboxUrl) previewMode = "presentation";
      else if (script || outline) previewMode = "document";

      res.json({
        project: {
          id: project.id,
          title: project.title,
          status: project.status,
          inputType: project.inputType,
          themeId: run?.config.themeId ?? project.config.themeId,
        },
        pipeline: run
          ? {
              id: run.id,
              currentStage: run.currentStage,
              status: run.status,
              chapterProgress: run.chapterProgress,
              phase: stageToPhase(run.currentStage),
            }
          : null,
        pendingReview: pendingReview
          ? {
              id: pendingReview.id,
              kind: pendingReview.kind,
              chapterId: pendingReview.chapterId,
            }
          : null,
        artifacts: {
          sourceArticle,
          article,
          script,
          outline,
          requirements,
        },
        chapterReview,
        delivery: deliveryPath
          ? { logicalPath: deliveryPath, downloadUrl: `/api/v1/projects/${project.id}/delivery/download` }
          : null,
        steps: buildWorkflowSteps(
          project.status,
          run ?? null,
          pendingReview
            ? {
                id: pendingReview.id,
                kind: pendingReview.kind,
                chapterId: pendingReview.chapterId,
              }
            : null,
          artifactPaths,
        ),
        dialogue: dialogueService.list(project.id),
        execution: {
          stages: buildExecutionTimeline(run ?? null, stageRuns),
          events: formatExecutionEvents(events),
        },
        preview: {
          mode: previewMode,
          sandboxUrl,
          sandboxStatus,
          canWakeSandbox: hasPresentation,
          chapterOrdinal: previewChapterOrdinal,
        },
      });
    } catch (e) {
      next(e);
    }
  });

  router.get("/:id/dialogue", async (req, res, next) => {
    try {
      const project = await ctx.repos.projects.get(pid(req));
      if (!project) {
        throw new Doc2VideoError("PROJECT_NOT_FOUND", "Project not found");
      }
      res.json({ messages: dialogueService.list(project.id) });
    } catch (e) {
      next(e);
    }
  });

  router.post("/:id/dialogue", async (req, res, next) => {
    try {
      const project = await ctx.repos.projects.get(pid(req));
      if (!project) {
        throw new Doc2VideoError("PROJECT_NOT_FOUND", "Project not found");
      }

      const { content } = req.body as { content?: string };
      if (!content?.trim()) {
        throw new Doc2VideoError("LIMIT_EXCEEDED", "content is required");
      }

      const run =
        (await ctx.repos.pipelineRuns.getActiveForProject(project.id)) ??
        (await ctx.repos.pipelineRuns.getLatestForProject(project.id));

      const pendingReview =
        run?.status === "blocked"
          ? await ctx.repos.reviews.getPendingForRun(run.id)
          : null;

      const userMsg = dialogueService.append(project.id, "user", content.trim(), {
        phase: run ? stageToPhase(run.currentStage) : 1,
      });

      const assistantMsg = dialogueService.replyToUser(project.id, content, {
        currentStage: run?.currentStage ?? null,
        hasPendingPlanReview: pendingReview?.kind === "plan",
        hasPendingChapterReview:
          pendingReview?.kind === "chapter_anchor" ||
          pendingReview?.kind === "chapter",
      });

      res.status(201).json({ user: userMsg, assistant: assistantMsg });
    } catch (e) {
      next(e);
    }
  });

  router.put("/:id/artifacts", async (req, res, next) => {
    try {
      const project = await ctx.repos.projects.get(pid(req));
      if (!project) {
        throw new Doc2VideoError("PROJECT_NOT_FOUND", "Project not found");
      }

      const { logicalPath, content } = req.body as {
        logicalPath?: string;
        content?: string;
      };

      if (!logicalPath || content === undefined) {
        throw new Doc2VideoError(
          "LIMIT_EXCEEDED",
          "logicalPath and content required",
        );
      }

      const type = EDITABLE_ARTIFACTS[logicalPath];
      if (!type) {
        throw new Doc2VideoError(
          "LIMIT_EXCEEDED",
          `Path not editable: ${logicalPath}`,
        );
      }

      const version = await ctx.artifacts.manualEdit({
        tenantId: project.tenantId,
        projectId: project.id,
        logicalPath,
        content,
        type,
      });

      dialogueService.append(
        project.id,
        "system",
        `已保存 ${logicalPath.split("/").pop()}（手动编辑）`,
      );

      res.json({
        artifactVersionId: version.id,
        logicalPath: version.logicalPath,
      });
    } catch (e) {
      next(e);
    }
  });

  router.post(
    "/:id/workspace/setup",
    upload.single("file"),
    async (req, res, next) => {
      try {
        const project = await ctx.repos.projects.get(pid(req));
        if (!project) {
          throw new Doc2VideoError("PROJECT_NOT_FOUND", "Project not found");
        }

        const requirements =
          typeof req.body?.requirements === "string"
            ? req.body.requirements
            : "";

        if (requirements.trim()) {
          await ctx.artifacts.manualEdit({
            tenantId: project.tenantId,
            projectId: project.id,
            logicalPath: "content/requirements.md",
            content: requirements.trim() + "\n",
            type: "SOURCE_UPLOAD",
          });
        }

        if (req.file) {
          const logicalPath =
            project.inputType === "script_only"
              ? "content/script.md"
              : "source/article.md";

          await ctx.artifacts.commit({
            tenantId: project.tenantId,
            projectId: project.id,
            artifacts: [
              {
                type:
                  project.inputType === "script_only" ? "SCRIPT" : "ARTICLE",
                logicalPath,
                content: req.file.buffer,
                source: "system",
                metadata: { originalName: req.file.originalname },
              },
            ],
          });

          dialogueService.append(
            project.id,
            "user",
            `[已上传] ${req.file.originalname}`,
            { phase: 1, stepId: "source" },
          );
        }

        if (requirements.trim()) {
          dialogueService.append(
            project.id,
            "user",
            requirements.trim(),
            { phase: 1, stepId: "requirements" },
          );
        }

        dialogueService.append(
          project.id,
          "assistant",
          "材料已就绪。点击「开始生成归一化文档」启动流水线，或继续在对话中补充要求。",
          { phase: 1 },
        );

        res.json({ ok: true });
      } catch (e) {
        next(e);
      }
    },
  );

  router.post("/:id/workspace/confirm-plan", async (req, res, next) => {
    try {
      const project = await ctx.repos.projects.get(pid(req));
      if (!project) {
        throw new Doc2VideoError("PROJECT_NOT_FOUND", "Project not found");
      }

      const run = await ctx.repos.pipelineRuns.getActiveForProject(project.id);
      const review = run
        ? await ctx.repos.reviews.getPendingForRun(run.id)
        : undefined;

      if (!review || review.kind !== "plan") {
        throw new Doc2VideoError(
          "PIPELINE_BLOCKED",
          "No pending plan review",
        );
      }

      const { themeId, developmentMode } = req.body as {
        themeId?: string;
        developmentMode?: "per_chapter" | "sequential" | "parallel";
      };

      await ctx.orchestrator.onReviewDecision(review.id, "approve", {
        planSelections: {
          themeId: themeId ?? run?.config.themeId,
          developmentMode: developmentMode ?? run?.config.developmentMode,
        },
      });

      dialogueService.append(
        project.id,
        "user",
        "确认 Plan，进入 Phase 2 网页开发。",
        { phase: 1, stepId: "plan_checkpoint" },
      );
      dialogueService.append(
        project.id,
        "assistant",
        "Plan 已通过。接下来将搭建脚手架并开发 Anchor 章 —— 请严格遵循 Skill 硬验收节点。",
        { phase: 2 },
      );

      res.json({ ok: true });
    } catch (e) {
      next(e);
    }
  });

  router.post("/:id/workspace/refine-plan", async (req, res, next) => {
    try {
      const project = await ctx.repos.projects.get(pid(req));
      if (!project) {
        throw new Doc2VideoError("PROJECT_NOT_FOUND", "Project not found");
      }

      const run = await ctx.repos.pipelineRuns.getActiveForProject(project.id);
      const review = run
        ? await ctx.repos.reviews.getPendingForRun(run.id)
        : undefined;

      if (!review || review.kind !== "plan") {
        throw new Doc2VideoError(
          "PIPELINE_BLOCKED",
          "No pending plan review",
        );
      }

      const { comment } = req.body as { comment?: string };

      if (comment?.trim()) {
        dialogueService.append(project.id, "user", comment.trim(), {
          phase: 1,
          stepId: "plan_checkpoint",
        });
      }

      await ctx.orchestrator.onReviewDecision(review.id, "reject", {
        comment: comment ?? "用户请求继续优化 Plan",
      });

      dialogueService.append(
        project.id,
        "assistant",
        "已触发 CONTENT_PLAN 重跑。生成完成后请再次审阅口播稿与 Outline。",
        { phase: 1 },
      );

      res.json({ ok: true });
    } catch (e) {
      next(e);
    }
  });

  router.post("/:id/workspace/chapter-decision", async (req, res, next) => {
    try {
      const project = await ctx.repos.projects.get(pid(req));
      if (!project) {
        throw new Doc2VideoError("PROJECT_NOT_FOUND", "Project not found");
      }

      const { reviewId, decision, comment } = req.body as {
        reviewId?: string;
        decision?: "approve" | "reject";
        comment?: string;
      };

      if (!reviewId || (decision !== "approve" && decision !== "reject")) {
        throw new Doc2VideoError(
          "LIMIT_EXCEEDED",
          "reviewId and decision required",
        );
      }

      await ctx.orchestrator.onReviewDecision(reviewId, decision, { comment });

      dialogueService.append(
        project.id,
        "user",
        decision === "approve" ? "批准当前章节" : `退回章节：${comment ?? ""}`,
        { phase: 2 },
      );

      res.json({ ok: true });
    } catch (e) {
      next(e);
    }
  });

  return router;
}
