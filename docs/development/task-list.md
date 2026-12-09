# 开发任务清单

> **2026-12-02 最新移交决定：** 用户要求直接移交桌面 Agent 进入 AI 图像工作台开发，并由当前聊天拟定交接指令。此前 Plan-only 约束对本聊天仍有效；桌面 Agent 接收到用户正式开发交接指令后，允许在 AI 图像工作台专项 v1.2 范围内创建工程、编写代码、安装依赖、初始化本地数据库、启动本地测试及执行测试。以下历史 Plan-only 表述不应阻止该已授权的桌面开发任务。真实收费生图、真实 Ozon 图片写入、生产部署及不可逆操作仍需单独授权。当前仅完成交接准备，尚无桌面 Agent 启动或源码完成的证据。详见 `chat-history/2026-12-02-desktop-agent-handoff.md`。

## 当前阶段与授权门槛（强制）

当前处于**ChatGPT 直接完善方案阶段（Plan-only）**。用户明确要求由当前助手代替外部 Agent 完成全部方案；只允许需求审查、API 文档核验、技术/数据库/流程/安全/测试/部署设计和文档更新。

**当前 Plan-only 授权不包含代码开发：不得创建工程、编写或修改应用源码/脚本/迁移/Worker/API Client，不得安装依赖、运行服务或调用真实 API。** 任务清单中的实现任务仅用于未来规划，不代表已获得开发授权。代码开发须等用户审核完整方案后另行明确授权。

只有完整方案交付、用户明确确认并明确授权后，才将状态切换到代码开发阶段。

## A0. 完整方案阶段待交付
- [x] PRD 首版：页面、角色权限、字段、交互、业务规则和异常状态（待用户审核）。
- [x] 端到端业务流程及状态机首版。
- [ ] Ozon API 逐接口请求/响应契约和字段映射：部分 Schema 已核验，图片 V2/360 图与真实店铺验证待完成。
- [x] 太极文生图基础契约已依据 2026-11-29 文档整理；[ ] 参考图编辑 endpoint/multipart 和模型能力待太极确认。
- [x] 核心技术栈已确认：Vue 3.5 + Element Plus 2.9 + ECharts 5.5（UMD 放 public/vendor、不打包、可离线）；Node.js 24 + 原生 http（自写路由、不用框架）；SQLite 3.51 + Node 内置 node:sqlite（零原生依赖、不用 better-sqlite3）。
- [ ] 队列/Worker、文件存储、缓存、SQLite schema migration、认证权限、部署 OS/反向代理、监控和备份方案待用户确认；Node/SQLite 版本冲突待确认。
- [x] 数据库物理模型首版：字段、主外键、约束、索引和迁移策略（仅设计，未编写迁移代码）。
- [x] 文件存储、队列、Worker 和并发/限流推荐方案。
- [x] 用户角色、店铺隔离、密钥加密和审计安全方案。
- [x] 失败重试、幂等、取消、部分成功和补偿方案。
- [x] 测试计划、测试用例和功能验收标准首版。
- [x] 部署、监控、备份、恢复和回滚推荐方案（待用户确认）。
- [x] Agent 开发任务拆分、依赖关系、交付顺序和风险清单。
- [ ] 方案文档交叉检查并由用户正式确认。
- [ ] 用户明确授权进入代码开发。


状态说明：未开始 / 进行中 / 待确认 / 已完成。除明确标记外，任务均为未开始。

## A. 产品决策与知识库
- [x] 项目名称：Ozon 智图工坊。
- [x] 商品真实性边界。
- [x] 首期图片类型。
- [x] 单商品与批量均支持。
- [x] 商品主货号采用 Offer ID。
- [x] 当前单店铺，架构预留多店铺。
- [x] 商品数据落库与同步更新规则。
- [x] 四个价格字段保留历史。
- [x] 太极 PHP 工作台仅作功能参考，不迁移源码。
- [x] GitHub 仓库作为唯一项目知识库和跨聊天交接中心。
- [x] 建立 PROJECT_CONTEXT.md 和 AGENTS.md。
- [x] 建立聊天可见原文归档及完整性说明。
- [x] 建立知识库维护和跨聊天同步规范。
- [ ] 如需恢复不可见的历史聊天原文，导入 ChatGPT 完整导出记录。状态：待用户提供。
- [ ] 补全回传审核选项 B 的原始含义。状态：待确认。
- [ ] 补全图片结果管理选项 C 的原始含义。状态：待确认。
- [ ] 补全店铺接入选项 C 的原始含义。状态：待确认。
- [x] 确认前端、后端、数据库和数据库访问技术栈。
- [ ] 确定队列/Worker、文件存储、缓存、迁移工具、认证权限、进程管理、监控和备份。

## B. Ozon API
- [ ] 创建 Ozon API Client。
- [ ] 店铺 Client-Id / Api-Key 加密配置。
- [ ] 商品列表分页同步。
- [ ] 商品详情同步。
- [ ] 商品描述同步。
- [ ] 商品属性/规格同步。
- [ ] 商品图片读取。
- [ ] 商品图片回传。
- [ ] 后台价格同步。
- [ ] 仓库库存同步并确定统计口径。
- [ ] 内容评级同步并确认字段。
- [ ] 创建日期字段映射。
- [ ] API 限流、429、Retry-After 和重试。
- [ ] 逐项记录同步错误与任务结果。

## C. 商品管理
- [ ] 商品列表页。
- [ ] 商品图片缩略图和放大预览。
- [ ] Offer ID 与 SKU 展示。
- [ ] 中文/俄文名称展示。
- [ ] 状态标签。
- [ ] 后台最高价格。
- [ ] 仓库库存。
- [ ] 内容评级。
- [ ] 创建日期。
- [ ] 商品简介、属性和规格详情。
- [ ] 手动同步/刷新同步交互。
- [ ] 搜索、筛选和分页。

## D. 数据库
- [ ] stores。
- [ ] products。
- [ ] product_attributes。
- [ ] product_images。
- [ ] product_price_history。
- [ ] generation_jobs。
- [ ] generation_outputs。
- [ ] prompt_templates。
- [ ] sync_jobs。
- [ ] ozon_upload_jobs。
- [ ] audit_logs。
- [ ] 迁移脚本、索引和备份策略。

## E. 图像工作台
- [ ] 在最终技术栈中独立实现太极 API Client。
- [ ] 验证文生图端点、模型和权限。
- [ ] 验证参考图编辑端点、模型和 multipart 规则。
- [ ] 实现统一 API/模型配置页面和服务端密钥存储。
- [ ] 商品上下文 Prompt Builder。
- [ ] 提示词模板管理。
- [ ] 主图优化。
- [ ] 场景图生成。
- [ ] 卖点图生成。
- [ ] 单商品生成任务。
- [ ] 批量生成任务和后台 Worker。
- [ ] 任务进度、部分失败处理和失败重试。
- [ ] 生成历史和按商品/批次筛选。
- [ ] 图片预览、放大和单张下载。
- [ ] 多图 ZIP 导出。
- [ ] 参考图上传校验和私有文件存储。
- [ ] 商品主体真实性检查。

## F. 审核与回传
- [ ] 确认审核规则。
- [ ] 审核状态与操作日志。
- [ ] Ozon 图片导入请求。
- [ ] 回传逐商品结果。
- [ ] 回传后图片信息复核。
- [ ] 上传失败重试。

## G. 工程与部署
- [x] 核心前端、后端和数据库技术栈已由用户确认。
- [ ] 队列/Worker、文件存储、缓存、SQLite schema migration、认证权限、生产操作系统/反向代理、进程管理、监控和备份方案。
- [ ] 环境变量和密钥管理。
- [ ] Worker 部署与进程守护。
- [ ] 日志脱敏和审计。
- [ ] 自动化测试。
- [ ] 部署文档。
- [ ] 数据备份与恢复演练。

## H. 知识库持续维护
- [x] 每次实质项目讨论后更新 chat-history。
- [x] 同步更新相关 PRD、架构、数据库、decision-log 和 task-list。
- [x] 更新 PROJECT_CONTEXT.md 供新聊天接续。
- [x] 通过 Git commit 记录知识库变化。
- [x] 新聊天按 AGENTS.md 先读取仓库上下文。
- [ ] 对尚未取得原文的历史 Skipped messages 补充原始导出。状态：待用户提供。


## A1. Plan-only 方案完善状态（当前授权）

执行说明：由当前 ChatGPT 执行；只允许方案和 Markdown 文档，不允许任何应用源码、脚本、SQL DDL/migration 或运行服务。

- [x] 1. PRD 首版：页面清单、字段、交互、角色权限、业务规则、异常状态（待用户审核）。
- [x] 2. 技术架构首版：模块边界、队列/Worker、文件存储、缓存、安全、部署和运维；技术建议待确认。
- [x] 3. 数据库物理模型首版：字段、约束、索引、金额精度、事务、迁移、备份；未写 DDL。
- [ ] 4. Ozon API 对接：主要路径和部分 Schema 已核验；图片 V2/360 图和真实店铺实测仍待完成。
- [x] 5. 太极 API 文档已取得并更新适配方案；文生图基础契约已明确。参考图编辑、真实模型权限和调用实测仍待验证。
- [x] 6. 业务流程与状态机首版：同步、生图、审核、回传、核验、历史和异常。
- [x] 7. 测试计划与验收标准首版；真实环境验证待授权。
- [x] 建立开放问题登记册：docs/development/open-questions.md。
- [x] 制定后续 Agent 开发任务依赖、阶段顺序和交付计划（只写计划，不执行）。
- [x] 跨文档一致性检查首轮：PRD、Ozon API、价格、太极、DB、流程、测试和开放问题已更新；仍需最终审阅。
- [x] 已提交方案 Draft PR #2 和首版自查报告；等待用户审核，不得合并。


GitHub Agent 任务入口：[#1 完成 Ozon 智图工坊七项完整方案](https://github.com/szj666i/OZON-AI-VISUAL-STUDIO/issues/1)。


方案文档导航：
- PRD：docs/product/requirements.md
- 页面规格：docs/product/ui-page-specification.md
- 技术架构：docs/architecture/technical-architecture.md
- 数据库：docs/architecture/database-design.md
- Ozon API：docs/architecture/ozon-api-integration.md
- 太极 API：docs/architecture/image-generation-integration.md
- 流程：docs/architecture/business-workflows.md
- 测试：docs/testing/test-plan.md、docs/testing/acceptance-criteria.md
- 开放问题：docs/development/open-questions.md
- 开发计划：docs/development/implementation-plan.md
- 自查报告：docs/agent-handoff/plan-review-report.md


## A2. 2026-11-29 新资料纳入与下一步（Plan-only）

- [x] 学习 Ozon Seller API 267 路径索引，标记 Premium 搜索/分析端点。
- [x] 学习 Ozon 价格管理说明，将 price/old_price/min_price/net_price/declared_price 五字段纳入方案。
- [x] 学习太极 API 文档，确认 /v1/images/generations、GET /v1/models、Bearer、URL/Base64、模型分组和费用规则。
- [x] 学习商品卡全流程规范，建立商品卡优化方案。
- [x] 建立关键词研究、价格管理、商品卡优化、下一步安排文档。
- [ ] 获取 Ozon 只读凭证并核验 /v1/roles、Premium 权限和关键 Schema。
- [ ] 获取太极专用 Key 和预算，执行 GET /v1/models + 一次低成本 n=1 文生图。
- [ ] 确认 Wordstat 导出、首个试点商品和原始富文本 JSON。
- [ ] 确认标签字段、图片规格、参考图编辑接口和回传 V2 规则。
- [ ] 完成高优先级业务决策；用户审核方案并另行授权代码开发。

详见 `docs/development/next-steps.md`。


## Phase 1 · 基础工程（2026-12-02 启动）

授权依据：`docs/development/desktop-agent-takeover.md`。分支：`feature/ai-image-workbench`。

- [x] 原生 Node HTTP 服务、自写路由、统一错误与安全响应头。
- [x] SQLite 迁移框架（schema_migrations + 版本化 SQL），DB Worker Thread 隔离同步访问。
- [x] 用户登录、scrypt 密码哈希、会话 Cookie、CSRF 校验、admin/operator/viewer 角色表。
- [x] 店铺管理：新增店铺、AES-256-GCM 加密保存 Client-Id/Api-Key、连接测试（/v1/roles）。
- [x] 审计日志表与登录/店铺操作记录。
- [x] 持久任务队列表结构（task_jobs/task_attempts），Worker 执行器待接入。
- [x] Vue 3 + Element Plus + ECharts UMD 本地资源、登录页、布局、总览与店铺页。
- [x] 单元与接口测试 17 项通过（node:test）。
- [x] 任务队列 Worker 执行器与租约恢复（claim/heartbeat/retry/cancel/recover）。
- [x] 用户管理页面、角色变更、停用与密码重置。
- [x] 私有文件存储（assets 表 + 受控下载路由 + 图片嗅探/大小限制）。


## Phase 2 · Ozon 商品接入（2026-12-02 启动）

- [x] Ozon API Client：统一 Header、超时、429/5xx 有限重试、错误分类。
- [x] 商品全量同步：/v3/product/list 游标分页 + /v3/product/info/list 批量详情，upsert 入库。
- [x] products / sync_jobs 表（迁移 003），记录同步统计。
- [x] 商品列表 API：搜索（Offer ID/SKU/名称）、分页、状态筛选。
- [x] 商品详情 API：图片数组、价格、状态、原始 JSON。
- [x] 商品管理页面：列表、图片预览、搜索、同步任务轮询、详情弹窗。
- [x] 真实主店只读同步验证：1,521 个商品，10 秒完成，0 失败。
- [x] 商品属性 / 描述 / 库存 / 内容评级分项同步（属性 39,436 行、库存 2,953 行、评级 1,521 行实测）。
- [x] 单商品重新同步（含描述补全）；[ ] 中文名维护。
- [x] 商品详情展示简介/属性/规格/库存/评级。


## Phase 3 · 太极 API 适配（2026-12-02 启动）

- [x] 太极配置：Base URL / API Key（AES-256-GCM 加密）、启用开关、连接检查状态。
- [x] 模型发现：GET /v1/models，令牌可见模型写入 taiji_models 快照。
- [x] 文生图适配层：POST /v1/images/generations，解析 data[].url 与 b64_json。
- [x] 太极设置页面（店铺设置内）与模型列表展示。
- [x] 测试覆盖：配置加密/脱敏、URL 校验、模型 upsert、URL+Base64 解析、401 错误。
- [ ] 真实 API Key 联调（等待用户提供凭证与预算）。
- [ ] 生成结果下载落盘与费用记录（Phase 4 接入）。
- [ ] 参考图编辑适配（待太极确认 endpoint）。


## Phase 4 · AI 图像工作台（2026-12-02 启动）

- [x] generation_batches / generation_tasks / generation_outputs / prompt_templates / api_call_logs 迁移 006。
- [x] 商品上下文构建：名称/描述/属性/价格快照，`{{变量}}` 模板渲染与缺失标记。
- [x] 提示词模板：创建、版本追加、变量说明。
- [x] 单商品/批量批次：每商品独立子任务与事实构建。
- [x] 任务队列执行 `image_generation_item`，Mock 提供方全链路（生成→落盘→输出→批次状态）。
- [x] 工作台页面：选商品、图片类型、模型、模板、话术、Mock 开关、结果预览。
- [x] 结果库页面：输出图片网格与审核/回传状态。
- [x] 测试累计 45 项通过。
- [ ] 真实太极模型调用（等待 Key 与预算）。
- [ ] 参考图编辑（待太极确认 endpoint）。
- [ ] 生成结果审核状态流转（Phase 5）。


## Phase 5 · 结果与审核（2026-12-02 启动）

- [x] review_decisions 迁移 007，审核记录 append-only。
- [x] 审核 API：通过/驳回（驳回必填理由）、重复通过拦截、审核历史。
- [x] 结果库：筛选、勾选、单张下载、ZIP 批量导出（自研 store-only ZIP，无第三方依赖）。
- [x] 审核中心页面：待审核/已通过/已驳回、图片预览、通过/驳回弹窗。
- [x] 结果库页面：多选 + 批量 ZIP + 单张下载。
- [x] 测试累计 50 项通过。
- [ ] 原图对比、版本追踪、收藏/废弃。
- [ ] 审核清单字段（主体/比例/颜色/文字）细化。
- [ ] 回传队列衔接（Phase 6）。


## Phase 6 · Ozon 图片回传（2026-12-02 启动）

- [x] product_images / ozon_upload_jobs / ozon_upload_items 迁移 008。
- [x] 图片读取：/v2/product/pictures/info 归一化 primary_photo 数组，保存主图/画廊/颜色/360。
- [x] 目标图片集构建与差异：replace_main / append / replace_all，主图与顺序差异。
- [x] 回传预览（Dry-run）：当前集→目标集→V2 payload，默认不写线上。
- [x] 真实写入开关：OZON_ALLOW_IMAGE_WRITE=1 + 管理员；V2 import → task_id 轮询 → 回读核验。
- [x] 签名公开图片 URL（PUBLIC_BASE_URL + HMAC），供 Ozon 拉取；未配置时仅预览。
- [x] 回传中心页面：策略选择、差异预览、目标图片集、payload 预览。
- [x] 测试累计 55 项通过。
- [ ] 真实测试商品回传（等待用户单独授权）。
- [ ] 360 图/color_image 回传规则官方 Schema 复核。


## Phase 7 · 测试与部署准备（2026-12-02）

- [x] E2E 冒烟：店铺 → 商品 → Mock 生图 → 审核 → 回传预览。
- [x] 测试累计 56 项通过（单元/接口/集成/E2E）。
- [x] 备份脚本（SQLite VACUUM INTO + 私有文件递归复制 + manifest）与健康检查脚本。
- [x] 部署运维手册：运行时基线、环境变量、systemd/Nginx、备份恢复、真实写入流程、安全清单、故障排查。
- [x] 验收状态表 docs/testing/acceptance-status.md。
- [x] README 更新为当前实现状态。
- [ ] 真实太极调用、真实 Ozon 写入（等待授权与公网地址）。
- [ ] 监控告警、恢复演练记录、性能压测。


## Phase 7 补充 · 可观测性与重试（2026-12-02）

- [x] 同步日志 / API 调用日志 / 操作审计 API 与页面（API 与审计仅管理员）。
- [x] 生成批次失败子任务重试（保留 Mock/真实模式，attempt 重置）。
- [x] 任务中心 5 秒自动刷新。
- [x] 测试累计 59 项通过。


## Phase 5 补充 · 结果对比与标记（2026-12-02）

- [x] 结果详情：原图 vs 生成图对比、提示词快照。
- [x] 收藏 / 废弃标记；默认隐藏已废弃，可切换显示。
- [x] 审核清单（主体/比例/颜色/文字/卖点）随审核记录保存。
- [x] 测试累计 62 项通过。


## Phase 5/6 补充 · 历史与批次（2026-12-02）

- [x] 回传历史列表：策略、预览/真实、状态、核验计数、逐商品 task_id 与回读结果。
- [x] 批次详情弹窗：子任务状态、模型、事实快照、错误与输出图片。
- [x] 前端资源加版本号，避免部署后浏览器缓存旧 app.js。


## Phase 4/2 补充 · 预览、版本与中文名（2026-12-02）

- [x] 生成前提示词预览（模板/默认提示词，逐商品，不落库）。
- [x] 模板版本选择（选择模板后切换 vN 版本）。
- [x] 批次取消（排队子任务全部取消，运行中标记 cancel_requested）。
- [x] 商品中文名维护（详情页编辑保存）。
- [x] 测试累计 68 项通过。


## Phase 1 补充 · 店铺授权与任务详情（2026-12-09）

- [x] 用户-店铺授权：GET/PUT `/users/:id/stores`，管理员按店铺勾选。
- [x] 运营人员仅能访问已授权店铺；取消授权即时生效。
- [x] 任务详情弹窗：payload、尝试记录、错误。
- [x] 测试累计 72 项通过。


## 多店铺切换（2026-12-09）

- [x] 顶部店铺切换器，选择结果持久化到 localStorage。
- [x] 商品/工作台/审核/结果库/回传/日志按 store_id 隔离。
- [x] 同店同步互斥（不同店铺可并行），/outputs 支持 store_id 过滤。
- [x] 备店 `shop3`（3152558）真实同步 689 商品，主店 1,944 商品互不影响。


## 部署与监控（2026-12-09）

- [x] systemd 单元、Nginx HTTPS 示例、Linux/Windows 启动脚本。
- [x] `GET /api/v1/system/metrics`：表计数、数据库大小、存储占用、磁盘剩余（管理员）。
- [x] 健康检查增加队列 queued/running/failed。
- [x] 同步日志按状态过滤。


## 多店铺与体验收尾（2026-12-09）

- [x] 批次历史列表（按店铺）与批次详情联动。
- [x] 多店铺隔离测试：商品、批次按 store 过滤。
- [x] 测试累计 74 项通过。
