import { describe, expect, it } from "vitest";
import { bumpStorageKey, generateChaptersTs } from "./registry-merge.js";
import type { OutlineChapter } from "./types.js";

const chapters: OutlineChapter[] = [
  {
    ordinal: 1,
    id: "coldopen",
    title: "冷开场",
    stepCount: 3,
    folderName: "01-coldopen",
    componentName: "Coldopen",
    cssPrefix: "co",
    infoPoolLines: ["x"],
  },
  {
    ordinal: 2,
    id: "address-bar",
    title: "地址栏",
    stepCount: 2,
    folderName: "02-address-bar",
    componentName: "AddressBar",
    cssPrefix: "ab",
    infoPoolLines: ["y"],
  },
];

describe("generateChaptersTs", () => {
  it("emits imports and CHAPTERS array", () => {
    const out = generateChaptersTs(chapters);
    expect(out).toContain('import ColdopenChapter from "../chapters/01-coldopen/Coldopen"');
    expect(out).toContain("addressBarNarrations");
    expect(out).toContain('id: "coldopen"');
    expect(out).toContain('id: "address-bar"');
  });
});

describe("bumpStorageKey", () => {
  it("increments version suffix", () => {
    const src = 'const STORAGE_KEY = "presentation-cursor-v6";';
    expect(bumpStorageKey(src)).toContain("presentation-cursor-v7");
  });
});
