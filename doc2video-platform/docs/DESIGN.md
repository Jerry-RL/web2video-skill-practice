# Doc2Video 详细设计文档

| 字段 | 内容 |
|------|------|
| 版本 | v0.4 |
| 状态 | Ready for MVP-A |
| 更新日期 | 2026-06-16 |
| 关联 PRD | [PRD.md](./PRD.md)（v0.3） |

---

## 目录

1. [设计目标与原则](#1-设计目标与原则)
2. [系统架构](#2-系统架构)
3. [领域模型](#3-领域模型)
4. [项目工作区与产物存储](#4-项目工作区与产物存储)
5. [流水线状态机](#5-流水线状态机)
6. [核心服务设计](#6-核心服务设计)
7. [CHAPTER_REGISTRY 合并器](#7-chapter_registry-合并器)
8. [校验子系统 L1 / L2](#8-校验子系统-l1--l2)
9. [Worker 设计](#9-worker-设计)
10. [Sandbox 预览子系统](#10-sandbox-预览子系统)
11. [任务队列与并发](#11-任务队列与并发)
12. [API 设计](#12-api-设计)
13. [前端设计](#13-前端设计)
14. [数据模型](#14-数据模型)
15. [可观测性](#15-可观测性)
16. [配置、配额与部署](#16-配置配额与部署)
17. [安全](#17-安全)
18. [错误码](#18-错误码)
19. [关键时序](#19-关键时序)
20. [测试策略](#20-测试策略)
21. [实施里程碑](#21-实施里程碑)
22. [附录](#22-附录)

---

## 1. 设计目标与原则

### 1.1 设计目标

1. **编排优先**：Skill Phase / Checkpoint → 可持久化状态机，不依赖聊天上下文。
2. **产物即 API**：`article.md`、`script.md`、`outline.md`、`presentation/**` 版本化、可 diff、可部分重跑。
3. **审核嵌入流水线**：`AWAITING_REVIEW` 是一等状态，非外挂工单。
4. **Sandbox 一等公民**：预览与产物版本绑定；审核不依赖用户本机。
5. **可观测默认开启**：Agent Run、构建、检查点事件可回放。
6. **Skill 可插拔**：Skill Pack 上传、Registry、Runtime 调度，详见 [SKILL-PACK.md](./SKILL-PACK.md)。

### 1.2 架构原则

| 原则 | 说明 |
|------|------|
| **单写者** | 每个 Stage 只有一个 Worker 类型写入对应 Artifact；人工编辑走 `MANUAL_EDIT` 版本 |
| **先 L1 后人审** | 机器硬门禁不过不进入人工审核队列 |
| **失效最小化** | 按依赖图部分失效，避免全量重跑 |
| **Skill 不 fork** | Agent 调用现有 Skill + scaffold，平台不复制 CHAPTER-CRAFT 逻辑 |
| **MVP 可降级** | MVP-B 可缺 URL 深链、Audio、多租户，但状态机与 Artifact 模型一次到位 |

### 1.3 与 PRD 的映射

| PRD 章节 | 本文档章节 |
|----------|------------|
| §1.5 交付定义 | §4、§12.6 DELIVER |
| §1.6 规模限制 | §3.2、`ProjectLimits`、§8 L1 |
| §1.7 部署模式 | §2.4、§16 |
| §4.4 L1/L2 | §8 |
| §5 审核点 | §6.3、§5.4 |
| F-PL-09 REGISTRY | §7 |

---

## 2. 系统架构

### 2.1 逻辑架构

```mermaid
flowchart TB
    subgraph Client["Web Console (React) — MVP-B"]
        UP[上传 / 项目管理]
        RV[审核工作台]
        PV[Sandbox 预览]
        TL[时间线 / 日志]
    end

    subgraph CLI["CLI / HTTP — MVP-A"]
        CL[doc2video CLI]
    end

    subgraph Gateway["API Gateway (Express)"]
        AUTH[JWT Auth]
        API[REST + SSE]
    end

    subgraph Core["Core Services"]
        ORCH[Pipeline Orchestrator]
        ART[Artifact Service]
        REV[Review Service]
        VAL[Validation Service]
        NT[Notification Service]
        QTA[Quota Service]
    end

    subgraph Workers["Async Workers (BullMQ)"]
        ING[worker-ingest]
        AGT[worker-agent]
        SCF[worker-scaffold]
        REG[worker-registry]
        BLD[worker-build]
        SND[worker-audio — v1.1]
        DL[worker-deliver]
    end

    subgraph Sandbox["Sandbox Runtime"]
        SBX[sandbox-manager]
        GW[Sandbox Gateway]
    end

    subgraph Data["Data Plane"]
        PG[(PostgreSQL)]
        RD[(Redis)]
        S3[(Object Storage)]
    end

    Client --> Gateway
    CLI --> Gateway
    Gateway --> Core
    ORCH --> Workers
    ORCH --> SBX
    Core --> PG
    Core --> RD
    ART --> S3
    Workers --> ART
    SBX --> GW
    SBX --> S3
```

### 2.2 技术选型

| 层级 | 选型 | 理由 |
|------|------|------|
| API | Node.js 20 + Express + TypeScript | 与 `presentation` 工具链一致 |
| 前端 | React 19 + Vite + Tailwind | 管理台 |
| 主库 | PostgreSQL 16 | 关系型流水线模型 |
| 队列 | Redis 7 + BullMQ | Stage 任务、SSE fan-out、Sandbox 锁 |
| 对象存储 | MinIO / S3 | Artifact 与日志 |
| Agent | Cursor SDK `local`（MVP-A） | 复用 Skill |
| Sandbox | Docker + Traefik v3 | 每项目容器化 Vite |
| 校验 | `packages/validation` 纯 TS | 可单测、可 CI |
| 日志 | pino + JSON | `traceId` 贯穿 |

### 2.3 Monorepo 结构

```
doc2video-platform/
├── packages/
│   ├── shared/              # 类型、状态机、错误码、Stage 图
│   ├── validation/          # L1/L2 规则
│   ├── api/                 # Express + Orchestrator + Services
│   ├── web/                 # React 控制台（MVP-B）
│   ├── cli/                 # doc2video 命令（MVP-A）
│   ├── worker-ingest/
│   ├── worker-agent/
│   ├── worker-scaffold/
│   ├── worker-registry/     # CHAPTER_REGISTRY
│   ├── worker-build/
│   ├── worker-audio/        # v1.1
│   ├── worker-deliver/
│   └── sandbox-manager/
├── skills/                  # web-video-presentation @ pinned tag
└── infra/docker-compose.yml
```

### 2.4 MVP-A / MVP-B 组件范围

| 组件 | MVP-A | MVP-B |
|------|-------|-------|
| `packages/shared` + `validation` | ✓ | ✓ |
| `api` + Orchestrator | ✓ REST | ✓ REST + SSE |
| `cli` | ✓ | 可选 |
| `web` | — | ✓ |
| `worker-*`（除 audio） | ✓ | ✓ |
| `sandbox-manager` | 单项目 | 3 并发 + Gateway |
| JWT 多用户 | 固定 admin | 单租户多用户预留 |
| 通知 | 日志 | 站内 + Webhook |

---

## 3. 领域模型

### 3.1 ER 图

```mermaid
erDiagram
    Tenant ||--o{ User : has
    User ||--o{ Project : creates
    Project ||--o{ PipelineRun : has
    PipelineRun ||--o{ StageRun : contains
    StageRun ||--o{ ArtifactVersion : produces
    StageRun ||--o{ AgentRun : may_have
    StageRun ||--o| Review : may_block
    Review ||--o{ ReviewDecision : records
    Project ||--o{ SandboxInstance : has
    Project ||--o{ Notification : receives
    PipelineRun ||--o{ Event : emits
    ArtifactVersion ||--o{ ArtifactVersion : parent
```

### 3.2 Project

```typescript
type InputType = "document" | "script_only";

interface ProjectLimits {
  maxChars: number;      // default 15000
  maxChapters: number;   // default 5
  maxTotalSteps: number; // default 60
  maxStepsPerChapter: number; // default 20
}

interface Project {
  id: string;
  tenantId: string;
  title: string;
  locale: "zh-CN" | "en-US";
  inputType: InputType;
  aspectRatio: "16:9";
  status: ProjectStatus;
  limits: ProjectLimits;
  config: ProjectConfig;   // §16.1
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

type ProjectStatus =
  | "draft"
  | "ingesting"
  | "awaiting_source_review"
  | "content_plan"
  | "awaiting_plan_review"
  | "scaffolding"
  | "chapter_anchor"
  | "awaiting_anchor_review"
  | "chapter_batch"
  | "awaiting_chapter_review"
  | "chapter_registry"
  | "audio_review"       // v1.1
  | "audio_synth"        // v1.1
  | "validating"
  | "delivered"
  | "failed"
  | "archived"
  | "cancelled";
```

`Project.status` 由 Orchestrator 根据当前 `PipelineRun.currentStage` 派生写入，便于列表查询。

### 3.3 PipelineRun / StageRun

```typescript
interface PipelineRun {
  id: string;
  projectId: string;
  version: number;           // 每次 invalidate 新开 run 或 bump
  currentStage: StageId;
  status: "running" | "blocked" | "completed" | "failed" | "cancelled";
  config: ProjectConfig;     // 快照
  chapterProgress: ChapterProgress[];
  traceId: string;
  startedAt: Date;
  finishedAt?: Date;
}

interface ChapterProgress {
  chapterId: string;
  ordinal: number;           // 1-based，对齐 outline
  slug: string;              // e.g. coldopen
  folderName: string;        // e.g. 01-coldopen
  status: "pending" | "generating" | "awaiting_review" | "approved" | "failed";
  stageRunId?: string;
  artifactVersionId?: string;
}

interface StageRun {
  id: string;
  pipelineRunId: string;
  stageId: StageId;
  status: "queued" | "running" | "succeeded" | "failed" | "cancelled";
  attempt: number;
  workerId?: string;
  error?: StageError;
  startedAt?: Date;
  finishedAt?: Date;
}
```

### 3.4 ArtifactVersion

```typescript
type ArtifactType =
  | "SOURCE_UPLOAD"
  | "ARTICLE"
  | "EXTRACTION_NOTES"
  | "SCRIPT"
  | "OUTLINE"
  | "THEME_MANIFEST"
  | "PRESENTATION_TREE"
  | "CHAPTER_BUNDLE"
  | "CHAPTERS_REGISTRY"
  | "AUDIO_SEGMENTS"
  | "AUDIO_FILE"
  | "BUILD_REPORT"
  | "VALIDATION_REPORT"
  | "DELIVERY_BUNDLE";

type ArtifactSource = "stage" | "manual_edit" | "system";

interface ArtifactVersion {
  id: string;
  projectId: string;
  stageRunId?: string;
  type: ArtifactType;
  logicalPath: string;       // e.g. content/script.md
  storageKey: string;        // S3: tenants/{tid}/projects/{pid}/...
  contentHash: string;
  parentVersionId?: string;
  source: ArtifactSource;
  metadata: Record<string, unknown>;
  createdAt: Date;
}
```

### 3.5 Review

```typescript
type ReviewKind = "source" | "plan" | "chapter_anchor" | "chapter" | "audio" | "delivery";

interface Review {
  id: string;
  pipelineRunId: string;
  stageRunId: string;
  kind: ReviewKind;
  status: "pending" | "approved" | "rejected" | "expired";
  chapterId?: string;
  checklist: ChecklistItem[];
  l2ReportId?: string;       // 关联 VALIDATION_REPORT
  dueAt?: Date;
  createdAt: Date;
}

interface ReviewDecision {
  id: string;
  reviewId: string;
  userId: string;
  decision: "approve" | "reject" | "request_changes";
  comment?: string;
  payload?: ReviewDecisionPayload;
  createdAt: Date;
}

interface ReviewDecisionPayload {
  planSelections?: PlanSelections;
  rejectTargets?: RejectTarget[];  // 分项驳回
  chapterId?: string;
  invalidateFrom?: StageId;
  editedArtifactIds?: string[];
}
```

---

## 4. 项目工作区与产物存储

### 4.1 逻辑目录布局

每个项目在对象存储与 Sandbox 本地卷使用**同一布局**：

```
tenants/{tenantId}/projects/{projectId}/
├── uploads/                    # SOURCE_UPLOAD
│   └── original.pdf
├── source/
│   ├── article.md              # ARTICLE（script_only 时可选空）
│   └── extraction-notes.md
├── content/
│   ├── script.md
│   ├── outline.md
│   └── theme.json              # Plan 选定主题快照
├── presentation/               # SCAFFOLD 起完整 Vite 树
│   ├── package.json
│   ├── src/
│   │   ├── registry/chapters.ts
│   │   ├── hooks/useStepper.ts
│   │   └── chapters/
│   │       ├── 01-{slug}/
│   │       │   ├── {Component}.tsx
│   │       │   ├── {Component}.css
│   │       │   └── narrations.ts
│   │       └── ...
│   ├── audio-segments.json
│   └── public/audio/...
├── reports/
│   ├── validation-{stageRunId}.json
│   └── build.json
└── delivery/
    └── bundle-{version}.zip
```

### 4.2 Artifact Service 职责

```typescript
interface ArtifactService {
  /** 将工作区路径或内存内容写入 S3，注册 ArtifactVersion */
  commit(params: CommitParams): Promise<ArtifactVersion[]>;

  /** 解析项目当前 head（每 logicalPath 取最新版本） */
  resolveHead(projectId: string): Promise<WorkspaceManifest>;

  /** 将 head 物化到本地路径（Worker / Sandbox 用） */
  materialize(projectId: string, targetDir: string): Promise<void>;

  /** 人工编辑 script/outline */
  manualEdit(params: ManualEditParams): Promise<ArtifactVersion>;

  /** 两版本 unified diff */
  diff(v1: string, v2: string): Promise<string>;

  /** 打包 delivery zip */
  buildDeliveryBundle(projectId: string): Promise<ArtifactVersion>;
}
```

**版本策略**：

- Stage 成功 → `source: "stage"`，`parentVersionId` 指向上次同 `logicalPath` 版本。
- 用户编辑 → `source: "manual_edit"`，触发 Orchestrator `invalidateFrom`。
- `CHAPTER_BUNDLE` 按章存储 metadata：`{ chapterId, slug, folderName }`。

### 4.3 工作区同步流程

```mermaid
sequenceDiagram
    participant W as Worker
    participant A as ArtifactService
    participant S3 as Object Storage
    participant SBX as Sandbox Manager

    W->>A: materialize(projectId, /tmp/ws)
    W->>W: 执行 ingest/agent/build...
    W->>A: commit(stageRunId, changed paths)
    A->>S3: put objects
    A-->>W: artifactVersionIds
    W->>SBX: notify artifact.committed
    SBX->>SBX: rsync S3 → container volume
    SBX->>SBX: Vite HMR / restart
```

---

## 5. 流水线状态机

### 5.1 Stage 全表

| Stage ID | Worker | 类型 | 下一 Stage（成功） | 人工门禁 |
|----------|--------|------|-------------------|----------|
| `INGEST` | ingest | auto | `CONTENT_PLAN` 或 `REVIEW_SOURCE` | 低置信 → source review |
| `REVIEW_SOURCE` | — | human | `CONTENT_PLAN` | 是 |
| `CONTENT_PLAN` | agent | auto | `REVIEW_PLAN` | — |
| `REVIEW_PLAN` | — | human | `SCAFFOLD` | 是 |
| `SCAFFOLD` | scaffold | auto | `CHAPTER_ANCHOR` | — |
| `CHAPTER_ANCHOR` | agent | auto | `REVIEW_ANCHOR` | — |
| `REVIEW_ANCHOR` | — | human | `CHAPTER_BATCH`¹ | 是 |
| `CHAPTER_BATCH` | agent | auto | `REVIEW_CHAPTER`² | — |
| `REVIEW_CHAPTER` | — | human | `CHAPTER_BATCH`³ / `CHAPTER_REGISTRY` | 是 |
| `CHAPTER_REGISTRY` | registry | auto | `VALIDATE`⁴ | L1 only |
| `AUDIO_PREP` | build | auto | `REVIEW_AUDIO` | v1.1 |
| `REVIEW_AUDIO` | — | human | `AUDIO_SYNTH` / `VALIDATE` | v1.1 |
| `AUDIO_SYNTH` | audio | auto | `VALIDATE` | v1.1 |
| `VALIDATE` | build | auto | `DELIVER` | — |
| `DELIVER` | deliver | auto | —（completed） | 可选 delivery review |

¹ 若仅 1 章（outline 只有一章），`REVIEW_ANCHOR` 通过后直接 `CHAPTER_REGISTRY`。  
² 每章一次 agent job；MVP 逐章顺序执行。  
³ 驳回单章 → 仅重跑该章 `CHAPTER_BATCH(chapterId)`。  
⁴ MVP-B 跳过 Audio；v1.1 走 `AUDIO_PREP`。

### 5.2 完整状态图

```mermaid
stateDiagram-v2
    [*] --> INGEST
    INGEST --> REVIEW_SOURCE : low_confidence
    INGEST --> CONTENT_PLAN : ok
    REVIEW_SOURCE --> CONTENT_PLAN : approve
    REVIEW_SOURCE --> INGEST : reject
    CONTENT_PLAN --> REVIEW_PLAN
    REVIEW_PLAN --> CONTENT_PLAN : reject script/plan
    REVIEW_PLAN --> SCAFFOLD : approve
    SCAFFOLD --> CHAPTER_ANCHOR
    CHAPTER_ANCHOR --> REVIEW_ANCHOR
    REVIEW_ANCHOR --> CHAPTER_ANCHOR : reject
    REVIEW_ANCHOR --> CHAPTER_BATCH : approve multi
    REVIEW_ANCHOR --> CHAPTER_REGISTRY : approve single
    CHAPTER_BATCH --> REVIEW_CHAPTER
    REVIEW_CHAPTER --> CHAPTER_BATCH : reject chapter
    REVIEW_CHAPTER --> CHAPTER_REGISTRY : all approved
    CHAPTER_REGISTRY --> VALIDATE
    VALIDATE --> DELIVER
    DELIVER --> [*]
```

### 5.3 Orchestrator 核心逻辑

```typescript
// packages/shared/src/stage-graph.ts
export const STAGE_GRAPH: Record<StageId, StageDef> = { /* ... */ };

// packages/api/src/orchestrator/advance.ts
export async function advancePipeline(runId: string): Promise<void> {
  const run = await repo.pipelineRun.get(runId);
  if (run.status === "cancelled" || run.status === "completed") return;

  const def = STAGE_GRAPH[run.currentStage];

  if (def.type === "human") {
    await reviewService.ensurePending(run, def.reviewKind!);
    await repo.pipelineRun.update(runId, { status: "blocked" });
    await events.emit("review.created", { runId, kind: def.reviewKind });
    await notificationService.notifyReviewPending(run);
    return;
  }

  const quota = await quotaService.check(run.projectId, def.stageId);
  if (!quota.ok) throw new QuotaExceededError(quota.reason);

  const stageRun = await repo.stageRun.create({ pipelineRunId: runId, stageId: def.stageId });
  await queue.add(def.jobName, { stageRunId: stageRun.id, traceId: run.traceId });

  await repo.pipelineRun.update(runId, { status: "running" });
  await events.emit("stage.queued", { runId, stageRunId: stageRun.id, stageId: def.stageId });
}

export async function onStageCompleted(stageRunId: string, result: StageResult): Promise<void> {
  const stageRun = await repo.stageRun.get(stageRunId);
  const run = await repo.pipelineRun.get(stageRun.pipelineRunId);

  const artifacts = await artifactService.commit({ stageRunId, files: result.files });
  const l1 = await validationService.runL1(stageRun.stageId, artifacts);
  if (!l1.pass) {
    await failStage(stageRun, l1);
    return;
  }
  const l2 = await validationService.runL2(stageRun.stageId, artifacts);
  if (l2.report) await artifactService.commitValidationReport(stageRunId, l2.report);

  await repo.stageRun.complete(stageRunId, "succeeded");
  const next = resolveNextStage(run, stageRun.stageId, result);
  await repo.pipelineRun.update(run.id, { currentStage: next, status: "running" });
  await events.emit("stage.completed", { runId: run.id, stageId: stageRun.stageId, next });

  if (stageRun.stageId === "CHAPTER_BATCH" && result.chapterId) {
    await updateChapterProgress(run.id, result.chapterId, "awaiting_review");
    await advancePipeline(run.id); // 进入 REVIEW_CHAPTER
    return;
  }

  await advancePipeline(run.id);
}

export async function onReviewDecision(decision: ReviewDecision): Promise<void> {
  const review = await repo.review.get(decision.reviewId);
  const run = await repo.pipelineRun.get(review.pipelineRunId);

  await repo.reviewDecision.insert(decision);
  await events.emit("review.decided", { reviewId: review.id, decision: decision.decision });

  if (decision.decision === "approve") {
    await repo.review.update(review.id, { status: "approved" });
    if (review.kind === "plan" && decision.payload?.planSelections) {
      await projectService.applyPlanSelections(run.projectId, decision.payload.planSelections);
    }
    const next = STAGE_GRAPH[run.currentStage].onApprove!;
    await repo.pipelineRun.update(run.id, { currentStage: next, status: "running" });
    await advancePipeline(run.id);
    return;
  }

  // reject / request_changes
  await repo.review.update(review.id, { status: "rejected" });
  const targets = decision.payload?.rejectTargets ?? defaultRejectTargets(review.kind);
  for (const t of targets) {
    await invalidationService.invalidate(run, t.invalidateFrom, t.scope);
  }
  await repo.pipelineRun.update(run.id, {
    currentStage: targets[0].jumpTo,
    status: "running",
  });
  await advancePipeline(run.id);
}
```

### 5.4 依赖失效图

| 变更事件 | `invalidateFrom` | 范围 |
|----------|------------------|------|
| `ARTICLE` 更新 | `CONTENT_PLAN` | 全部下游 |
| `SCRIPT` 手动编辑 | 用户选：`CONTENT_PLAN` 或 `CHAPTER_BATCH` | 全部章或指定章 |
| `OUTLINE` 手动编辑 | `CHAPTER_BATCH` | 全部章（或 UI 选指定章） |
| Plan 驳回「仅稿子」 | `CONTENT_PLAN` | script + outline |
| Plan 驳回「仅大纲」 | 无 auto stage | 仅标记章 pending |
| 主题变更 | `SCAFFOLD` | presentation 全树 |
| 单章驳回 | `CHAPTER_BATCH` | `chapterId` |
| `chapters.ts` 合并失败 | `CHAPTER_REGISTRY` | 重跑合并 |

### 5.5 分项驳回 → `RejectTarget`

```typescript
interface RejectTarget {
  area: "script" | "outline" | "theme" | "assets" | "dev_mode" | "chapter" | "source";
  jumpTo: StageId;
  invalidateFrom: StageId;
  scope?: { chapterId?: string };
}

// Plan 驳回：仅大纲，且尚未 SCAFFOLD
const rejectOutlineBeforeDev: RejectTarget = {
  area: "outline",
  jumpTo: "REVIEW_PLAN",
  invalidateFrom: "REVIEW_PLAN", // 无下游产物可失效，仅重审 Plan
};

// Plan 驳回：仅大纲，已进入章节开发
const rejectOutlineOnly: RejectTarget = {
  area: "outline",
  jumpTo: "REVIEW_PLAN",
  invalidateFrom: "CHAPTER_BATCH",
};
```

### 5.6 逐章子状态机（`chapterProgress` 驱动）

全局 `currentStage` 与章级进度**解耦**：章循环由 `PipelineRun.chapterProgress` + `chapterCursor` 驱动。

```typescript
interface ChapterLoopState {
  /** 当前正在生成或审核的章（1-based ordinal）；anchor 通过后从 2 开始，单章项目无此字段 */
  chapterCursor?: number;
  /** 由 outline 解析填充，顺序固定 */
  chapters: ChapterProgress[];
}

type ChapterProgressStatus =
  | "pending"
  | "generating"
  | "awaiting_review"
  | "approved"
  | "failed";
```

**状态转移**：

```mermaid
stateDiagram-v2
    state "REVIEW_ANCHOR 通过后" as entry
    entry --> CHAPTER_BATCH : totalChapters > 1
    entry --> CHAPTER_REGISTRY : totalChapters === 1

    state "章循环 (ordinal >= 2)" as loop
    CHAPTER_BATCH --> REVIEW_CHAPTER : L1 pass
    REVIEW_CHAPTER --> CHAPTER_BATCH : reject chapter N
    REVIEW_CHAPTER --> CHAPTER_BATCH : approve N, N < totalChapters
    REVIEW_CHAPTER --> CHAPTER_REGISTRY : approve N, N === totalChapters
```

**`resolveNextStage` 规则**：

| 当前 | 事件 | `currentStage` 下一值 | `chapterProgress` 变更 |
|------|------|----------------------|------------------------|
| `REVIEW_ANCHOR` | approve, 1 章 | `CHAPTER_REGISTRY` | ch[0]=approved |
| `REVIEW_ANCHOR` | approve, N>1 章 | `CHAPTER_BATCH` | ch[0]=approved; cursor=2 |
| `CHAPTER_BATCH` | success | `REVIEW_CHAPTER` | ch[i]=awaiting_review |
| `REVIEW_CHAPTER` | approve, 还有下一章 | `CHAPTER_BATCH` | ch[i]=approved; cursor++ |
| `REVIEW_CHAPTER` | approve, 最后一章 | `CHAPTER_REGISTRY` | ch[i]=approved |
| `REVIEW_CHAPTER` | reject | `CHAPTER_BATCH` | ch[i]=pending |

**Sandbox 半成品预览**（PRD §3.4）：

- `REVIEW_ANCHOR` 通过后：REGISTRY 前仅第 1 章可浏览；`postMessage` 限制 `chapter <= 0`
- 每章 `REVIEW_CHAPTER` 通过：临时 patch 本地 `chapters.ts`（仅含已批准章）供预览，**不落盘**；REGISTRY 后替换为正式文件

### 5.7 Orchestrator 并发与幂等

**问题**：`advancePipeline` 递归、SSE 重连、用户连点「通过」可能并发推进同一 `pipeline_run_id`。

**方案**：

```typescript
const LOCK_KEY = (runId: string) => `orch:lock:${runId}`;
const LOCK_TTL_MS = 120_000;

async function withPipelineLock<T>(runId: string, fn: () => Promise<T>): Promise<T> {
  const token = await redis.set(LOCK_KEY(runId), uuid(), "PX", LOCK_TTL_MS, "NX");
  if (!token) throw new PipelineBusyError(runId);
  try {
    return await fn();
  } finally {
    await redis.eval(UNLOCK_IF_OWNER, 1, LOCK_KEY(runId), token);
  }
}

// 所有 advance / onStageCompleted / onReviewDecision 入口：
export async function advancePipeline(runId: string) {
  return withPipelineLock(runId, () => advancePipelineInner(runId));
}
```

**`stage_run` 幂等**：

- BullMQ `jobId = ${stageId}:${stageRunId}`
- 仅允许 `queued → running → succeeded|failed`；禁止两个 `running` 同 stage
- Worker 启动时 `UPDATE ... WHERE status='queued'` 抢锁

**取消**（F-PM-07）：持锁内标记 `cancelled` → `agentRun.cancel()` → `queue.remove(jobId)` → 释放锁

---

## 6. 核心服务设计

### 6.1 Pipeline Orchestrator

- **单项目单活跃 Run**：新 `start` 或 `invalidate` 时，旧 run 标 `cancelled`（若仍在 running）。
- **幂等**：`stageRunId` + BullMQ `jobId` 防重复执行。
- **并发**：同项目 Stage 串行；`CHAPTER_BATCH` 逐章串行（MVP）；v1.1 并行多章多 job。
- **取消**：`POST /pipeline/cancel` → 标记 run + 尝试 `agentRun.cancel()` + 杀 Sandbox 构建。

### 6.2 Review Service

**Checkpoint Plan UI 数据聚合**：

```typescript
interface PlanReviewBundle {
  review: Review;
  script: { content: string; versionId: string; l1: L1Result; l2?: L2Report };
  outline: { content: string; versionId: string; parsed: ParsedOutline; l1: L1Result; l2?: L2Report };
  themes: ThemeOption[];          // 从 skills/themes 读
  recommendedThemes: string[];    // bestFor 匹配
  assetChecklist: AssetItem[];      // outline 末尾素材清单
  devModes: DevelopmentModeOption[];
  limits: ProjectLimits;
}
```

**第 1 章 / 章节审核 checklist 模板**（存 DB seed 或 JSON）：

```typescript
const ANCHOR_CHECKLIST: ChecklistItem[] = [
  { id: "theme_fit", label: "视觉气质符合所选主题", required: true },
  { id: "pacing", label: "节奏合理（步速/信息密度）", required: true },
  { id: "motion", label: "内容驱动动画到位", required: true },
  { id: "dual_source", label: "双源：画面含 article 细节", required: false, when: "inputType=document" },
  { id: "anti_ai", label: "反 AI 味（见 L2 报告）", required: false },
];
```

### 6.3 Notification Service

| 事件 | MVP-A | MVP-B |
|------|-------|-------|
| `review.created` | 日志 | 站内通知 + Webhook |
| `stage.failed` | 日志 | 站内 + Webhook |
| `agent.heartbeat` | SSE | SSE |
| 审核超时 72h | — | 提醒通知 |

```typescript
interface Notification {
  id: string;
  projectId: string;
  userId: string;
  type: string;
  payload: Record<string, unknown>;
  read: boolean;
  createdAt: Date;
}
```

### 6.4 Quota Service

```typescript
interface QuotaLimits {
  maxConcurrentSandboxes: number;   // default 3
  maxActiveProjects: number;        // default 5
  maxAgentMinutesPerDay: number;    // default 600
}

async function check(projectId: string, stageId: StageId): Promise<QuotaResult> {
  // Sandbox wake 计并发；agent stage 计分钟
}
```

---

## 7. CHAPTER_REGISTRY 合并器

Skill 并行模式下 subagent **不修改** `chapters.ts`；平台在全部章节 approved 后由 **`worker-registry`** 确定性生成。

### 7.1 输入

- `content/outline.md`（解析出章序、id、标题）
- 各章 `presentation/src/chapters/{NN}-{slug}/` 目录（含 `narrations.ts`、组件文件）
- 第 1 章 anchor 已 approved

### 7.2 输出

- `presentation/src/registry/chapters.ts`
- `presentation/src/hooks/useStepper.ts` 中 `STORAGE_KEY` bump

### 7.3 生成算法

```typescript
interface OutlineChapter {
  ordinal: number;       // 1-based
  id: string;            // slug: coldopen
  title: string;
  folderName: string;    // 01-coldopen
  componentName: string; // Coldopen — 从目录扫描 *.tsx
}

function generateChaptersTs(chapters: OutlineChapter[]): string {
  const imports = chapters.flatMap((ch) => [
    `import ${ch.componentName}Chapter from "../chapters/${ch.folderName}/${ch.componentName}";`,
    `import { narrations as ${camel(ch.id)}Narrations } from "../chapters/${ch.folderName}/narrations";`,
  ]);
  const entries = chapters.map(
    (ch) =>
      `  { id: "${ch.id}", title: "${escape(ch.title)}", narrations: ${camel(ch.id)}Narrations, Component: ${ch.componentName}Chapter },`,
  );
  return [
    `import type { ChapterDef } from "./types";`,
    ...imports,
    "",
    "export const CHAPTERS: ChapterDef[] = [",
    ...entries,
    "];",
    "",
  ].join("\n");
}

function bumpStorageKey(content: string): string {
  return content.replace(
    /STORAGE_KEY\s*=\s*"presentation-cursor-v(\d+)"/,
    (_, n) => `STORAGE_KEY = "presentation-cursor-v${Number(n) + 1}"`,
  );
}
```

### 7.4 校验（L1）

| 规则 | 说明 |
|------|------|
| `id` 唯一 | outline 与 registry 一致 |
| 文件夹存在 | 每章目录含 `narrations.ts` + 至少一个 `.tsx` |
| import 可解析 | 生成后 `tsc --noEmit` |
| 章序 | `CHAPTERS` 顺序 === outline 顺序 |
| step 总数 | ≤ `ProjectLimits.maxTotalSteps` |

### 7.5 与单章 Agent 的契约

单章 Agent prompt **硬约束**：

- 只写入 `presentation/src/chapters/{NN}-{slug}/`
- **禁止**修改 `registry/chapters.ts`、`App.tsx`
- 文件夹名 `NN` 由平台在 job payload 指定
- CSS 类前缀由平台分配（如 `.ch01-`）避免并行冲突（v1.1）

### 7.6 Outline 解析器

REGISTRY 与 L1 `OUTLINE-STRUCT` 共用 **`packages/shared/src/outline-parser.ts`**。

**输入**：`content/outline.md`（Skill OUTLINE-FORMAT 约定）

**输出**：

```typescript
interface ParsedOutline {
  chapters: OutlineChapter[];
  totalSteps: number;
  assetChecklist: string[];
}

interface OutlineChapter {
  ordinal: number;       // 1-based，来自 "## N. id — title"
  id: string;            // slug，如 coldopen
  title: string;
  stepCount: number;
  folderName: string;    // 平台分配：`${pad2(ordinal)}-${id}`
  componentName: string; // 平台分配：PascalCase(id)，见 §7.6.1
  infoPoolLines: string[];
}
```

**解析规则（MVP）**：

| 元素 | Markdown 模式 | 示例 |
|------|---------------|------|
| 章标题 | `^## (\d+)\.\s+(\S+)\s+—\s+(.+)$` | `## 1. coldopen — 冷开场` |
| step 行 | `^- step \d+` 或枚举列表 | outline 开发计划块 |
| 信息池 | `**信息池**` 下 bullet | 至下一 `---` 或 `##` |
| 素材清单 | 文末 `## 素材清单` | 可选 |

**失败**：解析不出 ≥1 章 → L1 `OUTLINE-STRUCT` fail，附行号。

**v1.1 可选**：Agent 额外产出 `content/outline.json`，parser 优先读 JSON，MD 作人读副本。

#### 7.6.1 `componentName` 分配（禁止猜测）

平台在 `CHAPTER_BATCH` / `CHAPTER_ANCHOR` job payload 中下发：

```typescript
interface ChapterJobPayload {
  ordinal: number;
  id: string;
  slug: string;
  folderName: string;      // 01-coldopen
  componentName: string;   // Coldopen — 见下表
  cssPrefix: string;       // co-
}

function slugToComponentName(id: string): string {
  // address-bar → AddressBar；dns → Dns
  return id
    .split("-")
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join("");
}
```

Agent **必须**创建 `{componentName}.tsx`；REGISTRY 按 payload 生成 import，不扫描目录猜名。

---

## 8. 校验子系统 L1 / L2

### 8.1 L1 硬门禁规则表

| Gate ID | Stage | 规则 | 失败码 |
|---------|-------|------|--------|
| `SCRIPT-STRUCT` | CONTENT_PLAN | `script.md` 非空；字数 ∈ [500, maxChars]；含节拍空行 | `VAL_SCRIPT结构` |
| `OUTLINE-STRUCT` | CONTENT_PLAN | 章数 ≤ maxChapters；每章有信息池 + step 列表；总 step ≤ maxTotalSteps | `VAL_OUTLINE结构` |
| `CHAPTER-FILES` | CHAPTER_* | 目录含 `.tsx`、`.css`、`narrations.ts` | `VAL_CHAPTER文件` |
| `CHAPTER-NO-REGISTRY` | CHAPTER_* | Agent 未改 `chapters.ts` | `VAL_CHAPTER越权` |
| `NARRATIONS-SYNC` | CHAPTER_* / REGISTRY | `narrations.length === maxStep+1` | `VAL_NARRATIONS` |
| `TSC` | CHAPTER_* / REGISTRY / VALIDATE | `tsc --noEmit` exit 0 | `VAL_TSC` |
| `REGISTRY-MATCH` | CHAPTER_REGISTRY | registry 与 outline 一致 | `VAL_REGISTRY` |
| `VITE-BUILD` | VALIDATE | `vite build` exit 0 | `VAL_BUILD` |

### 8.2 narrations 一致性实现

```typescript
export function validateNarrationsSync(chapterDir: string): L1Result {
  const narrationsPath = join(chapterDir, "narrations.ts");
  const narrations = parseNarrationsExport(readFileSync(narrationsPath, "utf8"));
  const tsxPath = globSync(join(chapterDir, "*.tsx")).find((p) => !p.endsWith(".test.tsx"));
  const tsx = readFileSync(tsxPath!, "utf8");
  const stepMatches = [...tsx.matchAll(/step\s*===\s*(\d+)/g)];
  const maxStep = stepMatches.length ? Math.max(...stepMatches.map((m) => Number(m[1]))) : -1;
  const ok = maxStep + 1 === narrations.length;
  return {
    pass: ok,
    gate: "NARRATIONS-SYNC",
    evidence: { narrationsLen: narrations.length, maxStepInTsx: maxStep },
    message: ok ? undefined : `expected narrations.length=${maxStep + 1}, got ${narrations.length}`,
  };
}
```

### 8.3 L2 软报告

输出 `reports/validation-{stageRunId}.json`：

```typescript
interface L2Report {
  stageRunId: string;
  items: L2Item[];  // warn | info
  summary: string;
}

interface L2Item {
  gate: string;     // e.g. SCRIPT-STYLE-风骨
  severity: "warn" | "info";
  message: string;
  suggestion?: string;
}
```

L2 来源（MVP-B）：

1. **规则启发式**：outline 章时长估时偏离 30–60s
2. **可选 LLM Judge**：读 `CHAPTER-CRAFT.md` 清单输出 JSON（**不阻塞**）

---

## 9. Worker 设计

### 9.1 worker-ingest

```typescript
interface IngestJob {
  stageRunId: string;
  projectId: string;
  inputType: InputType;
  uploadStorageKey?: string;
  scriptContent?: string;  // script_only
}
```

**处理链**：

1. `materialize` 上传文件
2. `inputType=document`：PDF（pdf-parse/pdfplumber）、MD 直读
3. 输出 `article.md`、`extraction-notes.md`
4. **低置信检测**：单页提取率 < 80%、乱码比 > 5%、无标题结构 → `requiresSourceReview: true`

### 9.2 worker-scaffold

```bash
# 在 materialize 后的项目根执行
bash "${SKILL_PATH}/scripts/scaffold.sh" ./presentation --theme="${themeId}"
# 删除 01-example；写入 content/theme.json
# 软链接或复制 content/*.md 到项目根（Skill 约定）
cp content/article.md content/script.md content/outline.md . 2>/dev/null || true
```

产出：`PRESENTATION_TREE` artifact。

### 9.3 worker-agent

```typescript
interface AgentJob {
  stageRunId: string;
  projectId: string;
  stageId: "CONTENT_PLAN" | "CHAPTER_ANCHOR" | "CHAPTER_BATCH";
  chapter?: { ordinal: number; id: string; slug: string; folderName: string };
  skillPath: string;
  model: string;
  runtime: "local";
  timeoutMs: number;       // default 30min
  maxAttempts: number;     // default 3
}
```

**Cursor SDK 调用（local）**：

```typescript
const workspace = await artifactService.materialize(projectId, `/tmp/ws-${projectId}`);
const prompt = buildPrompt(stageId, chapter, workspace);

const run = await Agent.create({
  model: config.agent.model,
  cwd: workspace,
}, { apiKey: process.env.CURSOR_API_KEY });

const stream = run.stream(prompt, { skills: [config.agent.skillPath] });
for await (const msg of stream) {
  await agentLog.append(stageRunId, msg);
  if (shouldEmitHeartbeat(msg)) await events.emit("agent.heartbeat", { stageRunId });
}

await artifactService.commitFromWorkspace(stageRunId, workspace, changedPaths(stageId));
```

**Prompt 模板（摘要）**：

| stageId | prompt 要点 |
|---------|-------------|
| CONTENT_PLAN | 读 `article.md`；一次写 `content/script.md` + `content/outline.md`；遵守 SCRIPT-STYLE / OUTLINE-FORMAT |
| CHAPTER_ANCHOR | 读 outline 第 1 章 + article 对应段 + CHAPTER-CRAFT；删 01-example；完整实现第 1 章 |
| CHAPTER_BATCH | 仅写 `chapters/{folderName}/`；禁止改 registry；参考第 1 章代码风格 |

**重试策略**：

- 同 `stageRunId` attempt 1–2：同模型自动重试（L1 fail）
- attempt 3：标 `failed`，通知用户
- 用户点「换模型重试」：新 `stageRun`，`attempt=1`，`model` 来自请求

### 9.4 worker-build（VALIDATE / AUDIO_PREP）

```bash
cd presentation && npm ci
npx tsc --noEmit
npm run build
npm run extract-narrations   # AUDIO_PREP / v1.1
```

### 9.5 worker-deliver

1. `VALIDATE` 已通过
2. zip：`content/` + `presentation/` + `README-DELIVERY.md`（录屏指引）
3. 写入 `delivery/bundle-{ts}.zip`
4. 更新 `Project.status = delivered`

---

## 10. Sandbox 预览子系统

### 10.1 架构

```mermaid
flowchart LR
    Browser -->|HTTPS| Traefik
    Traefik -->|/p/{projectId}?token=| Container
    Container --> Vite["vite :5173"]
    Container --> Vol["/workspace/presentation"]
    Manager -->|sync| S3
    Manager -->|start/stop| Container
```

### 10.2 SandboxInstance 状态机

| 状态 | 说明 |
|------|------|
| `cold` | 无容器 |
| `starting` | 拉镜像、mount 卷、`npm ci`、`vite` |
| `running` | 可访问 |
| `idle` | running 但 15min 无心跳 → 即将 stop |
| `pinned` | 审核中，不 idle stop |
| `stopped` | 卷保留 |

**SLA**：`cold → running` P95 < 90s（含 `npm ci`）；热池命中 < 15s。

### 10.3 预览 URL 契约（F-SB-07）

```
GET https://preview.{host}/p/{projectId}
  ?token={jwt}
  [&v={artifactVersionId}]
  [&chapter={0-based}]
  [&step={0-based}]
  [&auto=1]
```

**JWT claims**：`{ projectId, userId, tenantId, exp: 15m, ro: boolean }`

| 参数 | MVP-B | 说明 |
|------|-------|------|
| `token` | ✓ | 必填；iframe 通过 query 传递 |
| `v` | — | v1.1 历史版本只读 |
| `chapter` / `step` | 章节内控件 | v1.1 URL 同步；MVP 用 postMessage 控制 |
| `auto` | ✓ | 录屏模式 |
| `ro` | 审核旧版 | 禁用编辑类 postMessage |

### 10.4 MVP-B 章节跳转（无 URL 深链时的方案）

审核页 iframe 加载 Sandbox 后，父页发送：

```typescript
// parent → iframe
iframe.contentWindow.postMessage({
  type: "doc2video:jump",
  chapter: 2,
  step: 4,
}, previewOrigin);
```

`presentation` 需增加轻量 hook（平台 scaffold 注入 `src/preview-bridge.ts`）：

```typescript
useEffect(() => {
  const handler = (e: MessageEvent) => {
    if (e.data?.type === "doc2video:jump") {
      jumpToChapter(e.data.chapter, e.data.step ?? 0);
    }
  };
  window.addEventListener("message", handler);
  return () => window.removeEventListener("message", handler);
}, [jumpToChapter]);
```

v1.1：启动时读 `URLSearchParams` 与 postMessage 双支持。

### 10.5 安全

- 容器：非 root、`read_only: true` + tmpfs
- 网络：egress deny；仅 DNS + allowlist（npm registry 若需 ci）
- 预览 token 绑定 project + user；Traefik 中间件校验

---

## 11. 任务队列与并发

### 11.1 队列划分

| Queue | Job | 并发默认 |
|-------|-----|----------|
| `ingest` | ingest | 2 |
| `agent` | agent-run | 1（MVP 单项目串章） |
| `scaffold` | scaffold | 2 |
| `registry` | registry-merge | 2 |
| `build` | build | 2 |
| `deliver` | deliver | 2 |
| `sandbox` | wake/sync/stop | 3 |

### 11.2 Job 幂等

```typescript
await queue.add("agent-run", payload, {
  jobId: `agent:${stageRunId}`,
  removeOnComplete: 100,
  attempts: 1,  // 重试由 Orchestrator attempt 管
});
```

### 11.3 SSE 事件扇出

```
Redis Pub/Sub channel: project:{projectId}:events
← API publish on events.emit
← Web SSE subscriber 转发给浏览器
```

---

## 12. API 设计

Base URL：`/api/v1`  
认证：`Authorization: Bearer {accessToken}`  
通用错误：`{ error: { code, message, details? } }`

### 12.1 项目

**POST `/projects`**

```json
// Request
{
  "title": "浏览器工作流讲解",
  "locale": "zh-CN",
  "inputType": "document",
  "limits": { "maxChapters": 5 }
}

// Response 201
{
  "id": "uuid",
  "status": "draft",
  "limits": { "maxChars": 15000, "maxChapters": 5, "maxTotalSteps": 60, "maxStepsPerChapter": 20 }
}
```

**POST `/projects/:id/upload`** — `multipart/form-data`，field `file`

**POST `/projects/:id/start`** — 创建 PipelineRun，从 `INGEST` 或 `CONTENT_PLAN`（script_only）开始

### 12.2 流水线

**GET `/projects/:id/pipeline`**

```json
{
  "run": {
    "id": "uuid",
    "currentStage": "awaiting_plan_review",
    "status": "blocked",
    "chapterProgress": [
      { "chapterId": "coldopen", "ordinal": 1, "status": "pending" }
    ]
  },
  "stages": [
    { "stageId": "INGEST", "status": "succeeded", "finishedAt": "..." },
    { "stageId": "CONTENT_PLAN", "status": "succeeded" },
    { "stageId": "REVIEW_PLAN", "status": "pending", "reviewId": "uuid" }
  ],
  "pendingReview": { "id": "uuid", "kind": "plan" }
}
```

**GET `/projects/:id/events`** — `text/event-stream`

```
event: stage.completed
data: {"stageId":"CONTENT_PLAN","next":"REVIEW_PLAN","traceId":"..."}

event: agent.heartbeat
data: {"stageRunId":"...","elapsedMs":120000}
```

**POST `/projects/:id/pipeline/invalidate`**

```json
{ "fromStage": "CHAPTER_BATCH", "scope": { "chapterId": "dns" } }
```

**POST `/projects/:id/pipeline/cancel`**

### 12.3 产物

**PUT `/projects/:id/artifacts/script`**

```json
{ "content": "...", "invalidate": "CHAPTER_BATCH" }
```

**GET `/artifacts/diff?v1={id}&v2={id}`** — `text/plain` unified diff

### 12.4 审核

**GET `/reviews/:id`** — 返回 `PlanReviewBundle` 或章节审核包

**POST `/reviews/:id/decision`**

```json
{
  "decision": "approve",
  "payload": {
    "planSelections": {
      "scriptApproved": true,
      "outlineApproved": true,
      "themeId": "swiss-ikb",
      "assetStrategy": "placeholder",
      "developmentMode": "per_chapter"
    }
  }
}
```

分项驳回：

```json
{
  "decision": "reject",
  "comment": "第2章 step 太多",
  "payload": {
    "rejectTargets": [
      { "area": "outline", "jumpTo": "REVIEW_PLAN", "invalidateFrom": "CHAPTER_BATCH" }
    ]
  }
}
```

### 12.5 Sandbox

**POST `/projects/:id/sandbox/wake`** → `{ "status": "starting" }`  
**GET `/projects/:id/sandbox/url`** → `{ "url": "https://...", "expiresAt": "..." }`  
**POST `/projects/:id/sandbox/pin`** → `{ "pinned": true }`

### 12.6 交付

**GET `/projects/:id/download`** → `{ "url": "signed-s3-url", "expiresIn": 3600 }`

---

## 13. 前端设计

### 13.1 路由（MVP-B）

| 路由 | 组件 | 说明 |
|------|------|------|
| `/projects` | `ProjectListPage` | |
| `/projects/:id` | `ProjectOverviewPage` | 时间线 + 阻塞态 |
| `/projects/:id/plan` | `PlanReviewPage` | 5 Tab |
| `/projects/:id/chapters` | `ChapterBoardPage` | |
| `/projects/:id/chapters/:cid` | `ChapterReviewPage` | checklist + iframe |
| `/projects/:id/logs` | `LogsPage` | |
| `/projects/:id/deliver` | `DeliverPage` | |

### 13.2 状态管理

- **Server state**：TanStack Query；`pipeline`、`reviews`、`artifacts` 分 query key
- **实时**：`EventSource` on `/events` → `queryClient.invalidateQueries`
- **审核页**：本地 draft script/outline；保存时 `PUT artifacts`；不自动推进直到点「提交审核」

### 13.3 PlanReviewPage 结构

```
Tabs: [稿子] [大纲] [主题] [素材] [开发模式]
Footer: L1 状态徽章 | L2 展开 | 评论 | [请求修改▾] [通过并进入开发]
```

「请求修改」下拉：仅稿子 / 仅大纲 / 全部退回

---

## 14. 数据模型

### 14.1 完整 DDL

```sql
CREATE TABLE tenants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  quota JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT,
  role TEXT NOT NULL DEFAULT 'owner',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  title TEXT NOT NULL,
  locale TEXT NOT NULL DEFAULT 'zh-CN',
  input_type TEXT NOT NULL DEFAULT 'document',
  status TEXT NOT NULL DEFAULT 'draft',
  limits JSONB NOT NULL,
  config JSONB NOT NULL DEFAULT '{}',
  created_by UUID NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE pipeline_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id),
  version INT NOT NULL DEFAULT 1,
  current_stage TEXT NOT NULL,
  status TEXT NOT NULL,
  config JSONB NOT NULL,
  chapter_progress JSONB NOT NULL DEFAULT '[]',
  trace_id UUID NOT NULL,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  finished_at TIMESTAMPTZ
);

CREATE TABLE stage_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pipeline_run_id UUID NOT NULL REFERENCES pipeline_runs(id),
  stage_id TEXT NOT NULL,
  status TEXT NOT NULL,
  attempt INT NOT NULL DEFAULT 1,
  worker_id TEXT,
  error JSONB,
  started_at TIMESTAMPTZ,
  finished_at TIMESTAMPTZ
);

CREATE TABLE agent_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  stage_run_id UUID NOT NULL REFERENCES stage_runs(id),
  runtime TEXT NOT NULL,
  model TEXT NOT NULL,
  status TEXT NOT NULL,
  prompt_hash TEXT,
  log_storage_key TEXT,
  token_usage JSONB,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  finished_at TIMESTAMPTZ
);

CREATE TABLE artifact_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id),
  stage_run_id UUID REFERENCES stage_runs(id),
  type TEXT NOT NULL,
  logical_path TEXT NOT NULL,
  storage_key TEXT NOT NULL,
  content_hash TEXT NOT NULL,
  parent_version_id UUID REFERENCES artifact_versions(id),
  source TEXT NOT NULL DEFAULT 'stage',
  metadata JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX idx_artifact_head
  ON artifact_versions (project_id, logical_path, created_at DESC);

CREATE TABLE reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pipeline_run_id UUID NOT NULL REFERENCES pipeline_runs(id),
  stage_run_id UUID NOT NULL REFERENCES stage_runs(id),
  kind TEXT NOT NULL,
  chapter_id TEXT,
  status TEXT NOT NULL,
  checklist JSONB NOT NULL DEFAULT '[]',
  l2_report_id UUID REFERENCES artifact_versions(id),
  due_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE review_decisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  review_id UUID NOT NULL REFERENCES reviews(id),
  user_id UUID NOT NULL REFERENCES users(id),
  decision TEXT NOT NULL,
  comment TEXT,
  payload JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE sandbox_instances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id),
  status TEXT NOT NULL,
  container_id TEXT,
  artifact_version_id UUID REFERENCES artifact_versions(id),
  pinned BOOLEAN NOT NULL DEFAULT false,
  last_active_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id),
  user_id UUID NOT NULL REFERENCES users(id),
  type TEXT NOT NULL,
  payload JSONB NOT NULL,
  read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE events (
  id BIGSERIAL PRIMARY KEY,
  project_id UUID NOT NULL,
  pipeline_run_id UUID,
  trace_id UUID,
  type TEXT NOT NULL,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_events_project_time ON events(project_id, created_at DESC);
CREATE INDEX idx_projects_tenant_status ON projects(tenant_id, status);
```

---

## 15. 可观测性

### 15.1 事件目录

| type | 触发点 |
|------|--------|
| `pipeline.started` | `/start` |
| `stage.queued` | job 入队 |
| `stage.started` | worker 开始 |
| `stage.completed` | L1 通过 |
| `stage.failed` | L1 失败 / worker 异常 |
| `review.created` | 进入人工门 |
| `review.decided` | 审核提交 |
| `agent.heartbeat` | Agent 每 5min |
| `agent.message` | 可选采样 tool call |
| `validation.l1_failed` | 附 `gate` + `evidence` |
| `validation.l2_ready` | 报告可供 UI |
| `sandbox.state` | starting / running / stopped |
| `artifact.committed` | 触发 Sandbox sync |
| `delivery.ready` | zip 可用 |

### 15.2 日志字段

```json
{
  "level": "info",
  "time": "2026-06-16T12:00:00Z",
  "traceId": "uuid",
  "projectId": "uuid",
  "stageRunId": "uuid",
  "stageId": "CHAPTER_BATCH",
  "msg": "L1 gate passed",
  "gate": "NARRATIONS-SYNC"
}
```

### 15.3 Prometheus 指标

- `doc2video_stage_duration_seconds{stage_id}`
- `doc2video_stage_failures_total{stage_id,error_code}`
- `doc2video_review_wait_seconds{kind}`
- `doc2video_sandbox_cold_start_seconds`
- `doc2video_agent_job_duration_seconds{model}`
- `doc2video_quota_denied_total{resource}`

---

## 16. 配置、配额与部署

### 16.1 ProjectConfig

```typescript
interface ProjectConfig {
  themeId: string;
  developmentMode: "per_chapter" | "sequential" | "parallel";
  parallelLimit?: number;
  /** Skill 绑定 — 唯一入口，见 SKILL-PACK.md */
  skill: {
    installationId: string;
    packId: string;
    version: string;
  };
  tts?: {
    provider: "minimax" | "openai" | string;
    voice?: string;
    skipEmptyNarrations: true;
  };
  agent: {
    runtime: "local" | "cloud";
    model: string;
    timeoutMs: number;
    maxAttempts: number;
  };
  sandbox: {
    autoSleepMinutes: number;
    pinDuringReview: true;
  };
  validation: {
    enableL2Llm: boolean;
    strictNarrationsGate: true;
  };
  notifications: {
    webhookUrl?: string;
    reviewTimeoutHours: number;
  };
}
```

**生效限制**：`effectiveLimits = min(project.limits, skillPack.limits.default)`。

**Runtime 加载**：

```typescript
const installation = await skillRegistry.get(config.skill.installationId);
const runtime = new SkillRuntime(installation, workspaceRoot);
await runtime.executeStage(stageId, ctx);
```

### 16.2 Docker Compose（MVP-A/B）

```yaml
services:
  api:
    build: ./packages/api
    ports: ["3000:3000"]
    environment:
      DATABASE_URL: postgres://...
      REDIS_URL: redis://redis:6379
      S3_ENDPOINT: http://minio:9000
      CURSOR_API_KEY: ${CURSOR_API_KEY}
      SKILLS_BUILTIN_DIR: /skills/builtin
    volumes:
      - ./skills:/skills:ro
      - /var/run/docker.sock:/var/run/docker.sock

  worker-agent:
    build: ./packages/worker-agent
    deploy: { replicas: 1 }
    volumes:
      - ./skills:/skills:ro
      - agent-workspace:/tmp

  worker-ingest:
    build: ./packages/worker-ingest

  worker-scaffold:
    build: ./packages/worker-scaffold

  worker-registry:
    build: ./packages/worker-registry

  worker-build:
    build: ./packages/worker-build

  worker-deliver:
    build: ./packages/worker-deliver

  sandbox-manager:
    build: ./packages/sandbox-manager

  web:
    build: ./packages/web
    ports: ["5174:80"]

  traefik:
    image: traefik:v3
    ports: ["443:443"]

  postgres:
    image: postgres:16

  redis:
    image: redis:7

  minio:
    image: minio/minio
```

### 16.3 环境变量

| 变量 | 用途 |
|------|------|
| `CURSOR_API_KEY` | Agent Worker |
| `SKILL_PATH` | web-video-presentation 根目录 |
| `JWT_SECRET` | API + 预览 token |
| `SANDBOX_MAX_CONCURRENT` | 默认 3 |
| `AGENT_DEFAULT_MODEL` | 如 `composer-2.5` |

---

## 17. 安全

| 威胁 | 缓解 |
|------|------|
| 跨租户 IDOR | 所有查询带 `tenant_id`；JWT 校验 |
| 恶意上传 | 扩展名白名单 + 大小限制 + 可选 ClamAV |
| Sandbox RCE | 隔离容器、无特权、网络 deny |
| 预览 token 泄露 | 15min 过期、绑定 user+project、HTTPS only |
| Agent prompt 注入 | 用户文档仅作文件输入；prompt 模板固定结构 |
| 审计 | `review_decisions`、`events` append-only |

---

## 18. 错误码

| code | HTTP | 说明 |
|------|------|------|
| `PROJECT_NOT_FOUND` | 404 | |
| `LIMIT_EXCEEDED` | 400 | 超 §1.6 规模 |
| `QUOTA_EXCEEDED` | 429 | Sandbox/Agent 配额 |
| `PIPELINE_BLOCKED` | 409 | 等待审核不可 start |
| `STAGE_FAILED` | 422 | 附 `stageId`, `gate` |
| `VAL_NARRATIONS` | 422 | narrations 不一致 |
| `VAL_REGISTRY` | 422 | chapters.ts 与 outline 不符 |
| `SANDBOX_UNAVAILABLE` | 503 | 冷启动失败 |
| `AGENT_TIMEOUT` | 504 | |
| `REVIEW_EXPIRED` | 410 | |

---

## 19. 关键时序

### 19.1 Plan 审核通过 → 第 1 章 Sandbox

```mermaid
sequenceDiagram
    actor U as 用户
    participant API
    participant ORCH as Orchestrator
    participant Q as BullMQ
    participant SCF as worker-scaffold
    participant AGT as worker-agent
    participant SBX as Sandbox

    U->>API: POST reviews/:id/decision approve
    API->>ORCH: onReviewDecision
    ORCH->>Q: scaffold job
    SCF->>SCF: scaffold.sh + theme
    SCF->>ORCH: stage completed
    ORCH->>Q: chapter_anchor job
    AGT->>AGT: Cursor Agent 第1章
    AGT->>ORCH: stage completed
    ORCH->>SBX: wake + sync
    ORCH->>API: review_anchor pending
    U->>API: GET sandbox/url
    U->>U: iframe 预览
```

### 19.2 单章驳回重跑

```mermaid
sequenceDiagram
    actor U as 用户
    participant API
    participant ORCH as Orchestrator
    participant AGT as worker-agent

    U->>API: reject chapter dns
    API->>ORCH: invalidate CHAPTER_BATCH(dns)
    ORCH->>AGT: agent job chapter=dns
    AGT->>ORCH: completed
    ORCH->>API: review_chapter pending
```

---

## 20. 测试策略

| 层级 | 范围 | 工具 |
|------|------|------|
| 单元 | `validation` L1、`generateChaptersTs`、`stage-graph` 转移 | vitest |
| 集成 | 假 Agent 固定输出 → REGISTRY → VALIDATE | vitest + testcontainers |
| 契约 | 参考 `presentation/` 跑完全部 L1 | CI nightly |
| E2E | 上传 sample.md → Plan → 第1章 Sandbox | Playwright |
| 回归 | pin Skill tag + 5 章 sample 金路径 | 手动/CI |

**金路径 fixture**：`fixtures/short-article/`（3 章 / ~25 step），作为 MVP 验收基准。

---

## 21. 实施里程碑

| 迭代 | 包 | 交付 |
|------|-----|------|
| **M1** | `shared`, `validation`, `api` | DDL + Artifact CRUD + INGEST |
| **M1b** | `skill-runtime` | 加载 builtin `skill.pack.json`；`SkillRuntime.executeStage` 骨架 |
| **M2** | `worker-ingest`, `worker-agent` | CONTENT_PLAN + L1 + REVIEW_PLAN API |
| **M3** | `worker-scaffold`, `sandbox-manager` | SCAFFOLD + CHAPTER_ANCHOR + Sandbox |
| **M4** | `worker-registry`, `web` | 逐章 BATCH + REGISTRY + Plan/Anchor UI |
| **M5** | `worker-build`, `worker-deliver` | VALIDATE + zip + SSE 时间线 |
| **M6** | `worker-audio`, `web` | v1.1 Audio + 并行 |
| **M7** | infra | Cloud Agent + 多租户 |

---

## 22. 附录

### A. PlanSelections

```typescript
interface PlanSelections {
  scriptApproved: boolean;
  outlineApproved: boolean;
  themeId: string;
  assetStrategy: "placeholder" | "user_upload" | "platform_pick";
  assetNotes?: string;
  developmentMode: "per_chapter" | "sequential" | "parallel";
  parallelLimit?: number;
}
```

### B. 与现有资产对照

| 现有资产 | 平台映射 |
|----------|----------|
| [`article.md`](../../article.md) | `source/article.md` |
| [`script.md`](../../script.md) | `content/script.md` |
| [`outline.md`](../../outline.md) | `content/outline.md` |
| [`presentation/src/registry/chapters.ts`](../../presentation/src/registry/chapters.ts) | `CHAPTER_REGISTRY` 生成 |
| [`presentation/src/hooks/useStepper.ts`](../../presentation/src/hooks/useStepper.ts) | REGISTRY bump `STORAGE_KEY` |
| [`presentation/src/registry/types.ts`](../../presentation/src/registry/types.ts) | 合并器类型契约 |
| Skill `scaffold.sh` | `worker-scaffold` |
| Skill Checkpoint 模板 | `Review.checklist` seed |

### C. 已决议项（PRD §11）

| 问题 | 决议 |
|------|------|
| Sandbox | Gateway + 每项目容器；3 并发 |
| Reviewer | L1 阻塞 + L2 报告 |
| 口播稿直传 | `inputType=script_only` |
| `chapters.ts` | `worker-registry` 自动合并 |
| MVP 规模 | ≤5 章 / ≤60 step |
| 深链 | MVP postMessage；v1.1 URL 参数 |

### D. 文档修订记录

| 版本 | 日期 | 说明 |
|------|------|------|
| v0.1 | 2026-06-16 | 初稿 |
| v0.2 | 2026-06-16 | 对齐 PRD v0.2：REGISTRY、L1/L2 |
| v0.3 | 2026-06-16 | 完善：工作区、合并器、API 契约、队列、DDL、时序、错误码 |
| v0.4 | 2026-06-16 | 逐章子状态机 §5.6、Orchestrator 锁 §5.7、outline parser §7.6、ProjectConfig.skill |
