export type ErrorCode =
  | "PROJECT_NOT_FOUND"
  | "LIMIT_EXCEEDED"
  | "QUOTA_EXCEEDED"
  | "PIPELINE_BLOCKED"
  | "PIPELINE_BUSY"
  | "STAGE_FAILED"
  | "VAL_NARRATIONS"
  | "VAL_REGISTRY"
  | "VAL_SCRIPT_STRUCT"
  | "VAL_OUTLINE_STRUCT"
  | "SANDBOX_UNAVAILABLE"
  | "AGENT_TIMEOUT"
  | "SKILL_PACK_INVALID"
  | "SKILL_PACK_NOT_FOUND"
  | "SKILL_STAGE_NOT_DEFINED"
  | "UNSUPPORTED_HANDLER";

export class Doc2VideoError extends Error {
  constructor(
    public readonly code: ErrorCode,
    message: string,
    public readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "Doc2VideoError";
  }
}
