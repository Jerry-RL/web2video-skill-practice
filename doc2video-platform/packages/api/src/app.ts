import express from "express";
import type { AppContext } from "./context.js";
import { errorHandler } from "./middleware/error-handler.js";
import { createProjectsRouter } from "./routes/projects.js";
import { createReviewsRouter } from "./routes/reviews.js";
import { createSandboxRouter } from "./routes/sandbox.js";
import { createWorkspaceRouter } from "./routes/workspace.js";

export function createApp(ctx: AppContext) {
  const app = express();
  app.use((req, res, next) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader(
      "Access-Control-Allow-Headers",
      "Content-Type, Authorization",
    );
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
    if (req.method === "OPTIONS") {
      res.sendStatus(204);
      return;
    }
    next();
  });
  app.use(express.json({ limit: "2mb" }));

  app.get("/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.use("/api/v1/projects", createProjectsRouter(ctx));
  app.use("/api/v1/projects", createSandboxRouter(ctx));
  app.use("/api/v1/projects", createWorkspaceRouter(ctx));
  app.use("/api/v1/reviews", createReviewsRouter(ctx));
  app.use(errorHandler);

  return app;
}
