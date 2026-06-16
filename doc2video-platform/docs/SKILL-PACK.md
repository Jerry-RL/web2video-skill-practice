# Skill 插拔化：上传、使用与管理

| 字段 | 内容 |
|------|------|
| 版本 | v0.2 |
| 状态 | Aligned with PRD v0.3 / DESIGN v0.4 |
| 关联 | [DESIGN.md](./DESIGN.md)、[PRD.md](./PRD.md) |

---

## 1. 目标

让 Doc2Video 平台支持：

1. **上传** — 租户上传自定义 Skill Pack（zip / git URL）
2. **使用** — 创建项目时选择 Skill；流水线按 Pack 契约调度
3. **管理** — 版本 pin、启用/禁用、审计、回滚、与内置 Skill 共存

**边界**：平台仍拥有状态机、审核、Sandbox、L1 硬门禁、`CHAPTER_REGISTRY`；Skill 拥有方法论、模板、主题、prompt、L2 报告引用。

---

## 2. 概念模型

```mermaid
flowchart LR
    subgraph Tenant["租户"]
        UP[上传 zip]
        UI[Skill 管理台]
        PRJ[创建项目选 Skill]
    end

    subgraph Platform["平台"]
        REG[Skill Registry]
        VAL[Pack Validator]
        STORE[(Skill Store S3)]
        RT[Skill Runtime]
        ORCH[Orchestrator]
    end

    subgraph Pack["Skill Pack"]
        MAN[skill.pack.json]
        SKILL[SKILL.md]
        REF[references/]
        TPL[templates/]
    end

    UP --> VAL
    VAL --> STORE
    VAL --> REG
    UI --> REG
    PRJ --> ORCH
    ORCH --> RT
    RT --> REG
    REG --> STORE
    STORE --> Pack
```

| 概念 | 说明 |
|------|------|
| **Skill Pack** | 可分发单元：目录或 zip，含 `skill.pack.json` |
| **Skill Installation** | 租户范围内的已安装记录（id + version + 状态） |
| **Skill Binding** | 项目级绑定：`project.config.skill = { packId, version }` |
| **Builtin Skill** | 平台预装、只读（如 `web-video-presentation@1.2.2`） |
| **Custom Skill** | 租户上传、经校验后可用 |

---

## 3. Skill Pack 包结构

### 3.1 目录规范

```
my-custom-skill/
├── skill.pack.json          # 必需：机器契约
├── SKILL.md                 # 推荐：给人 / Agent 读的方法论
├── manifest.json            # 可选：兼容 garden-skills 生态
├── prompts/
│   ├── content-plan.md      # Agent 阶段 prompt 模板（Handlebars）
│   └── chapter.md
├── checkpoints/
│   ├── plan.json
│   └── anchor.json
├── references/              # 方法论文档（L2、Agent 上下文）
├── templates/               # Vite/React 脚手架模板
├── themes/
│   └── my-theme/
│       ├── theme.json
│       └── tokens.css
├── scripts/
│   ├── scaffold.sh
│   └── post-scaffold.sh
└── assets/                  # 可选：默认占位图等
```

### 3.2 `skill.pack.json`（核心契约）

```json
{
  "$schema": "https://doc2video.local/schemas/skill-pack-v1.json",
  "id": "acme-sales-deck",
  "version": "1.0.0",
  "apiVersion": "doc2video.skill/v1",
  "displayName": "Acme 销售演示 Skill",
  "description": "把产品白皮书做成 16:9 销售录屏演示",
  "author": { "name": "Acme Corp", "email": "platform@acme.com" },
  "license": "proprietary",

  "pipelineProfile": "doc2video-presentation-v1",
  "compat": {
    "platform": ">=0.3.0",
    "agentRuntimes": ["cursor-local"]
  },

  "artifacts": {
    "layout": "doc2video-web-video/v1",
    "paths": {
      "article": "source/article.md",
      "script": "content/script.md",
      "outline": "content/outline.md",
      "presentationRoot": "presentation/",
      "chaptersRegistry": "presentation/src/registry/chapters.ts",
      "stepperHook": "presentation/src/hooks/useStepper.ts"
    }
  },

  "stages": {
    "CONTENT_PLAN": {
      "handler": "agent",
      "promptTemplate": "prompts/content-plan.md",
      "references": ["references/SCRIPT-STYLE.md", "references/OUTLINE-FORMAT.md"],
      "outputs": ["content/script.md", "content/outline.md"],
      "l1Gates": ["SCRIPT-STRUCT", "OUTLINE-STRUCT"],
      "l2Gates": ["SCRIPT-STYLE"]
    },
    "SCAFFOLD": {
      "handler": "shell",
      "entry": "scripts/scaffold.sh",
      "args": ["{{paths.presentationRoot}}", "--theme={{config.themeId}}"],
      "cwd": "{{workspace}}"
    },
    "CHAPTER_ANCHOR": {
      "handler": "agent",
      "promptTemplate": "prompts/chapter.md",
      "mode": "anchor",
      "forbiddenGlobs": ["presentation/src/registry/**", "presentation/src/App.tsx"]
    },
    "CHAPTER_BATCH": {
      "handler": "agent",
      "promptTemplate": "prompts/chapter.md",
      "mode": "single",
      "forbiddenGlobs": ["presentation/src/registry/**"]
    },
    "CHAPTER_REGISTRY": {
      "handler": "platform",
      "delegate": "registry-merge-v1"
    },
    "VALIDATE": {
      "handler": "compose",
      "steps": [
        { "shell": "npm ci", "cwd": "{{paths.presentationRoot}}" },
        { "shell": "npx tsc --noEmit", "cwd": "{{paths.presentationRoot}}" },
        { "shell": "npm run build", "cwd": "{{paths.presentationRoot}}" }
      ]
    }
  },

  "checkpoints": {
    "plan": { "template": "checkpoints/plan.json" },
    "chapter_anchor": { "template": "checkpoints/anchor.json" }
  },

  "themes": {
    "dir": "themes",
    "default": "my-theme"
  },

  "limits": {
    "default": { "maxChapters": 8, "maxTotalSteps": 80 }
  },

  "permissions": {
    "networkEgress": false,
    "maxPackSizeMb": 50,
    "allowShell": true,
    "allowedShellPaths": ["scripts/**"]
  }
}
```

### 3.3 `apiVersion` 与 Layout

| `artifacts.layout` | 含义 |
|--------------------|------|
| `doc2video-web-video/v1` | 标准演示流水线（script/outline/presentation） |
| `doc2video-article/v1` | 未来：仅产出 HTML 文章（beautiful-article 类） |

平台只实现已注册的 layout；未知 layout → 上传校验失败。

**limits 生效**：`effectiveLimits = min(project.limits, pack.limits.default)`（PRD §4.11）。

**l1GateRefs**：Pack 仅声明 gate id；实现在 `packages/validation`，Pack 不得自定义阻塞逻辑。

---

## 3.4 内置 Pack 落地

首个 builtin：`web-video-presentation@1.2.2`

| 文件 | 路径 |
|------|------|
| 契约 | [`.claude/skills/web-video-presentation/skill.pack.json`](../../.claude/skills/web-video-presentation/skill.pack.json) |
| Prompts | `prompts/content-plan.md`, `prompts/chapter.md` |
| Checkpoints | `checkpoints/plan.json`, `anchor.json`, `audio.json` |

平台 `SKILLS_BUILTIN_DIR` 挂载该目录（或 `doc2video-platform/skills/builtin/` 同步副本）。

---

## 4. 生命周期

```mermaid
stateDiagram-v2
    [*] --> uploaded
    uploaded --> validating : POST /skills/upload
    validating --> rejected : 校验失败
    validating --> staged : 校验通过
    staged --> published : 管理员发布
    staged --> discarded : 删除
    published --> deprecated : 新版本发布 / 手动下线
    published --> disabled : 租户禁用
    disabled --> published : 重新启用
    deprecated --> [*]
```

| 状态 | 说明 | 可用于新项目 |
|------|------|--------------|
| `uploaded` | 刚上传，未校验 | ✗ |
| `validating` | 校验中 | ✗ |
| `rejected` | 含错误报告 | ✗ |
| `staged` | 校验通过，待发布 | 仅管理员测试 |
| `published` | 租户可见 | ✓ |
| `disabled` | 租户手动禁用 | ✗ |
| `deprecated` | 旧版本，已存在项目可继续 pin | 仅旧项目 |

---

## 5. 上传与校验

### 5.1 上传 API

**POST `/api/v1/skills/upload`**

- `Content-Type: multipart/form-data`
- Fields：`file`（zip，≤50MB）、`publish`（boolean，默认 false）

**POST `/api/v1/skills/install-from-git`**（v1.1）

```json
{ "url": "https://github.com/acme/my-skill", "ref": "v1.0.0" }
```

### 5.2 校验流水线（Pack Validator）

上传后异步 job，**未通过不得进入 Registry**：

| 步骤 | 检查 |
|------|------|
| V1 包结构 | 含 `skill.pack.json`；无 `..` 路径；zip slip 防护 |
| V2 Schema | JSON Schema 校验 `skill.pack.json` |
| V3 安全扫描 | 无 `.env`、密钥模式；`scripts/` 无 `curl \| bash` 等黑名单 |
| V4 静态分析 | `forbiddenGlobs` 合法；引用的 `promptTemplate` / `references` 存在 |
| V5 试跑 scaffold | 空 workspace 执行 `SCAFFOLD`（可选 MVP-B） |
| V6 签名 | 企业版：GPG / 平台证书验签 |

校验报告写入 `skill_installations.validation_report`（JSON）。

### 5.3 存储布局

```
s3://{bucket}/skills/
├── builtin/
│   └── web-video-presentation/1.2.2/...
└── tenants/{tenantId}/
    └── acme-sales-deck/1.0.0/
        ├── pack.zip
        ├── extracted/...
        └── validation-report.json
```

运行时 **只读 mount `extracted/`**，不执行 zip 内任意路径。

---

## 6. Skill Registry

### 6.1 数据模型

```sql
CREATE TABLE skill_installations (
  id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL,
  pack_id TEXT NOT NULL,
  version TEXT NOT NULL,
  display_name TEXT NOT NULL,
  status TEXT NOT NULL,  -- staged | published | disabled | deprecated
  source TEXT NOT NULL,  -- builtin | upload | git
  storage_key TEXT NOT NULL,
  manifest JSONB NOT NULL,
  validation_report JSONB,
  installed_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, pack_id, version)
);

CREATE TABLE skill_bindings (
  project_id UUID PRIMARY KEY REFERENCES projects(id),
  installation_id UUID NOT NULL REFERENCES skill_installations(id),
  pinned_version TEXT NOT NULL,
  config_overrides JSONB DEFAULT '{}'
);
```

### 6.2 Registry API

| Method | Path | 说明 |
|--------|------|------|
| GET | `/skills` | 列表（builtin + 本租户 published） |
| GET | `/skills/:packId` | 详情 + 版本列表 |
| GET | `/skills/:packId/versions/:version` | manifest + 校验报告 |
| POST | `/skills/upload` | 上传 |
| POST | `/skills/:packId/versions/:version/publish` | 发布（admin） |
| POST | `/skills/:packId/versions/:version/disable` | 禁用 |
| DELETE | `/skills/:packId/versions/:version` | 删除（无绑定项目时） |
| GET | `/skills/:packId/themes` | 主题列表（Plan 审核用） |

### 6.3 项目绑定

创建项目：

```json
POST /projects
{
  "title": "Q3 产品讲解",
  "skill": {
    "packId": "acme-sales-deck",
    "version": "1.0.0"
  }
}
```

- 未指定 `version` → 使用该 pack 最新 `published` 版本
- 项目创建后 **pin 版本**；Skill 升级不影响进行中的项目
- 管理员可「迁移项目 Skill 版本」（触发失效图重跑）

---

## 7. Skill Runtime（使用侧）

Orchestrator 不直接读 Skill 目录，统一经 Runtime：

```typescript
// packages/skill-runtime/src/index.ts
export class SkillRuntime {
  constructor(
    private installation: SkillInstallation,
    private workspaceRoot: string,
  ) {}

  getManifest(): SkillPackManifest {
    return this.installation.manifest;
  }

  getArtifactPaths(): ArtifactPaths {
    return this.installation.manifest.artifacts.paths;
  }

  async executeStage(stageId: StageId, ctx: StageContext): Promise<StageResult> {
    const stage = this.installation.manifest.stages[stageId];
    if (!stage) throw new SkillStageNotDefinedError(stageId);

    switch (stage.handler) {
      case "agent":
        return this.agentRunner.run(this.buildAgentJob(stage, ctx));
      case "shell":
        return this.shellRunner.run(this.renderShell(stage, ctx));
      case "compose":
        return this.shellRunner.runSteps(stage.steps, ctx);
      case "platform":
        return this.platformDelegates.run(stage.delegate, ctx);
      default:
        throw new UnsupportedHandlerError(stage.handler);
    }
  }

  listThemes(): ThemeMeta[] {
    return scanThemes(join(this.installation.extractedPath, this.manifest.themes.dir));
  }

  loadCheckpoint(kind: ReviewKind): CheckpointTemplate {
    const t = this.manifest.checkpoints[kind];
    return readJson(join(this.installation.extractedPath, t.template));
  }
}
```

**Agent 调用**（Cursor SDK）：

```typescript
await Agent.create({ cwd: workspace, model }, { apiKey })
  .stream(renderPrompt(pack, stage, ctx), {
    skills: [installation.extractedPath],
  });
```

自定义 Skill 与内置 Skill **调用路径完全一致**。

---

## 8. 管理控制台

### 8.1 Skill 库页面 `/admin/skills`

| 区域 | 功能 |
|------|------|
| 内置 Skill | 只读卡片；版本、描述、「用于新项目」 |
| 自定义 Skill | 上传按钮、版本表、状态徽章 |
| 操作 | 发布 / 禁用 / 下载 pack / 查看校验报告 |

### 8.2 上传向导

1. 拖放 zip  
2. 实时校验进度（V1–V6）  
3. 失败 → 可下载报告 + 修复指引  
4. 成功 → 预览 manifest、主题缩略图、试跑「空 scaffold」  
5. 发布到租户 / 仅 staging 测试  

### 8.3 项目创建器

- Skill 下拉：按 `displayName` + `packId@version`
- 选中后展示：`limits`、`pipelineProfile`、主题预览
- 高级：覆盖 `config.agent.model`（不换 Skill）

### 8.4 审计

| 事件 | 记录 |
|------|------|
| `skill.uploaded` | 谁、文件名、大小 |
| `skill.published` | 谁、packId@version |
| `skill.project_bound` | 项目 id |
| `skill.stage_executed` | stageId、installation id |

---

## 9. 安全：不可信自定义 Skill

自定义 Skill 视同 **不可信代码**：

| 威胁 | 缓解 |
|------|------|
| zip slip / 路径穿越 | 解压白名单；拒绝 `..` |
| 恶意 shell | 仅允许 `permissions.allowedShellPaths`；沙箱容器内执行 |
| 窃取密钥 | Worker 环境变量与 pack 隔离；pack 内禁止读 `/proc` |
| 外网 exfil | `networkEgress: false` 默认；Agent cloud 时 egress 策略 |
| 资源耗尽 | pack 大小上限；scaffold 超时 5min |
| 供应链 | 企业版验签；builtin 与 custom 分桶 |

**原则**：自定义 Skill 的 `scripts/` 只在 **Worker 沙箱**跑，不在 API 进程跑；Agent 的 `cwd` 仅限项目 workspace。

---

## 10. 自定义 Skill 开发指南（给作者）

### 10.1 最快路径：Fork 官方 Pack

```bash
# 从内置 skill 导出模板
doc2video skill export web-video-presentation --out ./my-skill

# 改 id / version / themes / prompts
vim my-skill/skill.pack.json

# 本地校验
doc2video skill validate ./my-skill

# 打包上传
doc2video skill pack ./my-skill -o my-skill-1.0.0.zip
```

### 10.2 最小可运行 Pack

必需：

- `skill.pack.json`（`pipelineProfile` + `artifacts` + 至少 `CONTENT_PLAN` / `SCAFFOLD` / `CHAPTER_*` / `VALIDATE`）
- `prompts/content-plan.md`、`prompts/chapter.md`
- `scripts/scaffold.sh`（或复用官方脚本并 `--theme`）
- 至少 1 个 `themes/*/theme.json`

可选：

- 覆盖 `checkpoints/*.json` 定制审核清单
- 覆盖 `references/*` 定制口播/大纲规范

### 10.3 不要做的事

- 不要在 pack 里放 API Key
- 不要让 Agent 改 `chapters.ts`（交给平台 `CHAPTER_REGISTRY`）
- 不要声明平台未实现的 `handler` 或 `layout`
- 不要在 prompt 里要求删除审核检查点

### 10.4 Prompt 模板变量

| 变量 | 说明 |
|------|------|
| `{{workspace}}` | 项目根路径 |
| `{{paths.*}}` | artifact 路径 |
| `{{chapter.*}}` | 当前章 ordinal/id/slug/folderName |
| `{{config.themeId}}` | Plan 选定主题 |
| `{{limits.*}}` | 项目规模限制 |
| `{{references}}` | 自动注入的 reference 文件列表 |

---

## 11. 与现有 `manifest.json` 的关系

[garden-skills](https://github.com/ConardLi/garden-skills) 的 `manifest.json` 面向 **IDE Agent 发现**；`skill.pack.json` 面向 **平台编排**。

| 字段 | manifest.json | skill.pack.json |
|------|---------------|-----------------|
| 受众 | Cursor / Claude Code | Doc2Video 平台 |
| 内容 | name, description, compat | stages, artifacts, checkpoints |
| 关系 | 可并存；`id` 建议一致 |

上传时：若有 `manifest.json` 无 `skill.pack.json`，Validator 可尝试 **自动迁移**（仅官方兼容 layout，MVP 不做）。

---

## 12. 内置 Skill 与多 Skill 共存

| 类型 | pack_id | 安装方式 |
|------|---------|----------|
| 内置 | `web-video-presentation` | 镜像预置 `skills/builtin/` |
| 租户自定义 | 任意（`^[a-z0-9-]+$`） | 上传 |
| 市场（远期） | 第三方 | 订阅安装 |

同一租户可安装多个 Pack；**一个项目只绑定一个 Pack**。未来可考虑「组合 Profile」（ingest 用 A，render 用 B）—— MVP 不做。

---

## 13. 实施分期

| 阶段 | 能力 |
|------|------|
| **M1** | `skill.pack.json` schema；`SkillRuntime` 读 builtin path |
| **M2** | `skill_installations` 表；上传 + V1–V4 校验 |
| **M3** | 项目 `skill` 绑定；Orchestrator 全走 Runtime |
| **M4** | 管理台 Skill 库 + 上传向导 |
| **M5** | V5 scaffold 试跑；主题 API |
| **v1.1** | git install；企业验签；Skill 版本迁移工具 |

---

## 14. 附录：官方 `web-video-presentation` 迁移清单

将现有 Skill 变为第一个 builtin Pack：

1. 新增 `skill.pack.json`（从本文 §3.2 生成）
2. 从 `SKILL.md` 抽出 `prompts/content-plan.md`、`prompts/chapter.md`
3. 从 Checkpoint 模板抽出 `checkpoints/plan.json`、`anchor.json`
4. `references/` 保持不动
5. 平台 `skills/builtin/web-video-presentation/1.2.2/` 指向该目录
6. 回归：金路径 fixture 绑定 `packId=web-video-presentation@1.2.2`

---

## 15. 附录：`skill-pack-v1` JSON Schema 摘要

```json
{
  "$id": "https://doc2video.local/schemas/skill-pack-v1.json",
  "type": "object",
  "required": ["id", "version", "apiVersion", "pipelineProfile", "artifacts", "stages"],
  "properties": {
    "id": { "type": "string", "pattern": "^[a-z0-9][a-z0-9-]{1,63}$" },
    "version": { "type": "string", "pattern": "^\\d+\\.\\d+\\.\\d+$" },
    "apiVersion": { "const": "doc2video.skill/v1" },
    "pipelineProfile": { "type": "string" },
    "artifacts": {
      "type": "object",
      "required": ["layout", "paths"],
      "properties": {
        "layout": { "enum": ["doc2video-web-video/v1"] }
      }
    },
    "stages": {
      "type": "object",
      "additionalProperties": {
        "type": "object",
        "required": ["handler"],
        "properties": {
          "handler": { "enum": ["agent", "shell", "compose", "platform"] }
        }
      }
    }
  }
}
```

完整 schema 文件建议落地：`packages/shared/schemas/skill-pack-v1.json`。
