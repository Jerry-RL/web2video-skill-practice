import type { OutlineChapter } from "@doc2video/shared";

export interface StubChapterFiles {
  folderName: string;
  componentName: string;
  cssPrefix: string;
  tsx: string;
  css: string;
  narrations: string;
}

export function stubChapterAnchor(
  chapter: OutlineChapter,
  scriptBeats: string[],
): StubChapterFiles {
  const componentName = chapter.componentName;
  const cssPrefix = chapter.cssPrefix;
  const stepCount = Math.max(chapter.stepCount, 1);
  const narrations = scriptBeats.slice(0, stepCount);
  while (narrations.length < stepCount) {
    narrations.push(`第 ${narrations.length + 1} 步口播。`);
  }

  const stepsTsx = Array.from({ length: stepCount }, (_, i) => {
    const label = chapter.title.slice(0, 20);
    return `  if (step === ${i}) {
    return (
      <div className="${cssPrefix}-scene scene-pad">
        <div className="kicker">${chapter.id} · step ${i + 1}</div>
        <h1 className="${cssPrefix}-h">${label}</h1>
        <p className="${cssPrefix}-p">Stub anchor chapter — replace with crafted layout.</p>
      </div>
    );
  }`;
  }).join("\n\n");

  const tsx = `import type { ChapterStepProps } from "../../registry/types";
import "./${componentName}.css";

export default function ${componentName}({ step }: ChapterStepProps) {
${stepsTsx}

  return null;
}
`;

  const css = `.${cssPrefix}-scene {
  display: flex;
  flex-direction: column;
  justify-content: center;
  min-height: 100%;
  gap: var(--space-4);
}

.${cssPrefix}-h {
  font-size: var(--text-hero);
  color: var(--text);
}

.${cssPrefix}-p {
  font-size: var(--text-body);
  color: var(--text-muted);
  max-width: 42ch;
}
`;

  const narrationsTs = `import type { Narration } from "../../registry/types";

export const narrations: Narration[] = [
${narrations.map((n, i) => `  ${JSON.stringify(n)}, // step ${i}`).join("\n")}
];
`;

  return {
    folderName: chapter.folderName,
    componentName,
    cssPrefix,
    tsx,
    css,
    narrations: narrationsTs,
  };
}
