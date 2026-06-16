import { parseOutline } from "@doc2video/shared";

export interface BuildGateResult {
  gate: string;
  pass: boolean;
  message?: string;
}

export interface PresentationValidateReport {
  pass: boolean;
  results: BuildGateResult[];
}

export async function validatePresentationStructure(
  readLogical: (logicalPath: string) => Promise<string | null>,
  outlineRaw: string,
): Promise<PresentationValidateReport> {
  const results: BuildGateResult[] = [];
  let parsed;

  try {
    parsed = parseOutline(outlineRaw);
  } catch (e) {
    return {
      pass: false,
      results: [
        {
          gate: "OUTLINE-STRUCT",
          pass: false,
          message: `outline parse error: ${String(e)}`,
        },
      ],
    };
  }

  const chaptersTs = await readLogical("presentation/src/registry/chapters.ts");
  if (!chaptersTs?.includes("CHAPTERS")) {
    results.push({
      gate: "REGISTRY",
      pass: false,
      message: "Missing or invalid presentation/src/registry/chapters.ts",
    });
  } else {
    results.push({ gate: "REGISTRY", pass: true });
  }

  const stepper = await readLogical("presentation/src/hooks/useStepper.ts");
  if (!stepper?.includes("STORAGE_KEY")) {
    results.push({
      gate: "STORAGE_KEY",
      pass: false,
      message: "useStepper.ts missing STORAGE_KEY",
    });
  } else {
    results.push({ gate: "STORAGE_KEY", pass: true });
  }

  for (const ch of parsed.chapters) {
    const base = `presentation/src/chapters/${ch.folderName}`;
    const [tsx, css, narrations] = await Promise.all([
      readLogical(`${base}/${ch.componentName}.tsx`),
      readLogical(`${base}/${ch.componentName}.css`),
      readLogical(`${base}/narrations.ts`),
    ]);

    if (!tsx || !css || !narrations) {
      results.push({
        gate: "CHAPTER_BUNDLE",
        pass: false,
        message: `Missing chapter bundle for ${ch.id} (${ch.folderName})`,
      });
    } else {
      results.push({ gate: `CHAPTER:${ch.id}`, pass: true });
    }
  }

  const pkg = await readLogical("presentation/package.json");
  if (!pkg) {
    results.push({
      gate: "PRESENTATION_TREE",
      pass: false,
      message: "Missing presentation/package.json",
    });
  } else {
    results.push({ gate: "PRESENTATION_TREE", pass: true });
  }

  return { pass: results.every((r) => r.pass), results };
}
