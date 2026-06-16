/** Pipeline stage identifiers (platform-owned graph). */
export type StageId =
  | "INGEST"
  | "REVIEW_SOURCE"
  | "CONTENT_PLAN"
  | "REVIEW_PLAN"
  | "SCAFFOLD"
  | "CHAPTER_ANCHOR"
  | "REVIEW_ANCHOR"
  | "CHAPTER_BATCH"
  | "REVIEW_CHAPTER"
  | "CHAPTER_REGISTRY"
  | "AUDIO_PREP"
  | "REVIEW_AUDIO"
  | "AUDIO_SYNTH"
  | "VALIDATE"
  | "DELIVER";

export type ReviewKind =
  | "source"
  | "plan"
  | "chapter_anchor"
  | "chapter"
  | "audio"
  | "delivery";

export type ProjectStatus =
  | "draft"
  | "ingesting"
  | "awaiting_source_review"
  | "content_plan"
  | "awaiting_plan_review"
  | "scaffolding"
  | "chapter_anchor"
  | "awaiting_anchor_review"
  | "chapter_batch"
  | "awaiting_chapter_review"
  | "chapter_registry"
  | "audio_review"
  | "audio_synth"
  | "validating"
  | "delivered"
  | "failed"
  | "archived"
  | "cancelled";

export type InputType = "document" | "script_only";

export interface ProjectLimits {
  maxChars: number;
  maxChapters: number;
  maxTotalSteps: number;
  maxStepsPerChapter: number;
}

export const DEFAULT_PROJECT_LIMITS: ProjectLimits = {
  maxChars: 15_000,
  maxChapters: 5,
  maxTotalSteps: 60,
  maxStepsPerChapter: 20,
};

export interface ProjectConfig {
  themeId: string;
  developmentMode: "per_chapter" | "sequential" | "parallel";
  parallelLimit?: number;
  skill: {
    installationId: string;
    packId: string;
    version: string;
  };
  agent: {
    runtime: "local" | "cloud";
    model: string;
    timeoutMs: number;
    maxAttempts: number;
  };
  sandbox: {
    autoSleepMinutes: number;
    pinDuringReview: boolean;
  };
  validation: {
    enableL2Llm: boolean;
    strictNarrationsGate: boolean;
  };
  notifications: {
    webhookUrl?: string;
    reviewTimeoutHours: number;
  };
  locale?: string;
}

export type ChapterProgressStatus =
  | "pending"
  | "generating"
  | "awaiting_review"
  | "approved"
  | "failed";

export interface ChapterProgress {
  chapterId: string;
  ordinal: number;
  slug: string;
  folderName: string;
  title: string;
  status: ChapterProgressStatus;
  stageRunId?: string;
  artifactVersionId?: string;
}

export interface OutlineChapter {
  ordinal: number;
  id: string;
  title: string;
  stepCount: number;
  folderName: string;
  componentName: string;
  cssPrefix: string;
  infoPoolLines: string[];
}

export interface ParsedOutline {
  chapters: OutlineChapter[];
  totalSteps: number;
  assetChecklist: string[];
}

export interface ChapterJobPayload {
  ordinal: number;
  id: string;
  slug: string;
  folderName: string;
  componentName: string;
  cssPrefix: string;
  title: string;
  mode: "anchor" | "single";
}

export type L1GateId =
  | "SCRIPT-STRUCT"
  | "OUTLINE-STRUCT"
  | "CHAPTER-FILES"
  | "CHAPTER-NO-REGISTRY"
  | "NARRATIONS-SYNC"
  | "TSC"
  | "REGISTRY-MATCH"
  | "VITE-BUILD"
  | "AUDIO-SEGMENTS";
