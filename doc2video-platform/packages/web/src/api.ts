import type { WorkspaceState } from "./types/workspace.js";

const API = "/api/v1";

export interface ProjectSummary {
  id: string;
  title: string;
  status: string;
}

export interface ProjectDetail {
  project: {
    id: string;
    title: string;
    status: string;
    inputType: string;
  };
}

export interface PipelineState {
  run: {
    id: string;
    currentStage: string;
    status: string;
    chapterProgress: Array<{
      chapterId: string;
      ordinal: number;
      title: string;
      status: string;
    }>;
  } | null;
  pendingReview: {
    id: string;
    kind: string;
    chapterId?: string;
  } | null;
}

export interface DeliveryInfo {
  logicalPath: string;
  bytes: number;
  artifactVersionId: string;
  createdAt: string;
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly code?: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "ApiError";
  }

  get isProjectNotFound(): boolean {
    return this.code === "PROJECT_NOT_FOUND" || this.status === 404;
  }
}

async function json<T>(res: Response): Promise<T> {
  const text = await res.text();
  if (!res.ok) {
    if (text.includes("Cannot GET") || text.includes("<!DOCTYPE")) {
      throw new ApiError(
        "API 版本过旧或未重启 — 请在 doc2video-platform 目录执行: npm run dev:api",
        "API_OUTDATED",
        res.status,
      );
    }
    try {
      const body = JSON.parse(text) as {
        error?: { message?: string; code?: string };
      };
      throw new ApiError(
        body.error?.message ?? text,
        body.error?.code,
        res.status,
      );
    } catch (e) {
      if (e instanceof ApiError) throw e;
      throw new ApiError(text || res.statusText, undefined, res.status);
    }
  }
  return JSON.parse(text) as T;
}

export const api = {
  async listProjects(): Promise<ProjectSummary[]> {
    const data = await json<{ projects: ProjectSummary[] }>(
      await fetch(`${API}/projects`),
    );
    return data.projects;
  },

  async getProject(projectId: string): Promise<ProjectDetail> {
    return json(await fetch(`${API}/projects/${projectId}`));
  },

  async createProject(title: string): Promise<{ id: string }> {
    return json(
      await fetch(`${API}/projects`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title }),
      }),
    );
  },

  async uploadFile(projectId: string, file: File): Promise<void> {
    const form = new FormData();
    form.append("file", file);
    await json(
      await fetch(`${API}/projects/${projectId}/upload`, {
        method: "POST",
        body: form,
      }),
    );
  },

  async startPipeline(projectId: string): Promise<void> {
    await json(
      await fetch(`${API}/projects/${projectId}/start`, { method: "POST" }),
    );
  },

  async getPipeline(projectId: string): Promise<PipelineState> {
    return json(await fetch(`${API}/projects/${projectId}/pipeline`));
  },

  async getDelivery(projectId: string): Promise<DeliveryInfo> {
    return json(await fetch(`${API}/projects/${projectId}/delivery`));
  },

  deliveryDownloadUrl(projectId: string): string {
    return `${API}/projects/${projectId}/delivery/download`;
  },

  async getReview<T = Record<string, unknown>>(reviewId: string): Promise<T> {
    return json(await fetch(`${API}/reviews/${reviewId}`));
  },

  async reviewDecision(
    reviewId: string,
    decision: "approve" | "reject",
    payload?: Record<string, unknown>,
  ): Promise<void> {
    await json(
      await fetch(`${API}/reviews/${reviewId}/decision`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision, payload }),
      }),
    );
  },

  async pinSandbox(projectId: string, pinned: boolean): Promise<void> {
    await json(
      await fetch(`${API}/projects/${projectId}/sandbox/pin`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pinned }),
      }),
    );
  },

  async wakeSandbox(
    projectId: string,
  ): Promise<{ status: string; port?: number }> {
    return json(
      await fetch(`${API}/projects/${projectId}/sandbox/wake`, {
        method: "POST",
      }),
    );
  },

  async getSandboxPreviewUrl(
    projectId: string,
    chapter?: number,
  ): Promise<{ url: string; expiresAt: string }> {
    const params = new URLSearchParams();
    if (chapter !== undefined) params.set("chapter", String(chapter));
    const qs = params.toString();
    return json(
      await fetch(
        `${API}/projects/${projectId}/sandbox/url${qs ? `?${qs}` : ""}`,
      ),
    );
  },

  async getWorkspace(projectId: string): Promise<WorkspaceState> {
    return json(await fetch(`${API}/projects/${projectId}/workspace`));
  },

  async sendDialogue(
    projectId: string,
    content: string,
  ): Promise<{ user: unknown; assistant: unknown }> {
    return json(
      await fetch(`${API}/projects/${projectId}/dialogue`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      }),
    );
  },

  async setupWorkspace(
    projectId: string,
    opts: { file?: File; requirements?: string },
  ): Promise<void> {
    const form = new FormData();
    if (opts.file) form.append("file", opts.file);
    if (opts.requirements) form.append("requirements", opts.requirements);
    await json(
      await fetch(`${API}/projects/${projectId}/workspace/setup`, {
        method: "POST",
        body: form,
      }),
    );
  },

  async saveArtifact(
    projectId: string,
    logicalPath: string,
    content: string,
  ): Promise<void> {
    await json(
      await fetch(`${API}/projects/${projectId}/artifacts`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ logicalPath, content }),
      }),
    );
  },

  async confirmPlan(projectId: string): Promise<void> {
    await json(
      await fetch(`${API}/projects/${projectId}/workspace/confirm-plan`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      }),
    );
  },

  async refinePlan(projectId: string, comment?: string): Promise<void> {
    await json(
      await fetch(`${API}/projects/${projectId}/workspace/refine-plan`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ comment }),
      }),
    );
  },

  async chapterDecision(
    projectId: string,
    reviewId: string,
    decision: "approve" | "reject",
    comment?: string,
  ): Promise<void> {
    await json(
      await fetch(`${API}/projects/${projectId}/workspace/chapter-decision`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reviewId, decision, comment }),
      }),
    );
  },
};
