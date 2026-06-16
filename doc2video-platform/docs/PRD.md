# Doc2Video 产品需求文档（PRD）

| 字段 | 内容 |
|------|------|
| 版本 | v0.3 |
| 状态 | Reviewed |
| 更新日期 | 2026-06-16 |
| 上游资产 | `web-video-presentation` Skill、`presentation/` 参考工程 |
| 变更说明 | 联合评审闭合：Skill 需求 §4.11、MVP 命名修正、边界场景 §3.4、Skill 插拔分期 v1.1 |

---

## 1. 背景与问题

### 1.1 现状

当前「文档 → 视频」能力以 **Cursor Agent Skill** 形式存在（`web-video-presentation`）：

- 输入：文章 / 口播稿 / PDF 等
- 产出：`script.md` + `outline.md` + `presentation/`（Vite + React + TS 可录屏网页）
- 协作：多个**硬检查点**（Plan / 第 1 章验收 / Audio）+ **自检协议**（script / outline / 单章）
- 可选：TTS 音频合成、录屏后期

该流程在 IDE 内由 Agent 驱动，**质量高但不可规模化**：无统一任务队列、无版本化产物、无多人协作审核、无隔离预览环境、过程不可回放。

参考工程 [`presentation/`](../presentation/) 规模为 **16 章 / 185 步**，用于验证质量上限；**MVP 不以此规模为默认交付目标**（见 §1.6、§8）。

### 1.2 产品机会

将 Skill 方法论**平台化**为 SaaS / 私有化部署产品：

> **用户上传文档 → 平台编排 Agent 流水线 → 全程可观测 → 关键节点人工审核优化 → Sandbox 实时预览 → 交付可录屏网页演示（及可选音视频资产）。**

### 1.3 目标用户

| 角色 | 诉求 |
|------|------|
| **内容创作者** | 把长文/课程稿快速变成 B 站/YouTube 可录屏素材 |
| **企业培训/市场** | 批量把白皮书、产品文档变成讲解视频底稿 |
| **编辑/制片人** | 在关键节点改稿、改节奏，而非从头重做 |
| **平台管理员** | 配置主题、TTS、Agent 模型、配额与审计 |

### 1.4 非目标（v1 不做）

- 云端自动录屏并导出 **MP4 成片**（v1 交付可录屏网页 + 录屏指引；成片由用户本地录屏或二期云录屏）
- 通用视频剪辑时间线（非 CapCut / 剪映替代品）
- 完全无人值守「一键成片」—— **人工审核是产品核心，不是缺陷**

### 1.5 v1 交付物定义（重要）

对外可称 Doc2Video，但 **v1 合同与技术验收以「可录制交付」为准**，避免「视频文件」预期落差：

| 交付项 | v1 是否包含 | 说明 |
|--------|-------------|------|
| 在线 Sandbox 预览 URL | ✓ 主交付 | 16:9 点击驱动演示，支持 `?auto=1` 自动推进（有音频时） |
| `presentation/` 源码 zip | ✓ 主交付 | 含 `article/script/outline`，可 `npm run dev` 复现 |
| TTS 音频包 `public/audio/**` | 可选（v1.1 路径） | MVP-B 默认跳过 Audio 全路径 |
| 录屏操作指引 | ✓ | 内嵌 RECORDING 检查清单 + 一键打开预览 |
| MP4 / 平台直发视频文件 | ✗ | 二期或用户自行录屏 |

**用户心智话术**：「生成可录制的讲解演示」而非「自动生成 MP4」。

### 1.6 规模与约束（全局）

| 约束项 | MVP-B 默认 | 可配置上限（v1.1+） | 超限策略 |
|--------|------------|---------------------|----------|
| 原文字数 | ≤ 15,000 字 | ≤ 50,000 字 | 提示拆分为多项目或启用摘要模式 |
| 章节数 | ≤ 5 章 | ≤ 20 章（参考 16 章） | 阻断并建议缩章或升配 |
| 总 step 数 | ≤ 60 步 | ≤ 200 步 | 同上 |
| 单章 step | ≤ 20 步 | ≤ 30 步 | outline 阶段告警 |
| 上传 PDF | ≤ 20 MB | ≤ 50 MB | 拒绝并提示压缩/分段 |

> 参考工程 16 章 / 185 步作为**质量标杆与回归用例**，不作为 MVP-B 默认用户路径。

### 1.7 部署模式（与 Agent 运行时）

| 模式 | Agent Runtime | 典型用户 | 何时支持 |
|------|---------------|----------|----------|
| **MVP-A — 私有化 dogfood** | Cursor SDK `local`，Worker 与平台同机 | 内网团队验证 | ✓ 首选落地（4–6 周） |
| **MVP-B — 私有化 Web 版** | Cursor SDK `local` | 企业单机/内网多用户控制台 | ✓ +4–6 周（见 §8.2） |
| **托管 SaaS** | Cursor SDK `cloud` 或等价 | 公网浏览器上传 | **v1.2**；架构预留 |
| **混合** | 平台 ingest/build/sandbox，Agent 客户自备 | 大型企业 | v1.2 |

> **命名约定**：本文 **MVP-B = 可对外私有化 Web 控制台**，**不是**托管 SaaS。避免与 §8.2 混淆。

MVP-A/B 不承诺多租户 SaaS；数据模型保留 `tenant_id`（逻辑多租户、物理单租户）。

---

## 2. 产品愿景与价值主张

### 2.1 一句话

**Doc2Video：把专业 Agent 视频制作流程变成可审核、可预览、可复现的产品流水线。**

### 2.2 核心价值

1. **可校验**：L1 硬门禁自动阻塞；L2 质量报告辅助人工审核
2. **可观测**：任务时间线、Agent 日志、产物 diff、检查点停留时长
3. **可干预**：审核驳回、在线编辑 script/outline、单章重跑、主题切换（含失效范围提示）
4. **Sandbox 预览**：每项目独立预览 URL，无需本地 `npm run dev`
5. **方法论内置**：继承 Skill 的 checkpoint、双源原则、`narrations.ts` 唯一真相源

### 2.3 核心用户故事（补充）

| ID | 故事 | 验收 |
|----|------|------|
| US-01 | **作为编辑**，在 Plan 阶段只改 outline 的 step 切分，不重新生成 script | 保存 outline 后可选「仅失效章节」；**无需重跑 CONTENT_PLAN**（未改 script 时） |
| US-02 | **作为管理员**，当某章 Agent 连续失败 3 次时，我能查看日志并「换模型重试该章」 | 失败计数可见；一键重试携带上次上下文 |
| US-03 | **作为创作者**，上传口播稿（无原文）也能走完全流程 | 创建时选「仅口播稿」；UI 明示信息池降级 |
| US-04 | **作为制片人**，审核时能一键跳到「第 3 章第 5 步」 | Sandbox 深链或章节内跳转控件 |

---

## 3. 用户旅程（Happy Path）

### 3.1 MVP-B 主路径（无 Audio）

```mermaid
flowchart TD
    A[上传 MD/PDF 或口播稿] --> B[INGEST → article]
    B --> C{低置信抽取?}
    C -->|是| B2[REVIEW_SOURCE]
    C -->|否| D[CONTENT_PLAN]
    B2 --> D
    D --> E{Checkpoint Plan}
    E -->|驳回| D
    E -->|通过| F[SCAFFOLD]
    F --> G[CHAPTER_ANCHOR + Sandbox]
    G --> H{第 1 章验收}
    H -->|驳回| G
    H -->|通过| I[逐章 CHAPTER_BATCH]
    I --> J{章节审核}
    J -->|驳回某章| I
    J -->|全部通过| K[CHAPTER_REGISTRY 合并]
    K --> L[VALIDATE 构建]
    L --> M{可选交付签收}
    M --> N[交付：预览链接 + zip + 录屏指引]
```

### 3.2 完整路径（v1.1+，含 Audio）

在章节全部通过后增加：`AUDIO_PREP` → `REVIEW_AUDIO` →（可选）`AUDIO_SYNTH` → `VALIDATE` → 交付。

### 3.3 详细步骤说明

| 步骤 | 系统行为 | 用户可见 | 审核 |
|------|----------|----------|------|
| S1 创建项目 | 接收 MD/PDF（MVP）或口播稿直传 | 上传进度、抽取摘要、规模校验 | 低置信时 **REVIEW_SOURCE** |
| S2 内容规划 | Agent 产出 `script.md` + `outline.md`；L1 校验 | 并排 diff 原文/口播稿/大纲 | **Checkpoint Plan** |
| S3 工程初始化 | `scaffold.sh` + 主题 | 主题画廊、预估章节/时长 | 含在 Plan |
| S4 第 1 章 | anchor 章 + Sandbox | iframe 预览 + L2 报告 + 验收清单 | **硬节点** |
| S5 后续章节 | MVP：**仅模式 A 逐章** | 章节列表 + 每章 Sandbox | 逐章审核 |
| S5b 注册表合并 | 更新 `chapters.ts`、bump `STORAGE_KEY` | 全片可导航 | 自动（失败则阻塞） |
| S6 音频（v1.1） | extract → segments → TTS | 试听 | **Checkpoint Audio** |
| S7 交付 | zip + 预览链接 + 录屏指引 | 下载、分享 | 可选 **交付签收** |

### 3.4 边界场景

| 场景 | 行为 |
|------|------|
| **仅 1 章**（outline 一章） | `REVIEW_ANCHOR` 通过 → 跳过 `CHAPTER_BATCH` 循环 → 直接 `CHAPTER_REGISTRY` |
| **Plan 驳回仅大纲，尚未 SCAFFOLD** | 用户改 outline → 回到 `REVIEW_PLAN`；**不失效**任何章节产物 |
| **Plan 驳回仅大纲，已进入开发** | 失效 `CHAPTER_BATCH` 起全部章；已生成章标 `pending` |
| **REGISTRY 前 Sandbox** | 仅可预览**已批准章**（默认：第 1 章过 anchor 后可浏览第 1 章；后续章逐章解锁） |
| **MVP-B 编辑者** | 单用户/单编辑者；企业多角色见 v1.1（F-PM-05） |

---

## 4. 功能需求

### 4.1 项目管理

| ID | 需求 | 优先级 | MVP-B | 验收标准 |
|----|------|--------|-------|----------|
| F-PM-01 | 创建项目（标题、语言、16:9、输入类型：文档/口播稿） | P0 | ✓ | 30s 内进入流水线 |
| F-PM-02 | 文档上传：**MD + PDF**（MVP）；DOCX/TXT/URL 见 v1.1 | P0 | ✓ | PDF ≥20MB 有明确错误码 |
| F-PM-03 | 归一化 `article.md` + `extraction-notes.md`；口播稿模式可跳过 article | P0 | ✓ | 保留语言；风险可查看 |
| F-PM-04 | 项目列表 / 搜索 / 归档 | P1 | ✓ | 按状态、时间筛选 |
| F-PM-05 | 成员与角色（Owner / Editor / Viewer） | P2 | — | v1.1；MVP 单用户 |
| F-PM-06 | 项目规模校验（§1.6） | P0 | ✓ | 超限阻断并提示策略 |
| F-PM-07 | 取消运行中阶段 / 废弃 PipelineRun | P1 | ✓ | 取消后状态可恢复或归档 |

### 4.2 流水线与审核（核心）

| ID | 需求 | 优先级 | MVP-B | 验收标准 |
|----|------|--------|-------|----------|
| F-PL-01 | 流水线状态机可视化（阶段、阻塞原因） | P0 | ✓ | 始终可见当前检查点 |
| F-PL-02 | **Checkpoint Plan** 五合一审核 | P0 | ✓ | 显式通过；**分项驳回**（见 §5.1） |
| F-PL-03 | 在线编辑 `script.md`、`outline.md` | P0 | ✓ | 新版本；按失效图重跑下游 |
| F-PL-04 | **第 1 章硬验收** | P0 | ✓ | 未通过不可启动第 2 章 |
| F-PL-05 | 开发模式 A/B/C | P1 | A only | v1.1 开放 B/C |
| F-PL-06 | 单章重跑（保留他章） | P0 | ✓ | Sandbox 自动刷新 |
| F-PL-07 | **Checkpoint Audio** | P1 | — | v1.1 |
| F-PL-08 | 审核历史与审计日志 | P0 | ✓ | 可导出 |
| F-PL-09 | **`CHAPTER_REGISTRY` 合并**：按 outline 写 `chapters.ts`、校验 id 唯一、bump `STORAGE_KEY` | P0 | ✓ | 全章注册后 `tsc` 通过 |
| F-PL-10 | 可选 **交付签收**（确认预览+zip 符合预期） | P1 | — | 不签收仍可下载 |
| F-PL-11 | 主题变更确认（提示失效范围：SCAFFOLD 起全部章节） | P0 | ✓ | 二次确认后执行 |

### 4.3 Sandbox 预览

| ID | 需求 | 优先级 | MVP-B | 验收标准 |
|----|------|--------|-------|----------|
| F-SB-01 | 每项目独立 Sandbox URL（HTTPS） | P0 | ✓ | 冷启动 P95 < 120s；热池命中 < 15s |
| F-SB-02 | 深链 `?chapter=&step=` | P1 | 章节内跳转 | v1.1 完整 URL 同步 |
| F-SB-03 | iframe + 新标签全屏 | P0 | ✓ | 1920×1080 比例正确 |
| F-SB-04 | 预览绑定 `artifactVersion`；旧版只读 | P1 | — | v1.1 |
| F-SB-05 | 项目间 Sandbox 隔离 | P0 | ✓ | 无 cross-project 访问 |
| F-SB-06 | 空闲休眠 / 审核保活 | P1 | ✓ | 审核中不杀进程 |
| F-SB-07 | **预览路由协议**：审核模式只读、iframe 跨域 token | P0 | ✓ | 文档化 URL 契约 |

> **Sandbox 形态（已决议）**：Gateway + 每项目容器化 Vite（见 DESIGN §6）。MVP 每部署最大 **3 个并发 Sandbox**。

### 4.4 自动校验（L1 硬门禁 / L2 软报告）

#### 4.4.1 分级原则

| 级别 | 行为 | 适用 |
|------|------|------|
| **L1 硬门禁** | 不通过则**阶段失败**，阻塞推进 | 结构、对齐、编译 |
| **L2 软报告** | 生成报告与建议，**不自动 fail** | 风骨、审美、反 AI 味 |

人工审核清单引用 L2 报告；Reviewer Agent（若有）只写入 L2，不替代人工终审。

#### 4.4.2 需求表

| ID | 需求 | 级别 | 优先级 | MVP-B | 验收标准 |
|----|------|------|--------|-------|----------|
| F-VAL-01 | `script.md` 形式校验（结构、字数区间、节拍密度） | L1 | P0 | ✓ | 失败阻塞 CONTENT_PLAN |
| F-VAL-01b | `script.md` 风骨/念读（SCRIPT-STYLE 主观项） | L2 | P1 | 报告 | 供 Plan 审核参考 |
| F-VAL-02 | `outline.md` 结构（章节/step/信息池/素材清单） | L1 | P0 | ✓ | 失败阻塞 CONTENT_PLAN |
| F-VAL-02b | outline 节奏合理性（章时长 30–60s 建议） | L2 | P1 | 报告 | 告警不阻塞 |
| F-VAL-03 | 单章：纯文字章、逐步揭示、CSS 前缀 | L1 | P0 | ✓ | 失败阻塞该章 |
| F-VAL-03b | 单章：CHAPTER-CRAFT 审美/反 AI 味/动画质量 | L2 | P1 | 报告 | 供章节审核清单 |
| F-VAL-04 | **narrations 一致性** | L1 | P0 | ✓ | `narrations.length` ↔ TSX max step |
| F-VAL-05 | `tsc --noEmit` + `vite build` | L1 | P0 | ✓ | 失败阻塞交付 |
| F-VAL-06 | audio 文件与 segments 对齐 | L1 | P1 | — | v1.1 |
| F-VAL-07 | `chapters.ts` 与 outline 章序、id 一致 | L1 | P0 | ✓ | REGISTRY 阶段强制 |

### 4.5 可观测性

| ID | 需求 | 优先级 | MVP-B | 验收标准 |
|----|------|--------|-------|----------|
| F-OBS-01 | 流水线事件时间线 | P0 | ✓ | 秒级时间戳 |
| F-OBS-02 | Agent Run 日志（SSE + 检索） | P0 | ✓ | 可展开 tool call |
| F-OBS-03 | 产物版本树与 diff | P0 | ✓ | script/outline/章代码 |
| F-OBS-04 | 检查点 SLA 看板 | P1 | — | v1.1 |
| F-OBS-05 | 告警：阶段超时、Sandbox 不健康、构建失败 | P1 | Webhook | 邮件 v1.1 |

### 4.6 交付物

| ID | 需求 | 优先级 | MVP-B | 验收标准 |
|----|------|--------|-------|----------|
| F-DL-01 | 预览链接 + `?auto=1` 说明 | P0 | ✓ | 内嵌录屏指引 |
| F-DL-02 | 源码 zip | P0 | ✓ | 本地 `npm run dev` 可复现 |
| F-DL-03 | 音频包 | P1 | — | v1.1 |
| F-DL-04 | RECORDING 检查清单（一键打开预览） | P1 | ✓ | 非完整帮助中心即可 |

### 4.7 配置中心

| ID | 需求 | 优先级 | MVP-B | 验收标准 |
|----|------|--------|-------|----------|
| F-CFG-01 | 主题库（来自当前项目绑定的 Skill Pack） | P0 | ✓ | bestFor + 缩略图 |
| F-CFG-02 | TTS Provider | P1 | — | v1.1 |
| F-CFG-04 | 配额：并发 Sandbox、并发项目、Agent 分钟 | **P0** | ✓ | MVP 硬上限 + 友好提示 |

**MVP 默认配额**：3 并发 Sandbox / 5 活跃项目 / 单项目 ≤5 章。

> F-CFG-03 已迁移至 **§4.11 Skill 管理**（`F-SK-*`）。

### 4.8 Agent 与运行时

| ID | 需求 | 优先级 | MVP-B | 验收标准 |
|----|------|--------|-------|----------|
| F-AGT-01 | Cursor SDK `local` runtime（MVP-A） | P0 | ✓ | Stage 结束扫描约定路径 |
| F-AGT-02 | Agent 超时（默认 30min/章，可配置） | P0 | ✓ | 超时标记失败、可重试 |
| F-AGT-03 | 单章失败自动重试 ≤2 次；仍失败转人工 | P0 | ✓ | 第三次需用户点重试 |
| F-AGT-04 | 「换模型重试该章」（US-02） | P1 | ✓ | 保留 stage 日志 |
| F-AGT-05 | 项目 pin Skill 版本（`packId@version`） | P1 | ✓ | 创建后不可静默漂移 |
| F-AGT-06 | Cloud runtime（SaaS） | P2 | — | MVP-B 对外二期 |

### 4.9 素材管理

| ID | 需求 | 优先级 | MVP-B | 验收标准 |
|----|------|--------|-------|----------|
| F-AST-01 | Plan 阶段选占位 / 用户上传 | P0 | ✓ | 默认 placeholder |
| F-AST-02 | 素材上传（图/图标）绑定项目 | P1 | — | MVP-B 仅 placeholder；上传 v1.1 |
| F-AST-03 | 素材清单与 outline 末尾联动展示 | P1 | ✓ | Plan 审核可见 |

### 4.10 通知与超时

| ID | 需求 | 优先级 | MVP-B | 验收标准 |
|----|------|--------|-------|----------|
| F-NT-01 | 进入人工审核时通知 | P0 | ✓ | **MVP-A**：日志 + SSE；**MVP-B**：+ 站内通知队列 |
| F-NT-02 | 阶段完成/失败邮件或 Webhook | P1 | Webhook | 邮件 v1.1 |
| F-NT-03 | 审核等待超时提醒（默认 72h） | P1 | ✓ | 可配置 |
| F-NT-04 | Agent 长跑心跳（每 5min 事件） | P1 | ✓ | 时间线可感知「仍在跑」 |

### 4.11 Skill 管理（插拔化）

> 详设见 [SKILL-PACK.md](./SKILL-PACK.md)。**自定义 Skill 上传不属于 MVP-B**，归属 **v1.1**；MVP 仅支持**内置 Skill 选择 + 版本 pin**。

| ID | 需求 | 优先级 | MVP-A | MVP-B | v1.1 |
|----|------|--------|-------|-------|------|
| F-SK-01 | 创建项目时选择 **Skill Pack**（默认 `web-video-presentation`） | P0 | ✓ | ✓ | ✓ |
| F-SK-02 | 项目 **pin** `packId@version`；进行中项目不随 Skill 升级漂移 | P0 | ✓ | ✓ | ✓ |
| F-SK-03 | 内置 Skill 目录预装；`skill.pack.json` 契约校验 | P0 | ✓ | ✓ | ✓ |
| F-SK-04 | 从 Skill Pack 加载主题列表（Plan 审核） | P0 | — | ✓ | ✓ |
| F-SK-05 | 上传自定义 Skill zip + 校验报告 | P1 | — | — | ✓ |
| F-SK-06 | Skill 发布 / 禁用 / deprecated | P1 | — | — | ✓ |
| F-SK-07 | Skill 管理台 `/admin/skills` | P1 | — | — | ✓ |
| F-SK-08 | 项目 Skill 版本迁移（管理员触发失效重跑） | P2 | — | — | ✓ |

**生效限制**：`effectiveLimits = min(项目 limits, Skill Pack limits)`。

**L1 门禁**：实现仅在平台 `packages/validation`；Pack 内 `l1GateRefs` 仅作引用声明。

---

## 5. 关键审核点设计

以下检查点**不可默认自动跳过**。

### 5.1 Checkpoint Plan

五件事（Tab / Stepper）：稿子、大纲、主题、素材、开发模式。

**通过条件**：五项已选；**L1** script/outline 校验已通过。

**分项驳回与失效范围**：

| 驳回项 | 用户操作 | 系统行为 |
|--------|----------|----------|
| 仅稿子 | 改 script 或口头反馈 | 重跑 `CONTENT_PLAN`（可仅重写 script 若 outline 未动——由用户选） |
| 仅大纲 | 在线改 outline | 未 SCAFFOLD：**仅回 Plan**；已开发：失效 `CHAPTER_*` |
| 仅主题 | 重选主题 | 失效从 `SCAFFOLD` 起；**须二次确认**（F-PL-11） |
| 素材策略 | 改占位/上传 | 影响后续章；已生成章提示是否重跑 |
| 开发模式 | 改 A/B/C | MVP 仅 A；变更记录审计 |

### 5.2 第 1 章硬验收

UI checklist（含 L2 报告摘要）：

- 视觉气质 vs 主题
- 节奏（步速/信息密度）
- 内容驱动动画
- 双源原则（有 article 时）
- 反 AI 味（L2 条目）

**通过条件**：用户点击「通过」。MVP 无强制 Reviewer 角色二次确认。

**并行模式说明（v1.1）**：各章风格差异为 **Skill 预期**，不作为拒收理由（写入验收帮助文案）。

### 5.3 Checkpoint Audio（v1.1）

- `audio-segments.json` 表格
- 单条编辑与重抽
- Provider / 音色
- 合成进度与单条重试

### 5.4 REVIEW_SOURCE（条件触发）

当 `extraction-notes.md` 含低置信段落（解析器标记）时，**强制**用户确认源材料后方可进入 `CONTENT_PLAN`。

---

## 6. 非功能需求

| 类别 | 要求 |
|------|------|
| **性能** | 解析 P95 < 2min；单章 Agent P95 < 20min（**不含**人工驳回轮次）；Sandbox 热更新 < 5s |
| **可用性** | 3 次点击内达 Sandbox；审核页同屏编辑+预览 |
| **安全** | 租户隔离；上传扫描；Sandbox egress deny-by-default；用户生成 React 代码在隔离容器执行 |
| **合规** | 文档加密存储；项目可彻底删除；审计日志保留可配置 |
| **扩展** | Skill 可 pin 版本；Agent 可换 runtime |
| **部署** | MVP-A/B：Docker Compose 私有化；托管 SaaS 为 **v1.2** |

---

## 7. 成功指标

### 7.1 MVP-B 观测指标（不设硬性 KPI，先建基线）

| 指标 | 定义 | MVP 目标 |
|------|------|----------|
| **TTFPlan** | 上传 → Plan 可审核 | 建立 P50/P95 基线 |
| **TTFAnchorPreview** | Plan 通过 → 第 1 章 Sandbox 可点（**不含 Plan 等待、不含人工驳回轮次**） | P95 < 45min（≤5 章短稿） |
| **Plan Rework Count** | Plan 驳回次数/项目 | 观测；期望 < 1.5 |
| **First Chapter Pass Rate** | 第 1 章一次通过比例 | 观测；参考 > 60% |
| **narrations Drift** | 交付物不一致率 | **0%**（硬约束） |

### 7.2 v1.1 目标（产品成熟后）

| 指标 | 目标 |
|------|------|
| Delivery Rate | > 70% 项目到达 `delivered` |
| TTFAnchorPreview | P95 < 30min（≤5 章） |

---

## 8. 版本规划

### 8.1 MVP-A — 内部 dogfood（4–6 周）

- 无 Web UI 或极简 UI；CLI/API 驱动
- 单用户；MD 上传；INGEST → PLAN → 第 1 章；local Agent
- 验证：状态机、Artifact 版本、L1 校验、Sandbox 单项目
- **内置 Skill**：`web-video-presentation@1.2.2`（`skill.pack.json`）

### 8.2 MVP-B — 私有化 Web 版（+4–6 周，合计 8–10 周）

| 包含 | 不包含 |
|------|--------|
| Web 控制台（项目/审核/预览/时间线） | 多成员协作（F-PM-05） |
| MD + PDF；口播稿直传 | DOCX / URL（v1.1） |
| Plan + 第 1 章 + **逐章** + REGISTRY + VALIDATE | 并行模式 B/C |
| Sandbox iframe；F-SB-07 | 完整 URL 深链（F-SB-02 降为章节内跳转） |
| L1 硬门禁 + L2 报告 | Audio 全路径 |
| 交付 zip + 预览 + 录屏清单 | MP4 导出 |
| 配额硬上限 | 计费系统 |
| Cursor SDK **local** | Cloud SaaS（v1.2） |
| **内置 Skill 选择 + pin**（F-SK-01~04） | **自定义 Skill 上传**（F-SK-05~07，v1.1） |

### 8.3 v1.1

- Checkpoint Audio + TTS
- 并行章节（B/C）；完整 Sandbox 深链
- DOCX / TXT / URL ingest
- 成员角色；审核邮件
- 主题自定义
- **Skill 上传 / 管理**（F-SK-05~07）；素材上传（F-AST-02）

### 8.4 v1.2

- 托管 SaaS + Cloud Agent
- 企业 SSO；配额计费
- 云录屏辅助导出（若做）

---

## 9. 风险与依赖

| 风险 | 缓解 |
|------|------|
| Agent 不稳定 | L1 门禁 + 单章重跑 + 第 1 章锚定 + 规模限制 |
| Sandbox 成本 | 休眠、3 并发上限、审核 pin |
| 长文档质量差 | §1.6 规模 cap + REVIEW_SOURCE |
| Skill 脱节 | pin 版本 + 参考工程回归 |
| 「视频」预期落差 | §1.5 交付定义 + 文案规范 |
| 定性验收自动化过度承诺 | L1/L2 分级 |

**外部依赖**：Cursor SDK（MVP-A local）、PostgreSQL、Redis、S3 兼容存储、Docker。

---

## 10. 附录 A：Skill 阶段 → 平台阶段

| Skill Phase | 平台 Stage ID | 项目状态（节选） | 人工门禁 |
|-------------|---------------|------------------|----------|
| 1.1 识别输入 | `INGEST` | `ingesting` | 条件：`REVIEW_SOURCE` |
| 1.2 script + outline | `CONTENT_PLAN` | `content_plan` | → `awaiting_plan_review` |
| Plan 对齐 | `REVIEW_PLAN` | `awaiting_plan_review` | **Checkpoint Plan** |
| 2.1 脚手架 | `SCAFFOLD` | `scaffolding` | 含在 Plan |
| 2.2 第 1 章 | `CHAPTER_ANCHOR` | `chapter_anchor` | → `awaiting_anchor_review` |
| 第 1 章验收 | `REVIEW_ANCHOR` | `awaiting_anchor_review` | **硬验收** |
| 2.3 第 2~N 章 | `CHAPTER_BATCH` | `chapter_batch` | 逐章 `REVIEW_CHAPTER` |
| 注册表 | `CHAPTER_REGISTRY` | `chapter_batch` | 自动 L1 |
| Checkpoint Audio | `AUDIO_PREP` / `REVIEW_AUDIO` | `audio_review` | v1.1 |
| Phase 3 合成 | `AUDIO_SYNTH` | `audio_synth` | v1.1 |
| 构建校验 | `VALIDATE` | `validating` | — |
| 交付 | `DELIVER` | `delivered` | 可选签收 |

完整 `ProjectStatus` 枚举与 DESIGN §3.2 保持一致。

---

## 11. 已决议项（原开放问题）

| # | 问题 | 决议 |
|---|------|------|
| 1 | 口播稿直传 | **MVP-B 支持**；`ARTICLE` 可选；UI 明示双源/信息池降级 |
| 2 | Sandbox 形态 | **Gateway + 每项目容器**；MVP 3 并发上限 |
| 3 | Reviewer Agent | **L1 规则阻塞 + L2 LLM/Agent 报告不阻塞**；人工终审 |
| 4 | `chapters.ts` 谁维护 | 新增 **`CHAPTER_REGISTRY` 阶段**（F-PL-09），平台自动合并 |
| 5 | MVP 规模 | 默认 **≤5 章 / ≤60 step**；16 章工程为标杆非默认 |
| 6 | 自定义 Skill 何时做 | **v1.1 上传/管理**；MVP 仅 builtin + pin（§4.11） |

---

## 12. 附录 B：需求追踪

| 版本 | 评审项 | 处理 |
|------|--------|------|
| v0.2 | 交付物、MVP 裁剪、REGISTRY、L1/L2… | 见 v0.2 §12 |
| v0.3 | Skill 未入 PRD | §4.11 F-SK-* |
| v0.3 | MVP-B 命名歧义 | §1.7、§8.2 标题 |
| v0.3 | 单章/Plan 前驳回/半成品预览 | §3.4 |
| v0.3 | F-CFG-03 vs Skill Pack | 合并为 F-SK-* |
| v0.3 | F-NT-01 MVP-A/B | §4.10 分档验收 |
| v0.3 | 联合技术评审 B1–B6 | DESIGN v0.4 §5.6–5.7、§7.6 |
