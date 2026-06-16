/**
 * Windows-friendly TTS runner (no bash/jq). Uses minimax mmx-cli.
 * Usage: node scripts/synthesize-audio.mjs [--force]
 * Env: TTS_DELAY_MS=1500  delay between API calls (default 1500)
 */
import { readFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const SEGMENTS = join(ROOT, "audio-segments.json");
const OUT_DIR = join(ROOT, "public", "audio");
const FORCE = process.argv.includes("--force");
const DELAY_MS = Number(process.env.TTS_DELAY_MS ?? "1800");
const MMX = process.platform === "win32" ? "mmx.cmd" : "mmx";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function runMmx(args) {
  return spawnSync(MMX, args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    shell: process.platform === "win32",
  });
}

function checkMmx() {
  const r = runMmx(["auth", "status"]);
  if (r.error || r.status !== 0) {
    console.error("✗ mmx not authenticated. Run: mmx auth login --api-key sk-...");
    if (r.stderr) console.error(r.stderr.trim());
    process.exit(1);
  }
}

async function synthesizeOne(text, out, retries = 4) {
  for (let attempt = 0; attempt < retries; attempt++) {
    const r = runMmx(["speech", "synthesize", "--text", text, "--out", out]);
    if (r.status === 0 && existsSync(out)) return true;
    const err = `${r.stderr ?? ""}${r.stdout ?? ""}`;
    if (err.includes("rate limit") && attempt < retries - 1) {
      const wait = DELAY_MS * (attempt + 2);
      console.error(`  ↻ rate limit, wait ${wait}ms…`);
      await sleep(wait);
      continue;
    }
    if (r.stderr) console.error(r.stderr.slice(0, 300));
    return false;
  }
  return false;
}

async function main() {
  checkMmx();
  const segments = JSON.parse(readFileSync(SEGMENTS, "utf8"));
  let synthesized = 0;
  let skipped = 0;
  let failed = 0;
  const total = segments.length;

  for (let i = 0; i < total; i++) {
    const { chapter, step, text } = segments[i];
    const out = join(OUT_DIR, `${chapter}`, `${step}.mp3`);
    const label = `${chapter}/${step}.mp3`;

    if (existsSync(out) && !FORCE) {
      skipped++;
      console.log(`[${String(i + 1).padStart(3)}/${total}] ${label} skip (exists)`);
      continue;
    }

    await sleep(DELAY_MS);
    mkdirSync(dirname(out), { recursive: true });
    const start = Date.now();
    const ok = await synthesizeOne(text, out);

    if (ok) {
      synthesized++;
      const elapsed = Math.round((Date.now() - start) / 1000);
      console.log(`[${String(i + 1).padStart(3)}/${total}] ${label} ✓ ${elapsed}s`);
    } else {
      failed++;
      console.error(`[${String(i + 1).padStart(3)}/${total}] ${label} ✗ FAILED`);
    }
  }

  console.log(`\n✓ done — synthesized ${synthesized}, skipped ${skipped}, failed ${failed}`);
  process.exit(failed > 0 ? 2 : 0);
}

main();
