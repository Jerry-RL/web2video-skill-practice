import type { OutlineChapter, ParsedOutline } from "./types.js";
import {
  chapterFolderName,
  slugToComponentName,
  slugToCssPrefix,
} from "./chapter-naming.js";

const CHAPTER_HEADING =
  /^##\s+(\d+)\.\s+([a-z0-9][a-z0-9-]*)\s+[—–-]\s+(.+?)(?:\s*\((\d+)\s+steps?)?/i;

const STEP_LINE = /^-\s+step\s+\d+/i;

const ASSET_SECTION = /^##\s+素材清单/i;

export interface ParseOutlineOptions {
  enrichNaming?: boolean;
}

/**
 * Parse `outline.md` produced per Skill OUTLINE-FORMAT.
 * MVP: markdown-only; v1.1 may prefer `outline.json` when present.
 */
export function parseOutline(
  markdown: string,
  options: ParseOutlineOptions = {},
): ParsedOutline {
  const enrich = options.enrichNaming !== false;
  const lines = markdown.split(/\r?\n/);
  const chapters: OutlineChapter[] = [];
  const assetChecklist: string[] = [];

  let i = 0;
  while (i < lines.length) {
    const line = lines[i]!;

    if (ASSET_SECTION.test(line.trim())) {
      i++;
      while (i < lines.length && !lines[i]!.startsWith("## ")) {
        const item = lines[i]!.trim();
        if (item.startsWith("- ")) assetChecklist.push(item.slice(2).trim());
        i++;
      }
      continue;
    }

    const head = line.match(CHAPTER_HEADING);
    if (!head) {
      i++;
      continue;
    }

    const ordinal = Number(head[1]);
    const id = head[2]!.toLowerCase();
    let title = head[3]!.trim();
    let stepCountFromTitle = head[4] ? Number(head[4]) : undefined;

    i++;
    const infoPoolLines: string[] = [];
    let inInfoPool = false;
    let inDevPlan = false;
    let stepCount = 0;

    while (i < lines.length) {
      const cur = lines[i]!;
      if (CHAPTER_HEADING.test(cur) || ASSET_SECTION.test(cur.trim())) break;
      if (cur.trim() === "---") {
        i++;
        break;
      }

      if (/^\*\*信息池\*\*/.test(cur.trim())) {
        inInfoPool = true;
        inDevPlan = false;
        i++;
        continue;
      }
      if (/^\*\*开发计划\*\*/.test(cur.trim())) {
        inDevPlan = true;
        inInfoPool = false;
        i++;
        continue;
      }

      if (inInfoPool && cur.trim().startsWith("- ")) {
        infoPoolLines.push(cur.trim().slice(2));
      }
      if (inDevPlan && STEP_LINE.test(cur.trim())) {
        stepCount++;
      }

      i++;
    }

    if (stepCountFromTitle !== undefined && stepCount === 0) {
      stepCount = stepCountFromTitle;
    }

    const chapter: OutlineChapter = {
      ordinal,
      id,
      title,
      stepCount,
      folderName: enrich ? chapterFolderName(ordinal, id) : `${ordinal}-${id}`,
      componentName: enrich ? slugToComponentName(id) : id,
      cssPrefix: enrich ? slugToCssPrefix(id) : id.slice(0, 2),
      infoPoolLines,
    };
    chapters.push(chapter);
  }

  chapters.sort((a, b) => a.ordinal - b.ordinal);

  const totalSteps = chapters.reduce((s, c) => s + c.stepCount, 0);

  if (chapters.length === 0) {
    throw new OutlineParseError("No chapters found in outline.md");
  }

  return { chapters, totalSteps, assetChecklist };
}

export class OutlineParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OutlineParseError";
  }
}
