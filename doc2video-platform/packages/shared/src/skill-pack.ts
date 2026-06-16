export type SkillHandler = "agent" | "shell" | "compose" | "platform";

export interface SkillPackManifest {
  id: string;
  version: string;
  apiVersion: "doc2video.skill/v1";
  displayName: string;
  displayNameZh?: string;
  description?: string;
  pipelineProfile: string;
  artifacts: {
    layout: string;
    paths: Record<string, string>;
  };
  stages: Record<string, SkillStageDef>;
  checkpoints?: Record<string, { template: string; optional?: boolean }>;
  themes?: { dir: string; default: string };
  limits?: { default: Partial<import("./types.js").ProjectLimits> & { maxChars?: number } };
  permissions?: {
    networkEgress?: boolean;
    maxPackSizeMb?: number;
    allowShell?: boolean;
    allowedShellPaths?: string[];
  };
}

export type SkillStageDef =
  | AgentStageDef
  | ShellStageDef
  | ComposeStageDef
  | PlatformStageDef;

export interface AgentStageDef {
  handler: "agent";
  promptTemplate: string;
  references?: string[];
  outputs?: string[];
  mode?: "anchor" | "single";
  forbiddenGlobs?: string[];
  l1GateRefs?: string[];
  l2GateRefs?: string[];
  optional?: boolean;
}

export interface ShellStageDef {
  handler: "shell";
  entry: string;
  args?: string[];
  cwd?: string;
  postHooks?: string[];
  optional?: boolean;
}

export interface ComposeStepDef {
  shell: string;
  cwd?: string;
}

export interface ComposeStageDef {
  handler: "compose";
  steps: ComposeStepDef[];
  l1GateRefs?: string[];
  optional?: boolean;
}

export interface PlatformStageDef {
  handler: "platform";
  delegate: string;
  optional?: boolean;
}

export interface SkillInstallation {
  id: string;
  tenantId: string;
  packId: string;
  version: string;
  displayName: string;
  status: "staged" | "published" | "disabled" | "deprecated";
  source: "builtin" | "upload" | "git";
  rootPath: string;
  manifest: SkillPackManifest;
}

export interface CheckpointTemplate {
  kind: string;
  tabs?: string[];
  optional?: boolean;
  requiredSelections?: string[];
  checklist: Array<{
    id: string;
    label: string;
    required?: boolean;
    auto?: boolean;
    when?: string;
  }>;
}
