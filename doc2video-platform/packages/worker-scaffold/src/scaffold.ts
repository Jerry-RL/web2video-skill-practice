import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

const PACKAGE_JSON = {
  name: "presentation",
  private: true,
  version: "0.0.0",
  type: "module",
  scripts: {
    dev: "vite",
    build: "tsc && vite build",
    preview: "vite preview",
    "extract-narrations": "tsx scripts/extract-narrations.ts",
    "synthesize-audio": "bash scripts/synthesize-audio.sh",
  },
  devDependencies: {
    "@types/react": "^19.2.17",
    "@types/react-dom": "^19.2.3",
    "@vitejs/plugin-react": "^4.7.0",
    tsx: "^4.22.4",
    typescript: "~5.8.3",
    vite: "^6.4.3",
  },
  dependencies: {
    react: "^19.2.7",
    "react-dom": "^19.2.7",
  },
};

const TSCONFIG = {
  files: [],
  references: [{ path: "./tsconfig.app.json" }, { path: "./tsconfig.node.json" }],
};

const TSCONFIG_APP = {
  compilerOptions: {
    tsBuildInfoFile: "./node_modules/.tmp/tsconfig.app.tsbuildinfo",
    target: "ES2022",
    useDefineForClassFields: true,
    lib: ["ES2022", "DOM", "DOM.Iterable"],
    module: "ESNext",
    skipLibCheck: true,
    moduleResolution: "bundler",
    allowImportingTsExtensions: true,
    verbatimModuleSyntax: true,
    moduleDetection: "force",
    noEmit: true,
    jsx: "react-jsx",
    strict: true,
    noUnusedLocals: true,
    noUnusedParameters: true,
    noFallthroughCasesInSwitch: true,
    noUncheckedSideEffectImports: true,
  },
  include: ["src"],
};

const TSCONFIG_NODE = {
  compilerOptions: {
    tsBuildInfoFile: "./node_modules/.tmp/tsconfig.node.tsbuildinfo",
    target: "ES2023",
    lib: ["ES2023"],
    module: "ESNext",
    skipLibCheck: true,
    moduleResolution: "bundler",
    allowImportingTsExtensions: true,
    verbatimModuleSyntax: true,
    moduleDetection: "force",
    noEmit: true,
    strict: true,
    noUnusedLocals: true,
    noUnusedParameters: true,
    noFallthroughCasesInSwitch: true,
    noUncheckedSideEffectImports: true,
  },
  include: ["vite.config.ts"],
};

export interface NodeScaffoldOptions {
  skillRoot: string;
  targetDir: string;
  themeId: string;
  /** Skip npm install + tsc (tests). */
  skipNpm?: boolean;
}

async function copyRecursive(src: string, dest: string): Promise<void> {
  await cp(src, dest, { recursive: true, force: true });
}

export async function nodeScaffold(options: NodeScaffoldOptions): Promise<void> {
  const { skillRoot, targetDir, themeId, skipNpm } = options;
  const templates = join(skillRoot, "templates");
  const themeDir = join(skillRoot, "themes", themeId);
  const themeTokens = join(themeDir, "tokens.css");

  await rm(targetDir, { recursive: true, force: true });
  await mkdir(targetDir, { recursive: true });

  await copyRecursive(join(templates, "src"), join(targetDir, "src"));
  await copyRecursive(join(templates, "scripts"), join(targetDir, "scripts"));
  await mkdir(join(targetDir, "public"), { recursive: true });

  await writeFile(join(targetDir, "vite.config.ts"), await readFile(join(templates, "vite.config.ts")));
  await writeFile(join(targetDir, "index.html"), await readFile(join(templates, "index.html")));
  await cp(themeTokens, join(targetDir, "src/styles/tokens.css"));
  await writeFile(join(targetDir, "package.json"), JSON.stringify(PACKAGE_JSON, null, 2) + "\n");
  await writeFile(join(targetDir, "tsconfig.json"), JSON.stringify(TSCONFIG, null, 2) + "\n");
  await writeFile(join(targetDir, "tsconfig.app.json"), JSON.stringify(TSCONFIG_APP, null, 2) + "\n");
  await writeFile(join(targetDir, "tsconfig.node.json"), JSON.stringify(TSCONFIG_NODE, null, 2) + "\n");
  await writeFile(join(targetDir, ".theme"), themeId + "\n");

  if (!skipNpm) {
    const { execFile } = await import("node:child_process");
    const { promisify } = await import("node:util");
    const exec = promisify(execFile);
    await exec("npm", ["install"], { cwd: targetDir, shell: true });
    await exec("npx", ["tsc", "--noEmit"], { cwd: targetDir, shell: true });
  }
}

/** Post-hook: remove 01-example and reset registry to empty (valid TS). */
export async function removeExampleChapter(presentationRoot: string): Promise<void> {
  const exampleDir = join(presentationRoot, "src/chapters/01-example");
  await rm(exampleDir, { recursive: true, force: true });

  const registryPath = join(presentationRoot, "src/registry/chapters.ts");
  const emptyRegistry = `import type { ChapterDef } from "./types";

/** Populated by CHAPTER_REGISTRY after chapters are approved. */
export const CHAPTERS: ChapterDef[] = [];
`;
  await writeFile(registryPath, emptyRegistry);
}

export const PREVIEW_BRIDGE = `import { useEffect } from "react";

/** Injected by doc2video scaffold — postMessage jump for Sandbox iframe. */
export function usePreviewBridge(jumpToChapter: (ch: number, step?: number) => void) {
  useEffect(() => {
    const handler = (e: MessageEvent) => {
      if (e.data?.type === "doc2video:jump") {
        jumpToChapter(e.data.chapter ?? 0, e.data.step ?? 0);
      }
    };
    window.addEventListener("message", handler);
    return () => window.removeEventListener("message", handler);
  }, [jumpToChapter]);
}
`;

export async function injectPreviewBridge(presentationRoot: string): Promise<void> {
  const bridgePath = join(presentationRoot, "src/preview-bridge.ts");
  await writeFile(bridgePath, PREVIEW_BRIDGE);
}

export async function walkDirectory(
  root: string,
  base = "",
): Promise<Array<{ relativePath: string; absolutePath: string }>> {
  const { readdir, stat } = await import("node:fs/promises");
  const entries = await readdir(join(root, base));
  const files: Array<{ relativePath: string; absolutePath: string }> = [];

  for (const name of entries) {
    if (name === "node_modules" || name === "dist" || name === ".git") continue;
    const rel = base ? `${base}/${name}` : name;
    const abs = join(root, rel);
    const st = await stat(abs);
    if (st.isDirectory()) {
      files.push(...(await walkDirectory(root, rel)));
    } else {
      files.push({ relativePath: rel.replace(/\\/g, "/"), absolutePath: abs });
    }
  }
  return files;
}
