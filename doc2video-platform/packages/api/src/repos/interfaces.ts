import type {
  ArtifactVersion,
  PipelineRun,
  PlatformEvent,
  Project,
  Review,
  StageRun,
  Tenant,
  User,
} from "../domain.js";

export interface CreateProjectInput {
  tenantId: string;
  createdBy: string;
  title: string;
  locale: string;
  inputType: Project["inputType"];
  limits: Project["limits"];
  config: Project["config"];
}

export interface CreatePipelineRunInput {
  projectId: string;
  version: number;
  currentStage: PipelineRun["currentStage"];
  status: PipelineRun["status"];
  config: PipelineRun["config"];
  chapterProgress: PipelineRun["chapterProgress"];
  traceId: string;
}

export interface CreateStageRunInput {
  pipelineRunId: string;
  stageId: StageRun["stageId"];
  status?: StageRun["status"];
  attempt?: number;
}

export interface CreateReviewInput {
  pipelineRunId: string;
  stageRunId: string;
  kind: Review["kind"];
  chapterId?: string;
  checklist?: unknown[];
  dueAt?: Date;
}

export interface Repositories {
  tenants: {
    get(id: string): Promise<Tenant | undefined>;
  };
  users: {
    get(id: string): Promise<User | undefined>;
  };
  projects: {
    create(input: CreateProjectInput): Promise<Project>;
    get(id: string): Promise<Project | undefined>;
    update(id: string, patch: Partial<Project>): Promise<Project>;
    listByTenant(tenantId: string): Promise<Project[]>;
  };
  pipelineRuns: {
    create(input: CreatePipelineRunInput): Promise<PipelineRun>;
    get(id: string): Promise<PipelineRun | undefined>;
    getActiveForProject(projectId: string): Promise<PipelineRun | undefined>;
    getLatestForProject(projectId: string): Promise<PipelineRun | undefined>;
    update(id: string, patch: Partial<PipelineRun>): Promise<PipelineRun>;
  };
  stageRuns: {
    create(input: CreateStageRunInput): Promise<StageRun>;
    get(id: string): Promise<StageRun | undefined>;
    listByPipelineRun(pipelineRunId: string): Promise<StageRun[]>;
    update(id: string, patch: Partial<StageRun>): Promise<StageRun>;
    findRunningForStage(
      pipelineRunId: string,
      stageId: string,
    ): Promise<StageRun | undefined>;
  };
  reviews: {
    create(input: CreateReviewInput): Promise<Review>;
    get(id: string): Promise<Review | undefined>;
    getPendingForRun(pipelineRunId: string): Promise<Review | undefined>;
    update(id: string, patch: Partial<Review>): Promise<Review>;
  };
  artifacts: {
    insert(version: ArtifactVersion): Promise<ArtifactVersion>;
    listByProject(projectId: string): Promise<ArtifactVersion[]>;
    get(id: string): Promise<ArtifactVersion | undefined>;
  };
  events: {
    append(event: Omit<PlatformEvent, "id" | "createdAt">): Promise<PlatformEvent>;
    listByProject(projectId: string, limit?: number): Promise<PlatformEvent[]>;
  };
}
