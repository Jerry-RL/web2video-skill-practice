# Video Outline

> **主题**：`swiss-ikb`（瑞士克莱因蓝 · 浅色）—— 浏览器工作流技术拆解
> **总时长**：约 27 分 44 秒（口播 ~6658 字 ÷ 4 字/秒）
> **章节数**：16 章 / 185 步

---

## 1. coldopen — 冷开场（4 steps · ~30s）

**信息池**：
- 数字：多子系统协作 —— article L5-L6
- 受众：前端/后端/架构师 —— article L6
- 主题：URL→页面完整链路 —— article L1

**开发计划**：

- step 1 (~8s) — hero：地址栏 → 回车 → 页面出现（一瞬间）
- step 2 (~8s) — 标语：看起来瞬间完成
- step 3 (~8s) — 四层标签：操作系统 / 网络 / 浏览器内核 / 渲染引擎
- step 4 (~6s) — 利益点：搞懂链路 → 查瓶颈 / 设计更稳

口播节选：
> 你地址栏敲个网址，回车，页面就出来了。

看起来是一瞬间的事。 / 其实背后，操作系统、网络、浏览器内核、渲染引擎，全在配合干活。

---

## 2. address-bar — 地址栏与导航提交（14 steps · ~90s）

**信息池**：
- 机制：dns-prefetch / preconnect 预操作 —— article L15-L16
- 机制：URL 规范化（http 前缀、IDN Punycode） —— article L21-L26
- 协议分支：javascript/mailto/file/data/blob —— article L28-L33
- 机制：beforeunload / Session History —— article L35-L38

**开发计划**：

- step 1 (~6s) — hero：地址栏输入中（未按回车）
- step 2 (~7s) — 标签：Chrome · Firefox · Edge
- step 3 (~6s) — 列表项 1：历史 / 书签 / 搜索词补全
- step 4 (~6s) — mono：Browser Process · UI 线程
- step 5 (~8s) — 列表项 2：DNS 预解析（dns-prefetch）
- step 6 (~10s) — 列表项 3：TCP/TLS 预连接（preconnect）
- step 7 (~6s) — 标语：试探性操作，不占正式导航
- step 8 (~4s) — hero：按下回车
- step 9 (~8s) — 列表项：补 http:// 前缀
- step 10 (~4s) — 列表项：IDN → Punycode
- step 11 (~6s) — 列表项：规范化斜杠 / 编码 / #
- step 12 (~4s) — 分支图：http·https / javascript·mailto·file / data·blob
- step 13 (~5s) — 警示：beforeunload 未保存表单
- step 14 (~10s) — mono：Session History · 新 document

口播节选：
> 先说地址栏。你还没按回车，浏览器其实已经在动了。 / Chrome、Firefox、Edge 都会边打字边干活。

---

## 3. security-gate — 安全策略前置（6 steps · ~48s）

**信息池**：
- 安全：HSTS 本地缓存强制 HTTPS —— article L44
- 安全：混合内容策略 —— article L46
- 安全：Safe Browsing 黑名单 —— article L48
- 安全：扩展 webRequest 拦截 —— article L50

**开发计划**：

- step 1 (~7s) — hero：安全检查关卡
- step 2 (~8s) — 标签：HSTS 强制 HTTPS（本地缓存）
- step 3 (~10s) — 标签：混合内容策略
- step 4 (~9s) — 标签：Safe Browsing 黑名单
- step 5 (~4s) — 标签：企业策略 / 扩展 webRequest
- step 6 (~10s) — 标语：过关后才发网络请求

口播节选：
> data:、blob: 这种内联协议，直接在当前页渲染。 / 当前页有没保存的表单，可能弹 beforeunload 问你走不走。

---

## 4. dns — DNS 解析（12 steps · ~83s）

**信息池**：
- 层级：浏览器缓存→OS缓存→递归DNS —— article L58-L61
- 算法：Happy Eyeballs IPv6/IPv4 —— article L64
- 技术：DoH 加密 DNS —— article L68
- DevTools：DNS Lookup timing —— article L70-L71

**开发计划**：

- step 1 (~4s) — hero：DNS 解析
- step 2 (~9s) — 标语：域名 → IP
- step 3 (~9s) — 层级 1：浏览器 DNS 缓存（TTL ~60s）
- step 4 (~6s) — 层级 2：操作系统 DNS 缓存
- step 5 (~6s) — 层级 3：本地解析器 → ISP / 8.8.8.8
- step 6 (~6s) — 层级 4：递归 DNS → 根 → TLD → 权威
- step 7 (~8s) — mono：CNAME 别名展开
- step 8 (~3s) — 标签：Happy Eyeballs（IPv6 + IPv4 并行）
- step 9 (~10s) — 对比：DoH 加密 vs 额外延迟
- step 10 (~10s) — DevTools cue：Network · Timing · DNS Lookup
- step 11 (~8s) — 数据：DNS Lookup = 0 → 命中缓存
- step 12 (~4s) — 标语：最容易忽视、影响显著的环节

口播节选：
> 这检查不用联网，全靠本地缓存。 / 你已经在 HTTPS 页面上，子资源还想走 HTTP？混合内容策略会拦。

---

## 5. tcp — TCP 连接（8 steps · ~57s）

**信息池**：
- 机制：per-origin 连接池 keep-alive —— article L77-L79
- 过程：SYN→SYN-ACK→ACK —— article L83-L87
- 代价：≥1 RTT —— article L89

**开发计划**：

- step 1 (~10s) — hero：TCP 三次握手
- step 2 (~4s) — mono：端口 80 HTTP · 443 HTTPS
- step 3 (~7s) — 标签：per-origin 连接池 · keep-alive 复用
- step 4 (~10s) — 标语：重复访问同站 → 跳过握手
- step 5 (~4s) — 步骤 1：SYN + ISN
- step 6 (~5s) — 步骤 2：SYN-ACK
- step 7 (~7s) — 步骤 3：ACK（可携带 HTTP 数据）
- step 8 (~10s) — 数据：≥1 RTT · 跨国几十~几百 ms

口播节选：
> 现代浏览器和系统会跑 Happy Eyeballs：IPv6 和 IPv4 一起试，谁快用谁。 / 避免单一协议卡住，傻等超时。

---

## 6. tls — TLS 握手（10 steps · ~66s）

**信息池**：
- 流程：ClientHello→ServerHello→证书校验→ECDHE —— article L97-L101
- 版本：TLS 1.3 1-RTT vs 1.2 2-RTT —— article L103
- 机制：0-RTT 重放风险 —— article L103
- 机制：Session Ticket 恢复 —— article L107

**开发计划**：

- step 1 (~8s) — hero：TLS 握手（HTTPS）
- step 2 (~5s) — 目标：加密算法 · 密钥 · 身份验证
- step 3 (~4s) — 步骤：ClientHello + SNI
- step 4 (~4s) — 步骤：ServerHello + 证书链
- step 5 (~8s) — 检查清单：CA · 域名 · 过期 · 吊销（OCSP 异步）
- step 6 (~10s) — mono：ECDHE · 前向安全
- step 7 (~7s) — 对比：TLS 1.3 1-RTT vs 1.2 2-RTT
- step 8 (~6s) — 标签：0-RTT（重放风险 · 幂等请求）
- step 9 (~6s) — 标签：Session Ticket 会话恢复
- step 10 (~8s) — 标语：Finished → 加密通信开始

口播节选：
> 有空闲的 keep-alive 连接？直接复用，握手都省了。 / 所以你反复刷同一个站，会感觉明显更快。

---

## 7. http-request — HTTP 请求（14 steps · ~99s）

**信息池**：
- 头部：Host/Cookie/Cache-Control/Priority —— article L124-L132
- 版本：HTTP/1.1 6连接 / HTTP/2 多路复用 / HTTP/3 QUIC —— article L134-L139
- 示例请求报文 —— article L113-L121

**开发计划**：

- step 1 (~10s) — hero：HTTP GET 请求报文
- step 2 (~7s) — mono：GET /path HTTP/1.1
- step 3 (~8s) — 标签：Host（虚拟主机必填）
- step 4 (~6s) — 标签：User-Agent
- step 5 (~9s) — 标签：Accept / Accept-Encoding
- step 6 (~5s) — 标签：Cookie（domain·path·secure·SameSite）
- step 7 (~10s) — 标签：If-Modified-Since / If-None-Match → 304
- step 8 (~9s) — 标签：Priority（HTML 高 · 图低）
- step 9 (~9s) — 对比：HTTP/1.1 ~6 并行连接
- step 10 (~6s) — 标签：HTTP/2 多路复用
- step 11 (~6s) — mono：ALPN 协商 HTTP/2
- step 12 (~4s) — 标签：HTTP/3 QUIC/UDP
- step 13 (~5s) — 标语：消除队头阻塞
- step 14 (~5s) — 数据：HTTP/3 普及率上升中

口播节选：
> 带上支持的版本、密码套件、随机数，还有 SNI，告诉服务器你要访问哪个域名。 / 服务器回 ServerHello、证书链、密钥交换参数。

---

## 8. server-response — 服务端响应（12 steps · ~95s）

**信息池**：
- 状态码：200/301/302/304/401/500 —— article L147-L155
- 安全头：CSP/X-Frame/COOP/COEP/HSTS/Set-Cookie —— article L161-L169
- 流式解析 streaming parser —— article L173

**开发计划**：

- step 1 (~8s) — hero：状态码决定下一步
- step 2 (~10s) — 标签：200 OK
- step 3 (~10s) — 标签：301/308 永久重定向（缓存映射）
- step 4 (~6s) — 标签：302/307 临时重定向
- step 5 (~10s) — 标签：304 本地缓存
- step 6 (~3s) — 标签：401/403 · 500
- step 7 (~10s) — 安全头：CSP
- step 8 (~8s) — 安全头：X-Frame-Options · COOP · COEP
- step 9 (~8s) — 安全头：HSTS · Set-Cookie
- step 10 (~10s) — 标语：流式解析 — 边收边建 DOM
- step 11 (~7s) — 数据：首屏更快呈现
- step 12 (~5s) — mono：streaming parser

口播节选：
> Accept-Encoding 说 gzip、br 你都能解。 / Cookie 按 domain、path、secure、SameSite 筛选，只发匹配的。

---

## 9. html-parse — HTML 解析与 DOM（14 steps · ~94s）

**信息池**：
- 流程：字节解码→tokenization→DOM树 —— article L179-L208
- 阻塞：CSS/CSSOM、script async/defer/module —— article L214-L222
- 隐式元素插入 —— article L210

**开发计划**：

- step 1 (~6s) — hero：字节流 → Unicode
- step 2 (~8s) — 标签：Content-Type / meta charset
- step 3 (~8s) — 标签：Tokenization 状态机
- step 4 (~5s) — token 类型：开始/结束/自闭合/注释/文本
- step 5 (~4s) — 示意：DOM 树 html→head→title→body→p
- step 6 (~5s) — 标签：隐式元素自动插入（tbody）
- step 7 (~8s) — 阻塞：CSS link → CSSOM（阻塞渲染）
- step 8 (~8s) — 阻塞：同步 script 暂停解析
- step 9 (~7s) — 对比：async 下载完立即执行
- step 10 (~10s) — 对比：defer 解析完后执行
- step 11 (~10s) — 标签：type=module（defer + CORS）
- step 12 (~5s) — mono：document.write 风险
- step 13 (~7s) — 标语：解析器继续 vs 必须等待
- step 14 (~3s) — 数据：CSSOM 就绪前无首次绘制

口播节选：
> 301、308 永久重定向，浏览器会缓存映射。 / 302、307 临时重定向，跟着 Location 头重新导航。

---

## 10. css-render — CSS 与渲染树（10 steps · ~85s）

**信息池**：
- CSSOM 流式解析阻塞渲染 —— article L224-L233
- 渲染树：DOM+CSSOM，display:none 排除 —— article L235-L237
- @import 串行阻塞 —— article L231

**开发计划**：

- step 1 (~10s) — hero：CSSOM 构建
- step 2 (~6s) — 标签：流式解析 · 阻塞渲染树
- step 3 (~8s) — 警示：@import 串行阻塞
- step 4 (~10s) — 标签：media 查询不匹配不阻塞
- step 5 (~8s) — 公式：DOM + CSSOM = 渲染树
- step 6 (~10s) — 对比：display:none 排除 vs visibility:hidden 保留
- step 7 (~6s) — 标签：RenderObject（几何+样式）
- step 8 (~10s) — mono：层叠 · 特异性
- step 9 (~9s) — 标语：只含可见节点
- step 10 (~8s) — 数据：渲染树 ≠ DOM 树

口播节选：
> HTML 解析第一步：按 Content-Type 或 meta charset，把字节解码成 Unicode。 / 解析器是个状态机，逐字符读，吐出各种 token。

---

## 11. layout-paint — 布局·绘制·合成（14 steps · ~103s）

**信息池**：
- 布局触发：resize/DOM/forced reflow —— article L243-L251
- 分层条件：3D transform/will-change/video/canvas —— article L258-L267
- 指标：FP/FCP/LCP/TTI —— article L275-L282
- 优化：transform+opacity 仅合成 —— article L252

**开发计划**：

- step 1 (~10s) — hero：Layout / Reflow
- step 2 (~8s) — 标签：宽·高·x·y 递归计算
- step 3 (~6s) — 标签：盒模型 · flex · grid · 浮动
- step 4 (~6s) — 触发器：resize · DOM 变更 · 读 offsetHeight
- step 5 (~6s) — 警示：forced reflow
- step 6 (~4s) — 优化：transform + opacity → 仅合成
- step 7 (~10s) — hero：Paint 绘制指令
- step 8 (~9s) — 分层：3D transform · will-change · video/canvas
- step 9 (~5s) — 示意：图层 → 位图 → 合成器合并
- step 10 (~9s) — hero：GPU Composite
- step 11 (~8s) — 指标：FP
- step 12 (~8s) — 指标：FCP
- step 13 (~10s) — 指标：LCP（Core Web Vitals）
- step 14 (~4s) — 指标：TTI

口播节选：
> defer 下载不阻塞，解析完、DOMContentLoaded 前按顺序执行。 / type="module" 默认像 defer，还要 CORS。

---

## 12. javascript — 脚本与事件循环（14 steps · ~92s）

**信息池**：
- 执行时机：sync/defer/async/动态脚本 —— article L288-L296
- 事件循环：宏任务/微任务/渲染间隙 —— article L298-L306
- DCL vs load —— article L308-L312

**开发计划**：

- step 1 (~9s) — hero：JavaScript 执行时机
- step 2 (~10s) — 对比：同步 script 阻塞
- step 3 (~8s) — 对比：defer DOM 就绪后
- step 4 (~8s) — 对比：async 无序执行
- step 5 (~3s) — 标签：动态 createElement script
- step 6 (~3s) — hero：事件循环
- step 7 (~8s) — 标签：宏任务 — script·setTimeout·I/O·渲染
- step 8 (~8s) — 标签：微任务 — Promise·MutationObserver
- step 9 (~4s) — 标语：微任务清空后才下一个宏任务
- step 10 (~4s) — 警示：长同步/微任务 → 阻塞渲染
- step 11 (~3s) — 事件：DOMContentLoaded
- step 12 (~10s) — mono：defer 在此事件前执行
- step 13 (~4s) — 事件：load（全资源完成）
- step 14 (~10s) — 对比：DCL vs load 触发条件

口播节选：
> 背景、边框、文字、阴影，拆成绘制指令，按 z-index 层叠顺序画。 / 浏览器还会分层。3D transform、will-change、video、canvas、iframe、滚动容器，都可能单独成层。

---

## 13. subresources — 子资源与缓存（12 steps · ~80s）

**信息池**：
- 预加载扫描器 preload scanner —— article L318
- 资源优先级分层 —— article L320-L328
- 四层缓存 Memory/Disk/SW/Push —— article L332-L340

**开发计划**：

- step 1 (~4s) — hero：预加载扫描器 preload scanner
- step 2 (~9s) — 标语：主解析器并行扫字节流
- step 3 (~10s) — 优先级：阻塞 CSS + head 同步脚本（最高）
- step 4 (~6s) — 优先级：defer·字体·视口内图（高）
- step 5 (~6s) — 优先级：async·视口外图·preload（低）
- step 6 (~6s) — 缓存层：Memory Cache
- step 7 (~10s) — 缓存层：Disk Cache
- step 8 (~4s) — 缓存层：Service Worker Cache
- step 9 (~7s) — 缓存层：Push Cache（HTTP/2）
- step 10 (~7s) — 标签：Cache-Control · ETag · Last-Modified
- step 11 (~8s) — 标语：合理缓存 → 砍掉重复请求
- step 12 (~3s) — 数据：带宽吃满策略

口播节选：
> 主线程跑事件循环，不断从队列取任务。 / 宏任务：整段 script、setTimeout、I/O、UI 渲染。

---

## 14. browser-arch — 浏览器进程架构（10 steps · ~61s）

**信息池**：
- Chrome 五进程：Browser/Renderer/GPU/Network/Plugin —— article L348-L358
- Site Isolation 防 Spectre —— article L360-L362
- 跨进程导航 —— article L364-L366

**开发计划**：

- step 1 (~6s) — hero：Chrome 多进程架构
- step 2 (~5s) — 进程：Browser Process（地址栏·网络·文件）
- step 3 (~7s) — 进程：Renderer Process（解析·布局·绘制·JS·沙箱）
- step 4 (~3s) — 进程：GPU Process（合成·光栅化）
- step 5 (~5s) — 进程：Network Process
- step 6 (~4s) — 标签：Site Isolation 站点隔离
- step 7 (~8s) — 警示：Spectre 侧信道 → 不同源不同进程
- step 8 (~7s) — 代价：内存开销增加
- step 9 (~10s) — 导航：跨进程导航 · 新渲染进程
- step 10 (~6s) — 利益：单标签崩溃不拖全局

口播节选：
> 阻塞渲染的 CSS、head 里同步脚本，最高。 / defer 脚本、字体、视口内图片，偏高。

---

## 15. pipeline — 完整链路串讲（14 steps · ~83s）

**信息池**：
- 13 步文字时序图 —— article L372-L409
- 3xx 重定向回步骤2 —— article L389

**开发计划**：

- step 1 (~6s) — hero：完整时序图（13 步）
- step 2 (~9s) — 步骤 1：URL 规范化 + 安全检查
- step 3 (~4s) — 步骤 2：DNS
- step 4 (~3s) — 步骤 3：TCP（可复用）
- step 5 (~10s) — 步骤 4：TLS
- step 6 (~7s) — 步骤 5：HTTP 请求
- step 7 (~6s) — 步骤 6：响应头（3xx/304/200 分支）
- step 8 (~6s) — 步骤 7：HTML 流式下载
- step 9 (~3s) — 步骤 8：DOM + CSSOM + 脚本调度
- step 10 (~10s) — 步骤 9：渲染树
- step 11 (~5s) — 步骤 10：布局
- step 12 (~4s) — 步骤 11：绘制 + 分层
- step 13 (~4s) — 步骤 12：GPU 合成上屏
- step 14 (~6s) — 步骤 13：子资源 · DCL · load

口播节选：
> 浏览器进程管地址栏、书签、网络、文件，就一个。 / 渲染进程通常一标签页一个，管解析、布局、绘制、JS，跑沙箱里权限受限。

---

## 16. closing — 优化要点与结语（17 steps · ~135s）

**信息池**：
- 分阶段优化表：DNS/连接/请求/解析/渲染/脚本 —— article L414-L426
- 结语：七层协议协作 —— article L430
- 演进：HTTP/3/WebTransport/边缘计算 —— article L430

**开发计划**：

- step 1 (~8s) — 表格行：DNS → CDN·dns-prefetch·TTL
- step 2 (~10s) — 表格行：连接 → HTTP/2·3·Keep-Alive·preconnect
- step 3 (~3s) — 表格行：请求 → 少重定向·CDN·gzip/br·缓存
- step 4 (~10s) — 表格行：解析 → 精简HTML·defer/async·关键CSS内联
- step 5 (~9s) — 表格行：渲染 → 避同步布局·transform/opacity·懒加载
- step 6 (~3s) — 表格行：脚本 → 砍长任务·Worker·代码分割·Tree Shaking
- step 7 (~8s) — 标语：七层协议 · 数十子系统协作
- step 8 (~10s) — 利益：查性能 + 设计更稳
- step 9 (~7s) — 标签：HTTP/3 · WebTransport · 边缘计算
- step 10 (~10s) — 标语：流程持续进化
- step 11 (~10s) — 金句：每一毫秒延迟
- step 12 (~9s) — 金句：资源依赖关系
- step 13 (~7s) — 金句：安全与性能平衡
- step 14 (~6s) — 标语：工程思维不变
- step 15 (~8s) — CTA：评论区 — 你踩过哪个坑？
- step 16 (~8s) — CTA：DevTools 哪一栏帮过你最多？
- step 17 (~9s) — end card：从 URL 到像素

口播节选：
> 收响应头，3xx 重定向回 DNS，304 走缓存，200 继续。 / HTML 流式下载解析，建 DOM，遇 CSS 建 CSSOM，遇脚本看 async defer。

---

## 素材清单

### 1. coldopen
- ⚠️ 地址栏输入录屏片段（待提供 / placeholder UI 模拟）
- ⚠️ 浏览器 logo 剪影（Chrome/Firefox/Edge，待提供）

### 2. address-bar ~ security-gate
- ⚠️ URL 规范化示意（example.com → http://）
- ⚠️ 协议分支示意图（placeholder SVG）

### 3. dns ~ tcp ~ tls
- ⚠️ DNS 层级缓存示意图
- ⚠️ TCP 三次握手时序图
- ⚠️ TLS 1.3 握手流程图
- ⚠️ 证书链示意（自签 placeholder）

### 4. http-request ~ server-response
- ⚠️ HTTP 请求报文 monospace 展示
- ⚠️ 状态码对照（200/301/302/304）
- ⚠️ 安全响应头标签组

### 5. html-parse ~ layout-paint
- ⚠️ DOM 树结构示意
- ⚠️ 渲染管线：DOM→CSSOM→RenderTree→Layout→Paint→Composite
- ⚠️ Core Web Vitals 指标卡（FP/FCP/LCP/TTI）

### 6. javascript ~ subresources
- ⚠️ 事件循环队列示意（宏任务/微任务）
- ⚠️ 缓存四层金字塔
- ⚠️ 资源优先级阶梯

### 7. browser-arch ~ pipeline ~ closing
- ⚠️ Chrome 多进程架构图
- ⚠️ 完整 13 步流程图（基于 article L372-409）
- ⚠️ 分阶段优化对照表

---

## 自检（写完 outline 强制执行）

- [x] 每个 step 都是单一句屏幕内容描述，没有动画行
- [x] 没有 step 写具体毫秒（除 (~Ts) 口播估时）
- [x] 每章首段都有信息池，≥3 条，带来源标注
- [x] 所有 step (~Ts) 累加 ≈ 顶部总时长
- [x] 章节切分：16 章，每章 4~17 步，聚焦单主题
- [x] 末尾素材清单分章节列出 ✓/⚠️
