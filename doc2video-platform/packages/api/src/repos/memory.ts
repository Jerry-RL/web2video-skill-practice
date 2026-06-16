import { randomUUID } from "node:crypto";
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
import type {
  CreatePipelineRunInput,
  CreateProjectInput,
  CreateReviewInput,
  CreateStageRunInput,
  Repositories,
} from "./interfaces.js";

export const SEED_TENANT_ID = "00000000-0000-4000-8000-000000000001";
export const SEED_USER_ID = "00000000-0000-4000-8000-000000000002";

function now(): Date {
  return new Date();
}

export function createMemoryRepositories(): Repositories {
  const tenants = new Map<string, Tenant>();
  const users = new Map<string, User>();
  const projects = new Map<string, Project>();
  const pipelineRuns = new Map<string, PipelineRun>();
  const stageRuns = new Map<string, StageRun>();
  const reviews = new Map<string, Review>();
  const artifacts = new Map<string, ArtifactVersion>();
  const events: PlatformEvent[] = [];
  let eventSeq = 1;

  const seedTenant: Tenant = {
    id: SEED_TENANT_ID,
    name: "default",
    quota: {},
    createdAt: now(),
  };
  const seedUser: User = {
    id: SEED_USER_ID,
    tenantId: SEED_TENANT_ID,
    email: "admin@local",
    role: "owner",
    createdAt: now(),
  };
  tenants.set(seedTenant.id, seedTenant);
  users.set(seedUser.id, seedUser);

  return {
    tenants: {
      async get(id) {
        return tenants.get(id);
      },
    },
    users: {
      async get(id) {
        return users.get(id);
      },
    },
    projects: {
      async create(input: CreateProjectInput) {
        const id = randomUUID();
        const project: Project = {
          id,
          tenantId: input.tenantId,
          title: input.title,
          locale: input.locale,
          inputType: input.inputType,
          status: "draft",
          limits: input.limits,
          config: input.config,
          createdBy: input.createdBy,
          createdAt: now(),
          updatedAt: now(),
        };
        projects.set(id, project);
        return project;
      },
      async get(id) {
        return projects.get(id);
      },
      async update(id, patch) {
        const existing = projects.get(id);
        if (!existing) throw new Error(`Project ${id} not found`);
        const updated = { ...existing, ...patch, updatedAt: now() };
        projects.set(id, updated);
        return updated;
      },
      async listByTenant(tenantId) {
        return [...projects.values()].filter((p) => p.tenantId === tenantId);
      },
    },
    pipelineRuns: {
      async create(input: CreatePipelineRunInput) {
        const id = randomUUID();
        const run: PipelineRun = {
          id,
          projectId: input.projectId,
          version: input.version,
          currentStage: input.currentStage,
          status: input.status,
          config: input.config,
          chapterProgress: input.chapterProgress,
          traceId: input.traceId,
          startedAt: now(),
        };
        pipelineRuns.set(id, run);
        return run;
      },
      async get(id) {
        return pipelineRuns.get(id);
      },
      async getActiveForProject(projectId) {
        const runs = [...pipelineRuns.values()]
          .filter(
            (r) =>
              r.projectId === projectId &&
              r.status !== "completed" &&
              r.status !== "cancelled",
          )
          .sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime());
        return runs[0];
      },
      async getLatestForProject(projectId) {
        const runs = [...pipelineRuns.values()]
          .filter((r) => r.projectId === projectId)
          .sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime());
        return runs[0];
      },
      async update(id, patch) {
        const existing = pipelineRuns.get(id);
        if (!existing) throw new Error(`PipelineRun ${id} not found`);
        const updated = { ...existing, ...patch };
        pipelineRuns.set(id, updated);
        return updated;
      },
    },
    stageRuns: {
      async create(input: CreateStageRunInput) {
        const id = randomUUID();
        const stageRun: StageRun = {
          id,
          pipelineRunId: input.pipelineRunId,
          stageId: input.stageId,
          status: input.status ?? "queued",
          attempt: input.attempt ?? 1,
          startedAt: now(),
        };
        stageRuns.set(id, stageRun);
        return stageRun;
      },
      async get(id) {
        return stageRuns.get(id);
      },
      async listByPipelineRun(pipelineRunId) {
        return [...stageRuns.values()].filter(
          (s) => s.pipelineRunId === pipelineRunId,
        );
      },
      async update(id, patch) {
        const existing = stageRuns.get(id);
        if (!existing) throw new Error(`StageRun ${id} not found`);
        const updated = { ...existing, ...patch };
        stageRuns.set(id, updated);
        return updated;
      },
      async findRunningForStage(pipelineRunId, stageId) {
        return [...stageRuns.values()].find(
          (s) =>
            s.pipelineRunId === pipelineRunId &&
            s.stageId === stageId &&
            (s.status === "queued" || s.status === "running"),
        );
      },
    },
    reviews: {
      async create(input: CreateReviewInput) {
        const id = randomUUID();
        const review: Review = {
          id,
          pipelineRunId: input.pipelineRunId,
          stageRunId: input.stageRunId,
          kind: input.kind,
          chapterId: input.chapterId,
          status: "pending",
          checklist: input.checklist ?? [],
          dueAt: input.dueAt,
          createdAt: now(),
        };
        reviews.set(id, review);
        return review;
      },
      async get(id) {
        return reviews.get(id);
      },
      async getPendingForRun(pipelineRunId) {
        return [...reviews.values()].find(
          (r) => r.pipelineRunId === pipelineRunId && r.status === "pending",
        );
      },
      async update(id, patch) {
        const existing = reviews.get(id);
        if (!existing) throw new Error(`Review ${id} not found`);
        const updated = { ...existing, ...patch };
        reviews.set(id, updated);
        return updated;
      },
    },
    artifacts: {
      async insert(version) {
        artifacts.set(version.id, version);
        return version;
      },
      async listByProject(projectId) {
        return [...artifacts.values()].filter((a) => a.projectId === projectId);
      },
      async get(id) {
        return artifacts.get(id);
      },
    },
    events: {
      async append(event: Omit<PlatformEvent, "id" | "createdAt">) {
        const row: PlatformEvent = {
          ...event,
          id: eventSeq++,
          createdAt: now(),
        };
        events.push(row);
        return row;
      },
      async listByProject(projectId, limit = 100) {
        return events
          .filter((e) => e.projectId === projectId)
          .slice(-limit);
      },
    },
  };
}
