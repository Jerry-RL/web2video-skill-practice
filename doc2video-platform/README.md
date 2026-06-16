# Doc2Video Platform

将「文档 → 可录屏网页演示 → 视频」工作流产品化的平台工程。

本目录是基于现有 [`web-video-presentation` Skill](../.claude/skills/web-video-presentation/SKILL.md) 与 [`presentation` 示例工程](../presentation/) 衍生的**产品定义与 Monorepo 脚手架**（M1 + M1b）。

## 开发命令

```bash
cd doc2video-platform
npm install
npm run build    # shared + skill-runtime + api
npm run test
npm run smoke    # 加载 builtin pack 并解析 SCAFFOLD stage
npm run dev:api   # 先 build 再启动 API :3001（改 API 代码后需重启）
npm run dev:web   # 前端 :5173，代理 /api → :3001
npm run start -w @doc2video/api   # 仅启动（需先 npm run build -w @doc2video/api）

# 开发时可跳过 npm install / Vite 真启动（测试默认已开启）
# SKIP_SCAFFOLD_NPM=1 SKIP_SANDBOX_SPAWN=1
```

Builtin Skill Pack 通过 junction 指向 `../.claude/skills/web-video-presentation`（见 `skills/builtin/web-video-presentation/1.2.2`）。

## 文档索引

| 文档 | 说明 |
|------|------|
| [docs/PRD.md](./docs/PRD.md) | 产品需求文档（**v0.3**）：交付定义、MVP 两档、Skill §4.11、边界场景 |
| [docs/DESIGN.md](./docs/DESIGN.md) | 详细设计（**v0.4**）：逐章子状态机、Orchestrator 锁、outline parser、SkillRuntime |
| [docs/SKILL-PACK.md](./docs/SKILL-PACK.md) | Skill 插拔化：Pack 契约、Registry；**上传 = v1.1** |

## 与现有资产的关系

```
web2video-skill-practice/
├── article.md / script.md / outline.md   # 手工/Agent 产出的内容层样例
├── presentation/                           # Vite + React 演示工程（16 章参考实现）
├── .claude/skills/web-video-presentation/ # 方法论 + skill.pack.json（builtin）
└── doc2video-platform/                     # ← 本产品化工程（PRD + 设计 + packages）
    ├── packages/shared/                    # 类型、outline parser、stage graph
    ├── packages/skill-runtime/             # SkillRegistry + SkillRuntime
    ├── packages/api/                       # Express + Orchestrator + ArtifactService
    ├── packages/validation/                # L1 gates
    ├── packages/worker-ingest/             # INGEST worker
    ├── packages/worker-scaffold/             # SCAFFOLD (Node scaffold)
    ├── packages/sandbox-manager/             # Local Vite sandbox
    └── skills/builtin/                     # junction → .claude/skills/...
```

## 核心产品主张

**上传一篇文档 → 经可校验、可观测的流水线 → 在 Sandbox 中预览 → 关键步骤人工审核 → 产出可录屏的网页演示（可选 TTS 音频）。**
