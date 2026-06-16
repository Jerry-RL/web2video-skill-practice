export type StepStatus = "pending" | "active" | "done" | "skipped";

export interface WorkflowStep {
  id: string;
  phase: 1 | 2;
  label: string;
  description: string;
  status: StepStatus;
  artifactKey?: string;
  reviewId?: string;
  chapterOrdinal?: number;
}

export interface DialogueMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  phase?: 1 | 2;
  stepId?: string;
  createdAt: string;
}

export interface ExecutionStage {
  stageId: string;
  label: string;
  status: "pending" | "running" | "succeeded" | "failed" | "blocked";
  finishedAt?: string;
}

export interface ExecutionEvent {
  id: number;
  type: string;
  message: string;
  createdAt: string;
}

export interface WorkspaceState {
  project: {
    id: string;
    title: string;
    status: string;
    inputType: string;
    themeId: string;
  };
  pipeline: {
    id: string;
    currentStage: string;
    status: string;
    chapterProgress: Array<{
      chapterId: string;
      ordinal: number;
      title: string;
      status: string;
    }>;
    phase: 1 | 2;
  } | null;
  pendingReview: {
    id: string;
    kind: string;
    chapterId?: string;
  } | null;
  artifacts: {
    sourceArticle: string | null;
    article: string | null;
    script: string | null;
    outline: string | null;
    requirements: string | null;
  };
  chapterReview: {
    reviewId: string;
    chapter: { id: string; ordinal: number; title: string };
    files: { tsx?: string | null; css?: string | null; narrations?: string | null };
    sandboxUrl?: string | null;
  } | null;
  delivery: { logicalPath: string; downloadUrl: string } | null;
  steps: WorkflowStep[];
  dialogue: DialogueMessage[];
  execution: {
    stages: ExecutionStage[];
    events: ExecutionEvent[];
  };
  preview: {
    mode: "chapter" | "presentation" | "document" | "delivery" | "empty";
    sandboxUrl: string | null;
    sandboxStatus: "cold" | "running";
    canWakeSandbox: boolean;
    chapterOrdinal?: number;
  };
}

export type ArtifactViewId =
  | "source"
  | "requirements"
  | "article"
  | "script"
  | "outline"
  | "plan_checkpoint"
  | "scaffold"
  | "anchor"
  | "chapters"
  | "delivery";

export const STEP_TO_VIEW: Record<string, ArtifactViewId> = {
  source: "source",
  requirements: "requirements",
  article: "article",
  script: "script",
  outline: "outline",
  plan_checkpoint: "plan_checkpoint",
  scaffold: "scaffold",
  anchor: "anchor",
  chapters: "chapters",
  delivery: "delivery",
};
