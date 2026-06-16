import { createWriteStream } from "node:fs";
import { mkdir, readFile, readdir, stat } from "node:fs/promises";
import { join, relative } from "node:path";
import { tmpdir } from "node:os";
import { randomUUID } from "node:crypto";
import archiver from "archiver";

const DELIVERY_README = `# doc2video 交付包

## 内容

- \`content/\` — 口播稿、outline、主题配置
- \`presentation/\` — 可录屏的 16:9 网页演示（Vite + React）

## 录屏指引

1. 在 \`presentation/\` 目录执行 \`npm ci && npm run dev\`
2. 浏览器打开本地地址，全屏 16:9
3. 点击推进口播节拍；进度条悬浮时可见
4. 使用 OBS / 系统录屏捕获浏览器窗口

## 离线构建

\`\`\`bash
cd presentation
npm ci
npm run build
npm run preview
\`\`\`
`;

async function walkFiles(
  dir: string,
  root: string,
): Promise<Array<{ abs: string; rel: string }>> {
  const entries = await readdir(dir, { withFileTypes: true });
  const out: Array<{ abs: string; rel: string }> = [];

  for (const ent of entries) {
    const abs = join(dir, ent.name);
    if (ent.isDirectory()) {
      out.push(...(await walkFiles(abs, root)));
    } else if (ent.isFile()) {
      out.push({ abs, rel: relative(root, abs).replace(/\\/g, "/") });
    }
  }

  return out;
}

export async function createDeliveryZip(
  workspaceRoot: string,
  dirs: string[],
): Promise<Buffer> {
  const staging = join(tmpdir(), `doc2video-zip-${randomUUID()}`);
  await mkdir(staging, { recursive: true });
  const zipPath = join(staging, "bundle.zip");

  await new Promise<void>((resolve, reject) => {
    const output = createWriteStream(zipPath);
    const archive = archiver("zip", { zlib: { level: 6 } });

    output.on("close", () => resolve());
    archive.on("error", reject);
    archive.pipe(output);

    archive.append(DELIVERY_README, { name: "README-DELIVERY.md" });

    void (async () => {
      for (const dirName of dirs) {
        const absDir = join(workspaceRoot, dirName);
        try {
          await stat(absDir);
        } catch {
          continue;
        }
        const files = await walkFiles(absDir, workspaceRoot);
        for (const f of files) {
          archive.file(f.abs, { name: f.rel });
        }
      }
      await archive.finalize();
    })().catch(reject);
  });

  return readFile(zipPath);
}
