# Ozon 智图工坊｜项目主上下文

> **2026-12-02 最新移交决定：** 用户要求直接移交桌面 Agent 进入 AI 图像工作台开发，并由当前聊天拟定交接指令。此前 Plan-only 约束对本聊天仍有效；桌面 Agent 接收到用户正式开发交接指令后，允许在 AI 图像工作台专项 v1.2 范围内创建工程、编写代码、安装依赖、初始化本地数据库、启动本地测试及执行测试。以下历史 Plan-only 表述不应阻止该已授权的桌面开发任务。真实收费生图、真实 Ozon 图片写入、生产部署及不可逆操作仍需单独授权。当前仅完成交接准备，尚无桌面 Agent 启动或源码完成的证据。详见 `chat-history/2026-12-02-desktop-agent-handoff.md`。

> 所有 ChatGPT 会话、AI 助手和开发者继续本项目时，必须优先读取本文件。

- GitHub：szj666i/OZON-AI-VISUAL-STUDIO
- 项目：Ozon 智图工坊 / Ozon AI Visual Studio
- 当前阶段：AI 图像工作台专项方案收敛（Plan-only；未获用户另行授权不得编写代码）
- 主分支：main

## 1. 知识库权威规则

本仓库是项目唯一知识库和跨聊天交接依据。

- 新聊天必须读取本文件和仓库相关文档，不能仅依赖当前聊天的模型记忆。
- 用户确认的新需求、规则、技术决策、范围变化和开发进度，必须同步到对应 GitHub 文件。
- GitHub 连接不可用或提交失败时，必须明确告知用户，不能声称已同步。
- 旧文档与用户最新明确决定冲突时，以用户最新明确决定为准，并同步修订相关文档和决策记录。
- 未确认内容标记为“待确认”；未经官方文档核验或店铺实测的 API 标记为“待验证”。
- 聊天原文、整理纪要、产品需求和技术方案应区分保存。
- 不保存 API Key、密码、真实店铺凭证、.env、数据库、用户上传/生成图片或其他秘密到 Git。

## 2. 新聊天启动流程

1. 读取 PROJECT_CONTEXT.md。
2. 读取 AGENTS.md。
3. 读取 README.md 和 docs/README.md。
4. 读取 docs/decisions/decision-log.md。
5. 读取 docs/development/task-list.md 和 roadmap.md。
6. 读取 chat-history/README.md 及最新聊天纪要。
7. 根据任务读取相关 PRD、架构、数据库和 API 文档。
8. 检查 GitHub main 最新提交及目标文件现状，再开始工作。
9. 简要告知用户当前状态、待确认事项和下一步；不要要求用户重复仓库已有信息。

## 3. 项目目标

当前版本只建设 AI 图像工作台及其必要的 Ozon 商品/图片接入能力：

1. 通过 Ozon Seller API 拉取店铺商品和商品图片。
2. 同步工作台需要的商品名称、简介、属性/特征/规格、状态、原始图片和必要列表字段。
3. 商品管理作为图像工作台支撑页面，数据保存到数据库，支持全量/手动同步；普通字段覆盖更新。
4. 以商品原图、简介、属性/特征/规格为依据，结合运营人员后续提供的话术，调用太极图像生成 API。
5. 首期生成主图优化、场景图和卖点图。
6. 支持单商品和批量图片生成。
7. 管理生成历史、预览、放大、下载、ZIP 导出、任务状态和失败重试。
8. 按确认后的审核规则，将图片回传到 Ozon 对应商品卡。
9. 记录回传状态，并重新读取 Ozon 图片信息进行核验。\n\n商品卡全流程优化、关键词研究、俄语标题/标签/描述、rich content JSON、独立价格管理及价格写回均为后续版本，不属于当前范围。

## 4. 已确认的产品决策

| 编号 | 决策 | 已确认内容 |
|---|---|---|
| D-001 | 项目名称 | Ozon 智图工坊 / Ozon AI Visual Studio |
| D-002 | 商品真实性 | 商品主体必须保持真实；允许调整背景、光影、构图和场景 |
| D-003 | 生成模式 | 两种模式都需要；当前需求文档按文字生图和参考图生图/图片编辑规划，参考图编辑 API 能力仍待验证 |
| D-004 | 操作模式 | 单商品和批量两种方式均支持，由运营人员选择 |
| D-005 | 首期图片类型 | 主图优化、场景图、卖点图 |
| D-006 | 生图话术 | 用户后续单独制定；系统需要支持模板化管理 |
| D-007 | 商品上下文 | 生成时读取商品卡简介/描述、特征、属性、规格和真实商品图片，并与运营话术组合提交给模型 |
| D-008 | 原生图工作台 | 太极 PHP 生图工作台只作功能逻辑参考，不使用、不复制、不迁移其源码 |
| D-009 | 图像模块架构 | 在 Ozon 智图工坊内部独立实现；与商品管理共用用户、数据库、文件存储、任务队列和系统设置 |
| D-010 | 店铺规模 | 当前一个 Ozon 店铺；架构为未来多个店铺预留隔离能力 |
| D-011 | 商品主标识 | 使用 Ozon Offer ID；SKU、product_id 等作为辅助平台标识 |
| D-012 | 商品管理界面 | 参考 Ozon Seller 后台；商品图片可放大，中文名称优先、俄文辅助 |
| D-013 | 商品字段 | 图片、Offer ID、SKU、中文/俄文名称、状态、后台最高价格、仓库库存、内容评级、创建日期 |
| D-014 | 商品数据持久化 | 商品管理页面数据全部落数据库 |
| D-015 | 同步规则 | 同步时新增新商品；普通字段覆盖更新 |
| D-016 | 价格历史 | price、old_price、min_price、net_price、declared_price 五字段保留每次变动历史，可在商品详情查看 |
| D-017 | GitHub 知识库 | 本仓库作为项目唯一知识库；不同聊天通过读取同一仓库延续项目 |
| D-018 | 聊天变更同步 | 每次有实质需求/决策/方案/任务变化时，更新相关文档、聊天纪要和 Git 记录 |
| D-019 | 方案先行与开发授权 | 当前聊天阶段只完成全套方案；后续由 Agent 编写代码。未得到用户明确批准前不得创建工程、编写/修改应用代码或启动开发 | 已确认 |
| D-020 | 前一版技术栈 | 原生 HTML/CSS/JavaScript + Python/FastAPI + SQLAlchemy + PostgreSQL 17 + Uvicorn + Debian 13/Nginx；已被 D-021 替代，不再作为当前选型 | 已被替代 |
| D-021 | 最新核心技术栈 | Vue 3.5 + Element Plus 2.9 + ECharts 5.5（UMD 放 public/vendor，不打包、可离线）；Node.js 24 + 原生 http（自写路由、不用框架）；SQLite 3.51 + Node 内置 node:sqlite（零原生依赖、不用 better-sqlite3） | 已确认 |
| D-022 | Agent 方案完善授权 | 用户选择 A，允许完善七项方案；只限 Plan-only，不允许编写代码 | 已确认 |
| D-023 | 方案执行方 | 用户明确要求当前 ChatGPT 代替外部 Agent 完成方案；不指派外部 Agent，继续只做文档和研究；代码仍由后续 Agent 在另行授权后开发 | 已确认 |\n| D-024 | 当前范围 | 当前只推进 AI 图像工作台及其必要的 Ozon 商品/图片接入、太极生图、任务/结果、审核和回传 | 已确认 |\n| D-025 | 后置模块 | 商品卡全流程优化、关键词研究、商品文案、rich content JSON、独立价格管理后续再开发 | 已确认 |\n| D-026 | 商品管理定位 | 商品管理是图像工作台的商品选择和上下文支撑页；此前确认的列表字段保留，不扩展为独立商品运营套件 | 已确认 |

## 5. 核心技术栈与数据库基线（以最新截图为准）

| 层级 | 已确认方案 |
|---|---|
| 前端 | Vue 3.5 + Element Plus 2.9 + ECharts 5.5 |
| 前端资源 | UMD 文件放在 public/vendor/，不打包，可离线运行 |
| 后端 | Node.js 24 + 原生 http，自写路由，不使用后端框架 |
| 数据库 | SQLite 3.51 |
| 数据库访问 | Node.js 内置 node:sqlite；零原生依赖，不使用 better-sqlite3 |

此前截图中的 PostgreSQL 17.11、SQLAlchemy、FastAPI、Uvicorn、Debian 13 + Nginx 选型已被用户后续提供的技术架构截图替代，不再作为当前项目技术基线。此前截图的数据库结构版本 69 也不再作为本项目要求。

推荐方案：SQLite 持久任务表 + worker_threads；单机私有文件存储；首期不引入 Redis；本地 SQLite 单写通道；Linux + Nginx/Caddy + systemd（待用户确认）。重要版本冲突：Node 24.22.3 LTS 内置 SQLite 3.54.1，Node v24.15.0 源码为 SQLite 3.51.3；需用户确认是否接受当前安全补丁对应的 SQLite 3.54.1。

## 6. 商品字段与价格映射

商品列表首期展示：
- 商品图片（缩略图，可点击放大）。
- Ozon Offer ID（主货号）。
- Ozon SKU（辅助标识）。
- 商品中文名称（主要展示）和俄文名称（可截断/折叠）。
- 商品状态。
- 卖家后台最高价格，不使用买家端商品页面价格。
- “在我的仓库里”库存信息。
- 内容评级。
- 创建日期。

此前价格 API 资料已记录五字段映射，但独立价格历史管理属于后续版本，不属于当前 AI 图像工作台范围。若商品列表需展示后台最高价格，按原需求保留 price 字段。五字段映射如下（未来价格模块使用）：

| 页面字段 | Ozon API 字段 |
|---|---|
| 边界价格/后台最高价格 | items[].price.price |
| 划线价 | items[].price.old_price |
| 促销与策略限制 | items[].price.min_price |
| 成本 | items[].price.net_price |
| 申报价值 | items[].price.declared_price |

五个字段变化时追加历史记录，至少保存旧值、新值、币种、来源、同步任务和变更时间。marketing_price 等买家/营销侧字段不得替代卖家设置字段。首期只读，不启用价格写回。

## 7. 当前 AI 图像工作台能力

- 图片类型：主图优化、场景图、卖点图。
- 模式：文生图基础接口已有文档；参考图编辑为目标能力，太极正式 endpoint/multipart 和模型权限确认前保持禁用。
- 操作：单商品和批量。
- 结果能力：历史、预览、放大、下载、ZIP 导出、失败重试。
- 生成上下文：商品原图、俄文名称、中文名称（如有）、商品简介、属性、特征、规格、图片类型、提示词模板和补充话术。
- 真实性限制：不得擅自改变商品结构、比例、颜色、材质、品牌标识、配件数量和实际功能；不得虚构配件、认证、参数或功能。
- 后续图片类型：使用方法、核心优势、商品细节、尺寸参数、Lifestyle、购买总结等，当前不开发。

## 8. Ozon API 资料和候选接口

仓库已保存用户提供的资料：
- docs/reference/Ozon_Seller_API_接口总目录_2026-11-15.md
- docs/reference/Ozon_价格管理_API说明.md

首期候选接口：
| 业务 | 接口 |
|---|---|
| 商品列表 | POST /v3/product/list |
| 商品详情 | POST /v3/product/info/list |
| 商品属性 | POST /v4/product/info/attributes |
| 商品描述 | POST /v1/product/info/description |
| 商品图片读取 | POST /v2/product/pictures/info |
| 商品图片回传 | POST /v2/product/pictures/import |
| 内容评级 | POST /v1/product/rating-by-sku |
| 价格读取 | POST /v5/product/info/prices |
| 价格写回 | POST /v1/product/import/prices（首期是否启用待确认） |
| FBS 仓库库存候选 | POST /v2/product/info/stocks-by-warehouse/fbs，须按店铺履约模式核验 |

API 文档索引不等于接口 Schema 和店铺权限已验证。开发时必须核对当前官方单接口文档、请求/响应结构、权限、分页、限流和实际店铺返回。

## 9. 当前待确认事项

完整问题清单见 [docs/development/open-questions.md](docs/development/open-questions.md)。高优先级包括：Ozon Premium 权限、Wordstat 数据获取、太极参考图编辑/模型权限、库存口径、图片 V2 360 图支持、Node/SQLite 版本冲突和 B/C 原选项含义。

1. 用户对“回传前是否必须人工审核”选择 B，但当前可见记录没有 B 对应的完整选项说明。
2. 用户对“图片输出结果如何管理”选择 C，但当前可见记录没有 C 对应的完整选项说明。
3. 用户对“Ozon 店铺接入方式”选择 C；已知当前一个店铺、未来可能多个，但 C 的原始定义不可见。
4. “在我的仓库里”的库存口径：总库存、指定仓库、FBS/rFBS 等。
5. 内容评级接口的真实响应字段和展示映射。
6. 商品创建日期字段的实际来源和时区处理。
7. 太极 API 参考图编辑端点/multipart 字段和模型能力；文生图基础路径已有文档，真实模型权限和响应仍需实测。
8. 任务队列/Worker、文件存储、缓存、SQLite schema migration、认证权限、生产操作系统/反向代理、进程管理和备份方案。
9. 中文商品名称的维护来源。
10. 首期是否提供价格写回 Ozon；目前已确认的是读取、落库和历史记录。
11. 用户/角色权限范围。

不得根据 B/C 字母自行猜测原选项含义。

## 10. 当前阶段与开发授权门槛

当前阶段是**ChatGPT 直接执行方案完善（Plan-only）**。用户已明确要求由当前 ChatGPT 会话代替外部 Agent 完成全套方案；当前不指派外部 Agent，也不开始代码开发。

在用户明确批准之前：
- 只允许研究、核验、设计和更新方案文档。
- 不得创建应用工程或源码目录，不得编写/修改业务代码、脚本、SQL DDL/migration、API Client 或 Worker。
- 不得安装依赖、初始化数据库、运行服务或调用真实 Ozon/太极 API。
- “继续讨论”“完善方案”“拆分任务”或创建 Draft PR 均不构成代码开发授权。

当前专项方案至少覆盖 AI 图像工作台 PRD、页面规格、业务流程、Ozon 商品/图片 API、太极 API、技术架构、数据库、文件/队列、安全权限、异常与重试、测试验收、部署运维和分阶段开发计划。

首版方案在 `docs/assistant-plan-completion` 分支，Draft PR #2：https://github.com/szj666i/OZON-AI-VISUAL-STUDIO/pull/2。只有用户审阅并明确确认完整方案，且另行授权代码开发后，才可启动代码开发 Agent。进度见 docs/development/roadmap.md 和 docs/development/task-list.md。

## 11. 主要文档导航

- 项目说明：README.md
- AI/开发助手规则：AGENTS.md
- 产品需求：docs/product/requirements.md
- 商品管理：docs/product/product-management.md
- 图像工作台：docs/product/image-workbench.md
- 商品卡全流程优化：docs/product/product-card-optimization.md
- 关键词研究：docs/architecture/keyword-research-integration.md
- 价格管理：docs/architecture/price-management.md
- 后续推进安排：docs/development/next-steps.md
- 技术架构：docs/architecture/technical-architecture.md
- 数据库：docs/architecture/database-design.md
- Ozon API：docs/architecture/ozon-api-integration.md
- 图像 API：docs/architecture/image-generation-integration.md
- 决策记录：docs/decisions/decision-log.md
- 开发清单：docs/development/task-list.md
- 聊天归档：chat-history/README.md
- 知识库维护规则：docs/knowledge-base-maintenance.md
- Agent 方案完善任务书：docs/agent-handoff/plan-only-agent-brief.md
- 页面交互规格：docs/product/ui-page-specification.md
- 业务流程：docs/architecture/business-workflows.md
- Ozon API 核验：docs/reference/Ozon_API_核验记录_2026-11-27.md
- 测试验收：docs/testing/test-plan.md、docs/testing/acceptance-criteria.md
- 开放问题：docs/development/open-questions.md
- 开发实施计划：docs/development/implementation-plan.md
- 方案自查报告：docs/agent-handoff/plan-review-report.md
- GitHub 方案跟踪 Issue：[#1 Plan-only 方案跟踪](https://github.com/szj666i/OZON-AI-VISUAL-STUDIO/issues/1)
- 首版方案 Draft PR：[PR #2](https://github.com/szj666i/OZON-AI-VISUAL-STUDIO/pull/2)

## 12. 聊天记录完整性说明

当前 ChatGPT 上下文有多个历史区段仅显示为“Skipped messages”，无法读取其中的原始文字。因此仓库会：
- 保存当前上下文实际可见的用户消息和可见决策。
- 对不可见的历史区段明确标记为缺失，不推测、不伪造。
- 保留现有整理纪要和已确认需求。
- 如用户后续提供 ChatGPT 完整导出记录，再补齐缺失原文并标注导入来源。

在取得原始完整导出之前，不能声称已恢复平台完整逐字聊天记录。


## 13. 2026-11-29 新资料与路线更新

本轮已学习并纳入：
- Ozon Seller API 接口总目录（2026-11-15）：267 条路径，基础 175、测试 85、Premium 7。搜索/分析端点属于 Premium；目录仅为索引，不能代替 Schema。
- Ozon 价格管理 API 说明（2026-11-26）：当前价格模型扩展为五字段 price、old_price、min_price、net_price、declared_price；首期只读，价格写回另行授权。
- 太极 API 文档（2026-11-29）：/v1/images/generations、GET /v1/models、Bearer 鉴权、分组权限、URL/Base64 输出、尺寸和费用日志规则已明确；参考图编辑与供应商异步任务未明确。
- 商品卡全流程优化：双源关键词、事实优先级、俄语标题/标签/双段描述、富文本 JSON 定点替换、8 张独立图片策划和最终合规检查。

新增核心文档：
- docs/product/product-card-optimization.md
- docs/architecture/keyword-research-integration.md
- docs/architecture/price-management.md
- docs/development/next-steps.md

此前综合方案路线已由用户于 2026-11-30 收敛：当前执行顺序改为 Ozon 商品/图片接口核验 → 太极文生图验证 → AI 图像工作台 → 结果管理/审核 → Ozon 图片回传和回读复核。商品卡优化、关键词、价格管理均后置。
