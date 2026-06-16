import type { NextFunction, Request, Response } from "express";
import { Doc2VideoError } from "@doc2video/shared";

const STATUS_MAP: Partial<Record<string, number>> = {
  PROJECT_NOT_FOUND: 404,
  SKILL_PACK_NOT_FOUND: 404,
  PIPELINE_BUSY: 409,
  PIPELINE_BLOCKED: 409,
  QUOTA_EXCEEDED: 429,
  LIMIT_EXCEEDED: 400,
  SKILL_PACK_INVALID: 400,
  STAGE_FAILED: 500,
};

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof Doc2VideoError) {
    res.status(STATUS_MAP[err.code] ?? 400).json({
      error: { code: err.code, message: err.message, details: err.details },
    });
    return;
  }
  console.error(err);
  res.status(500).json({
    error: { code: "STAGE_FAILED", message: "Internal server error" },
  });
}
