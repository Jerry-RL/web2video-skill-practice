import type { ProjectLimits } from "@doc2video/shared";
import { parseOutline } from "@doc2video/shared";
import type { ContentPlanL1Report, L1Result } from "./types.js";

const MIN_SCRIPT_CHARS = 500;
const BEAT_SEPARATOR = /\n---\n/;

export function validateScriptStruct(
  script: string,
  limits: ProjectLimits,
): L1Result {
  const trimmed = script.trim();
  if (!trimmed) {
    return {
      pass: false,
      gate: "SCRIPT-STRUCT",
      message: "script.md is empty",
    };
  }

  const charCount = trimmed.replace(/\s/g, "").length;
  if (charCount < MIN_SCRIPT_CHARS) {
    return {
      pass: false,
      gate: "SCRIPT-STRUCT",
      message: `script too short (${charCount} < ${MIN_SCRIPT_CHARS} non-ws chars)`,
      evidence: { charCount, min: MIN_SCRIPT_CHARS },
    };
  }

  if (charCount > limits.maxChars) {
    return {
      pass: false,
      gate: "SCRIPT-STRUCT",
      message: `script exceeds maxChars (${charCount} > ${limits.maxChars})`,
      evidence: { charCount, maxChars: limits.maxChars },
    };
  }

  if (!BEAT_SEPARATOR.test(script)) {
    return {
      pass: false,
      gate: "SCRIPT-STRUCT",
      message: "script must contain beat separators (blank line with ---)",
    };
  }

  return { pass: true, gate: "SCRIPT-STRUCT" };
}

export function validateOutlineStruct(
  outline: string,
  limits: ProjectLimits,
): L1Result {
  let parsed;
  try {
    parsed = parseOutline(outline);
  } catch (e) {
    return {
      pass: false,
      gate: "OUTLINE-STRUCT",
      message: `outline parse error: ${String(e)}`,
    };
  }

  if (parsed.chapters.length === 0) {
    return {
      pass: false,
      gate: "OUTLINE-STRUCT",
      message: "outline has no chapters",
    };
  }

  if (parsed.chapters.length > limits.maxChapters) {
    return {
      pass: false,
      gate: "OUTLINE-STRUCT",
      message: `too many chapters (${parsed.chapters.length} > ${limits.maxChapters})`,
      evidence: { chapters: parsed.chapters.length, maxChapters: limits.maxChapters },
    };
  }

  if (parsed.totalSteps > limits.maxTotalSteps) {
    return {
      pass: false,
      gate: "OUTLINE-STRUCT",
      message: `too many steps (${parsed.totalSteps} > ${limits.maxTotalSteps})`,
      evidence: { totalSteps: parsed.totalSteps, maxTotalSteps: limits.maxTotalSteps },
    };
  }

  for (const ch of parsed.chapters) {
    if (ch.stepCount > limits.maxStepsPerChapter) {
      return {
        pass: false,
        gate: "OUTLINE-STRUCT",
        message: `chapter ${ch.id} exceeds maxStepsPerChapter`,
        evidence: {
          chapterId: ch.id,
          stepCount: ch.stepCount,
          maxStepsPerChapter: limits.maxStepsPerChapter,
        },
      };
    }
    if (ch.infoPoolLines.length === 0) {
      return {
        pass: false,
        gate: "OUTLINE-STRUCT",
        message: `chapter ${ch.id} missing info pool`,
        evidence: { chapterId: ch.id },
      };
    }
  }

  return {
    pass: true,
    gate: "OUTLINE-STRUCT",
    evidence: {
      chapters: parsed.chapters.length,
      totalSteps: parsed.totalSteps,
    },
  };
}

export function runContentPlanL1(
  script: string,
  outline: string,
  limits: ProjectLimits,
): ContentPlanL1Report {
  const results = [
    validateScriptStruct(script, limits),
    validateOutlineStruct(outline, limits),
  ];
  return { pass: results.every((r) => r.pass), results };
}
