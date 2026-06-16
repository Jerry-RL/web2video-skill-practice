import type { ArtifactViewId, WorkspaceState } from "../types/workspace.js";

const MD_PATHS: Partial<Record<ArtifactViewId, keyof WorkspaceState["artifacts"]>> = {
  source: "sourceArticle",
  requirements: "requirements",
  article: "article",
  script: "script",
  outline: "outline",
};

const MD_LABELS: Partial<Record<ArtifactViewId, string>> = {
  source: "参考文档",
  requirements: "输入要求",
  article: "归一化原文",
  script: "口播稿",
  outline: "开发计划",
};

export function mdContentForView(
  view: ArtifactViewId,
  artifacts: WorkspaceState["artifacts"],
): { content: string; label: string } | null {
  const key = MD_PATHS[view];
  if (!key) return null;
  const content = artifacts[key];
  if (content == null) return null;
  return { content, label: MD_LABELS[view] ?? view };
}

export function isWebPreviewView(view: ArtifactViewId): boolean {
  return view === "anchor" || view === "chapters" || view === "scaffold";
}

export function sandboxAvailable(workspace: WorkspaceState): boolean {
  return Boolean(
    workspace.preview?.sandboxUrl ?? workspace.chapterReview?.sandboxUrl,
  );
}
