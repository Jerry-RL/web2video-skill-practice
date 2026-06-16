import type { ProjectLimits } from "@doc2video/shared";
import { chapterFolderName } from "@doc2video/shared";

export interface StubContentPlanOptions {
  chapterCount?: number;
}

/**
 * MVP-A stub: deterministic article → script + outline without Cursor SDK.
 */
export function stubContentPlan(
  article: string,
  limits: ProjectLimits,
  themeId = "swiss-ikb",
  options: StubContentPlanOptions = {},
): { script: string; outline: string } {
  const chapterCount =
    options.chapterCount ??
    (article.includes("TWO_CHAPTERS") ? 2 : 1);

  const titleLine =
    article.match(/^#\s+(.+)/m)?.[1]?.replace("TWO_CHAPTERS", "").trim() ||
    article.split("\n").find((l) => l.trim())?.slice(0, 40) ||
    "Presentation";

  const paragraphs = article
    .split(/\n{2,}/)
    .map((p) => p.replace(/^#+\s+/gm, "").trim())
    .filter((p) => p.length > 20);

  const beats = paragraphs.length > 0 ? paragraphs : [article.trim()];
  let script = beats.join("\n\n---\n\n");

  const minChars = 500;
  while (script.replace(/\s/g, "").length < minChars) {
    script += `\n\n---\n\n${beats[beats.length - 1] ?? "补充口播内容。"}`;
  }

  const chapters: Array<{ slug: string; title: string; steps: number }> = [];
  const count = Math.min(chapterCount, limits.maxChapters);

  for (let i = 0; i < count; i++) {
    const slug = i === 0 ? "main" : `part-${i + 1}`;
    const title = i === 0 ? titleLine.slice(0, 32) : `Part ${i + 1}`;
    chapters.push({
      slug,
      title,
      steps: Math.min(i === 0 ? 4 : 2, limits.maxStepsPerChapter),
    });
  }

  const totalSteps = chapters.reduce((s, c) => s + c.steps, 0);
  const blocks = chapters.map((ch, i) => {
    const steps = Array.from({ length: ch.steps }, (_, si) => {
      const label = beats[si]?.slice(0, 24) ?? `要点 ${si + 1}`;
      return `- step ${si + 1} (~8s) — ${label}`;
    }).join("\n");

    return `## ${i + 1}. ${ch.slug} — ${ch.title}（${ch.steps} steps · ~${ch.steps * 8}s）

**信息池**：
- 主题：${ch.title} —— article L1
- 文件夹：${chapterFolderName(i + 1, ch.slug)}

**开发计划**：

${steps}
`;
  });

  const outline = `# Video Outline

> **主题**：\`${themeId}\`
> **章节数**：${count} 章 / ${totalSteps} 步

---

${blocks.join("\n---\n\n")}

口播节选：
> ${beats[0]?.slice(0, 80) ?? titleLine}
`;

  return { script, outline };
}
