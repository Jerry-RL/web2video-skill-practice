import { describe, expect, it } from "vitest";
import {
  chapterFolderName,
  slugToComponentName,
  slugToCssPrefix,
} from "../src/chapter-naming.js";
import { parseOutline } from "../src/outline-parser.js";
import {
  resolveAfterAnchorApprove,
  resolveAfterChapterApprove,
} from "../src/stage-graph.js";

const SAMPLE = `
## 1. coldopen — 冷开场（4 steps · ~30s）

**信息池**：
- 数字：多子系统协作

**开发计划**：

- step 1 (~8s) — hero
- step 2 (~8s) — 标语
- step 3 (~8s) — 标签
- step 4 (~6s) — 利益点

---

## 2. address-bar — 地址栏（2 steps · ~10s）

**开发计划**：

- step 1 (~5s) — a
- step 2 (~5s) — b
`;

describe("chapter-naming", () => {
  it("slugToComponentName", () => {
    expect(slugToComponentName("coldopen")).toBe("Coldopen");
    expect(slugToComponentName("address-bar")).toBe("AddressBar");
  });

  it("chapterFolderName", () => {
    expect(chapterFolderName(1, "coldopen")).toBe("01-coldopen");
  });

  it("slugToCssPrefix", () => {
    expect(slugToCssPrefix("coldopen")).toBe("co");
    expect(slugToCssPrefix("address-bar")).toBe("ab");
  });
});

describe("parseOutline", () => {
  it("parses chapters and step counts", () => {
    const parsed = parseOutline(SAMPLE);
    expect(parsed.chapters).toHaveLength(2);
    expect(parsed.chapters[0]!.id).toBe("coldopen");
    expect(parsed.chapters[0]!.stepCount).toBe(4);
    expect(parsed.chapters[1]!.componentName).toBe("AddressBar");
    expect(parsed.totalSteps).toBe(6);
  });
});

describe("stage-graph helpers", () => {
  it("single chapter skips batch", () => {
    expect(resolveAfterAnchorApprove(1)).toBe("CHAPTER_REGISTRY");
    expect(resolveAfterAnchorApprove(3)).toBe("CHAPTER_BATCH");
  });

  it("chapter approve routing", () => {
    expect(resolveAfterChapterApprove(2, 3)).toBe("CHAPTER_BATCH");
    expect(resolveAfterChapterApprove(3, 3)).toBe("CHAPTER_REGISTRY");
  });
});
