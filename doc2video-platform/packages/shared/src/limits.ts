import type { ProjectLimits } from "./types.js";

/** Effective limits = min(project, pack) per field. */
export function mergeLimits(
  project: ProjectLimits,
  pack: Partial<ProjectLimits>,
): ProjectLimits {
  return {
    maxChars: Math.min(project.maxChars, pack.maxChars ?? project.maxChars),
    maxChapters: Math.min(
      project.maxChapters,
      pack.maxChapters ?? project.maxChapters,
    ),
    maxTotalSteps: Math.min(
      project.maxTotalSteps,
      pack.maxTotalSteps ?? project.maxTotalSteps,
    ),
    maxStepsPerChapter: Math.min(
      project.maxStepsPerChapter,
      pack.maxStepsPerChapter ?? project.maxStepsPerChapter,
    ),
  };
}
