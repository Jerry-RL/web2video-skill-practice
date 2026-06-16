import { spawn } from "node:child_process";
import { access } from "node:fs/promises";
import { join } from "node:path";

function runCommand(
  cmd: string,
  args: string[],
  cwd: string,
): Promise<{ code: number; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { cwd, shell: process.platform === "win32" });
    let stderr = "";
    child.stderr?.on("data", (d: Buffer) => {
      stderr += d.toString();
    });
    child.on("error", reject);
    child.on("close", (code) => resolve({ code: code ?? 1, stderr }));
  });
}

export async function runPresentationBuild(
  presentationRoot: string,
): Promise<{ pass: boolean; message?: string }> {
  const npm = process.platform === "win32" ? "npm.cmd" : "npm";
  const npx = process.platform === "win32" ? "npx.cmd" : "npx";

  const ci = await runCommand(npm, ["ci"], presentationRoot);
  if (ci.code !== 0) {
    return { pass: false, message: `npm ci failed: ${ci.stderr.slice(0, 500)}` };
  }

  const tsc = await runCommand(npx, ["tsc", "--noEmit"], presentationRoot);
  if (tsc.code !== 0) {
    return { pass: false, message: `tsc failed: ${tsc.stderr.slice(0, 500)}` };
  }

  const build = await runCommand(npm, ["run", "build"], presentationRoot);
  if (build.code !== 0) {
    return { pass: false, message: `vite build failed: ${build.stderr.slice(0, 500)}` };
  }

  const distIndex = join(presentationRoot, "dist", "index.html");
  try {
    await access(distIndex);
  } catch {
    return { pass: false, message: "build succeeded but dist/index.html missing" };
  }

  return { pass: true };
}
