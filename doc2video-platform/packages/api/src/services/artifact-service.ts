import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { Doc2VideoError, generateChaptersTs, type OutlineChapter } from "@doc2video/shared";
import type {
  ArtifactVersion,
  CommitParams,
  ManualEditParams,
  WorkspaceManifest,
} from "../domain.js";
import type { Repositories } from "../repos/interfaces.js";

export interface ArtifactServiceOptions {
  dataRoot: string;
  repos: Repositories;
}

function hashContent(content: Buffer | string): string {
  return createHash("sha256").update(content).digest("hex");
}

export class ArtifactService {
  constructor(private readonly options: ArtifactServiceOptions) {}

  private storageKey(
    tenantId: string,
    projectId: string,
    logicalPath: string,
    versionId: string,
  ): string {
    return join(
      "tenants",
      tenantId,
      "projects",
      projectId,
      "artifacts",
      versionId,
      logicalPath,
    );
  }

  private absPath(storageKey: string): string {
    return join(this.options.dataRoot, storageKey);
  }

  async commit(params: CommitParams): Promise<ArtifactVersion[]> {
    const results: ArtifactVersion[] = [];

    for (const item of params.artifacts) {
      const content =
        typeof item.content === "string"
          ? Buffer.from(item.content, "utf8")
          : item.content;
      const id = randomUUID();
      const storageKey = this.storageKey(
        params.tenantId,
        params.projectId,
        item.logicalPath,
        id,
      );
      const abs = this.absPath(storageKey);
      await mkdir(dirname(abs), { recursive: true });
      await writeFile(abs, content);

      const existing = await this.options.repos.artifacts.listByProject(
        params.projectId,
      );
      const parent = existing
        .filter((a) => a.logicalPath === item.logicalPath)
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0];

      const version: ArtifactVersion = {
        id,
        projectId: params.projectId,
        stageRunId: params.stageRunId,
        type: item.type,
        logicalPath: item.logicalPath,
        storageKey,
        contentHash: hashContent(content),
        parentVersionId: parent?.id,
        source: item.source ?? "stage",
        metadata: item.metadata ?? {},
        createdAt: new Date(),
      };
      await this.options.repos.artifacts.insert(version);
      results.push(version);
    }

    return results;
  }

  async resolveHead(projectId: string): Promise<WorkspaceManifest> {
    const all = await this.options.repos.artifacts.listByProject(projectId);
    const head: Record<string, ArtifactVersion> = {};
    for (const version of all) {
      const prev = head[version.logicalPath];
      if (!prev || version.createdAt > prev.createdAt) {
        head[version.logicalPath] = version;
      }
    }
    return { projectId, head };
  }

  async readContent(version: ArtifactVersion): Promise<Buffer> {
    return readFile(this.absPath(version.storageKey));
  }

  async readLogicalPath(
    projectId: string,
    logicalPath: string,
  ): Promise<string | null> {
    const manifest = await this.resolveHead(projectId);
    const version = manifest.head[logicalPath];
    if (!version) return null;
    return (await this.readContent(version)).toString("utf8");
  }

  /** Materialize project artifact head into a local workspace directory. */
  async materialize(
    _tenantId: string,
    projectId: string,
    targetDir: string,
  ): Promise<string> {
    const manifest = await this.resolveHead(projectId);
    for (const version of Object.values(manifest.head)) {
      const dest = join(targetDir, version.logicalPath);
      await mkdir(dirname(dest), { recursive: true });
      await writeFile(dest, await this.readContent(version));
    }
    return targetDir;
  }

  /** Copy only presentation/* artifacts into a sandbox directory. */
  async syncPresentationTree(
    projectId: string,
    presentationDir: string,
  ): Promise<void> {
    const manifest = await this.resolveHead(projectId);
    const prefix = "presentation/";
    for (const [logicalPath, version] of Object.entries(manifest.head)) {
      if (!logicalPath.startsWith(prefix)) continue;
      const rel = logicalPath.slice(prefix.length);
      const dest = join(presentationDir, rel);
      await mkdir(dirname(dest), { recursive: true });
      await writeFile(dest, await this.readContent(version));
    }
    await this.ensurePreviewRegistry(presentationDir);
  }

  /**
   * Scaffold leaves an empty CHAPTERS registry until CHAPTER_REGISTRY runs.
   * For anchor/chapter review preview, rebuild registry from chapter folders.
   */
  async ensurePreviewRegistry(presentationDir: string): Promise<void> {
    const registryPath = join(presentationDir, "src/registry/chapters.ts");
    let content: string;
    try {
      content = await readFile(registryPath, "utf8");
    } catch {
      return;
    }

    if (!/CHAPTERS:\s*ChapterDef\[\]\s*=\s*\[\s*\]/.test(content)) {
      return;
    }

    const chapters = await this.scanChapterFolders(presentationDir);
    if (chapters.length === 0) return;

    await writeFile(registryPath, generateChaptersTs(chapters));
  }

  private async scanChapterFolders(
    presentationDir: string,
  ): Promise<OutlineChapter[]> {
    const chaptersDir = join(presentationDir, "src/chapters");
    let folderNames: string[];
    try {
      folderNames = await readdir(chaptersDir);
    } catch {
      return [];
    }

    const chapters: OutlineChapter[] = [];
    for (const folderName of folderNames) {
      const folderPath = join(chaptersDir, folderName);
      try {
        const st = await stat(folderPath);
        if (!st.isDirectory()) continue;
      } catch {
        continue;
      }

      const files = await readdir(folderPath);
      const tsxFile = files.find((f) => f.endsWith(".tsx"));
      if (!tsxFile) continue;

      const componentName = tsxFile.replace(/\.tsx$/, "");
      const match = folderName.match(/^(\d+)-(.+)$/);
      const ordinal = match
        ? Number.parseInt(match[1]!, 10)
        : chapters.length + 1;
      const id = match ? match[2]! : folderName;

      chapters.push({
        ordinal,
        id,
        title: id.replace(/-/g, " "),
        stepCount: 1,
        folderName,
        componentName,
        cssPrefix: componentName.toLowerCase(),
        infoPoolLines: [],
      });
    }

    chapters.sort((a, b) => a.ordinal - b.ordinal);
    return chapters;
  }

  async manualEdit(params: ManualEditParams): Promise<ArtifactVersion> {
    const [version] = await this.commit({
      tenantId: params.tenantId,
      projectId: params.projectId,
      artifacts: [
        {
          type: params.type,
          logicalPath: params.logicalPath,
          content: params.content,
          source: "manual_edit",
        },
      ],
    });
    return version;
  }

  async diff(v1Id: string, v2Id: string): Promise<string> {
    const v1 = await this.options.repos.artifacts.get(v1Id);
    const v2 = await this.options.repos.artifacts.get(v2Id);
    if (!v1 || !v2) {
      throw new Doc2VideoError(
        "PROJECT_NOT_FOUND",
        "Artifact version not found for diff",
        { v1Id, v2Id },
      );
    }
    const [a, b] = await Promise.all([
      this.readContent(v1).then((b) => b.toString("utf8")),
      this.readContent(v2).then((b) => b.toString("utf8")),
    ]);
    return `--- ${v1.logicalPath} (${v1Id})\n+++ ${v2.logicalPath} (${v2Id})\n\n${a === b ? "(no changes)" : "(diff not implemented in skeleton)"}`;
  }

  async buildDeliveryBundle(_projectId: string): Promise<ArtifactVersion> {
    throw new Doc2VideoError(
      "STAGE_FAILED",
      "buildDeliveryBundle not implemented in M1 skeleton",
    );
  }
}
