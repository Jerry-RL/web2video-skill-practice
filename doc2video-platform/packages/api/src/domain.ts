import type {
  ChapterProgress,
  InputType,
  ProjectConfig,
  ProjectLimits,
  ProjectStatus,
  ReviewKind,
  StageId,
} from "@doc2video/shared";

export type PipelineRunStatus =
  | "running"
  | "blocked"
  | "completed"
  | "failed"
  | "cancelled";

export type StageRunStatus =
  | "queued"
  | "running"
  | "succeeded"
  | "failed"
  | "cancelled";

export type ArtifactType =
  | "SOURCE_UPLOAD"
  | "ARTICLE"
  | "EXTRACTION_NOTES"
  | "SCRIPT"
  | "OUTLINE"
  | "THEME_MANIFEST"
  | "PRESENTATION_TREE"
  | "CHAPTER_BUNDLE"
  | "CHAPTERS_REGISTRY"
  | "AUDIO_SEGMENTS"
  | "AUDIO_FILE"
  | "BUILD_REPORT"
  | "VALIDATION_REPORT"
  | "DELIVERY_BUNDLE";

export type ArtifactSource = "stage" | "manual_edit" | "system";

export interface Tenant {
  id: string;
  name: string;
  quota: Record<string, unknown>;
  createdAt: Date;
}

export interface User {
  id: string;
  tenantId: string;
  email: string;
  role: string;
  createdAt: Date;
}

export interface Project {
  id: string;
  tenantId: string;
  title: string;
  locale: string;
  inputType: InputType;
  status: ProjectStatus;
  limits: ProjectLimits;
  config: ProjectConfig;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface PipelineRun {
  id: string;
  projectId: string;
  version: number;
  currentStage: StageId;
  status: PipelineRunStatus;
  config: ProjectConfig;
  chapterProgress: ChapterProgress[];
  chapterCursor?: number;
  traceId: string;
  startedAt: Date;
  finishedAt?: Date;
}

export interface StageRun {
  id: string;
  pipelineRunId: string;
  stageId: StageId;
  status: StageRunStatus;
  attempt: number;
  workerId?: string;
  error?: Record<string, unknown>;
  startedAt?: Date;
  finishedAt?: Date;
}

export interface ArtifactVersion {
  id: string;
  projectId: string;
  stageRunId?: string;
  type: ArtifactType;
  logicalPath: string;
  storageKey: string;
  contentHash: string;
  parentVersionId?: string;
  source: ArtifactSource;
  metadata: Record<string, unknown>;
  createdAt: Date;
}

export interface Review {
  id: string;
  pipelineRunId: string;
  stageRunId: string;
  kind: ReviewKind;
  chapterId?: string;
  status: "pending" | "approved" | "rejected" | "expired";
  checklist: unknown[];
  dueAt?: Date;
  createdAt: Date;
}

export interface PlatformEvent {
  id: number;
  projectId: string;
  pipelineRunId?: string;
  traceId?: string;
  type: string;
  payload: Record<string, unknown>;
  createdAt: Date;
}

export interface WorkspaceManifest {
  projectId: string;
  head: Record<string, ArtifactVersion>;
}

export interface CommitArtifactInput {
  type: ArtifactType;
  logicalPath: string;
  content: Buffer | string;
  source?: ArtifactSource;
  metadata?: Record<string, unknown>;
}

export interface CommitParams {
  tenantId: string;
  projectId: string;
  stageRunId?: string;
  artifacts: CommitArtifactInput[];
}

export interface ManualEditParams {
  tenantId: string;
  projectId: string;
  logicalPath: string;
  content: string;
  type: ArtifactType;
}

export interface StageJobPayload {
  stageRunId: string;
  pipelineRunId: string;
  projectId: string;
  tenantId: string;
  stageId: StageId;
  jobName: string;
  traceId: string;
}

export interface StageResult {
  nextStage?: StageId;
  artifacts?: CommitArtifactInput[];
  requiresSourceReview?: boolean;
  chapterOrdinal?: number;
  chapterStatus?: ChapterProgress["status"];
  initChapterProgress?: ChapterProgress[];
}
