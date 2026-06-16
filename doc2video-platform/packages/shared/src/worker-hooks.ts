import type {
  ChapterProgress,
  InputType,
  ProjectConfig,
  ProjectLimits,
  StageId,
} from "./types.js";

export interface WorkerArtifactInput {
  type: string;
  logicalPath: string;
  content: string | Buffer;
  source?: "stage" | "manual_edit" | "system";
  metadata?: Record<string, unknown>;
}

export interface WorkerStageResult {
  nextStage?: StageId;
  artifacts?: WorkerArtifactInput[];
  requiresSourceReview?: boolean;
  chapterOrdinal?: number;
  chapterStatus?: "awaiting_review" | "approved" | "pending" | "generating";
  initChapterProgress?: ChapterProgress[];
}

export interface WorkerProjectView {
  id: string;
  tenantId: string;
  inputType: InputType;
  limits: ProjectLimits;
  config: ProjectConfig;
  locale?: string;
}

export interface WorkerHooks {
  getProject(projectId: string): Promise<WorkerProjectView | undefined>;
  getPipelineRun(
    pipelineRunId: string,
  ): Promise<{
    chapterProgress: ChapterProgress[];
    chapterCursor?: number;
  } | undefined>;
  readArtifact(projectId: string, logicalPath: string): Promise<string | null>;
  materialize(projectId: string, targetDir: string): Promise<string>;
  markStageRunning(stageRunId: string): Promise<void>;
  completeStage(stageRunId: string, result: WorkerStageResult): Promise<void>;
  failStage(
    stageRunId: string,
    error: { code: string; message: string; details?: Record<string, unknown> },
  ): Promise<void>;
  emitEvent(
    projectId: string,
    type: string,
    payload: Record<string, unknown>,
  ): Promise<void>;
}

export interface StageJobPayload {
  stageRunId: string;
  pipelineRunId: string;
  projectId: string;
  tenantId: string;
  stageId: StageId;
  jobName: string;
  traceId: string;
  chapter?: {
    ordinal: number;
    id: string;
    slug: string;
    folderName: string;
    componentName: string;
    cssPrefix: string;
    title: string;
  };
}
