# Ozon 智图工坊

**OZON AI VISUAL STUDIO**

面向 Ozon 跨境电商运营的商品卡全流程优化平台。系统以 Ozon Seller API 和可验证的市场搜索数据为基础，覆盖商品同步、关键词研究、俄语商品内容优化、价格历史、AI 图片策划/生成、审核、结果管理和图片回传。

> **当前状态：ChatGPT 直接执行 Plan-only 全套方案完善。** 用户已明确要求由当前助手代替外部 Agent 完成方案；本阶段只修改方案文档，不写业务代码、不初始化工程、不运行服务。最终代码仍由 Agent 在用户另行授权后开发。

## 当前方案审核

- [Draft PR #2：Ozon 智图工坊完整方案 v1.0（Plan-only）](https://github.com/szj666i/OZON-AI-VISUAL-STUDIO/pull/2)
- [开放问题登记册](docs/development/open-questions.md)
- [方案阶段自查报告](docs/agent-handoff/plan-review-report.md)

## 项目知识库与跨聊天接续

**本 GitHub 仓库是 Ozon 智图工坊的唯一项目知识库。** 任何新聊天或 AI 开发助手都必须先读取：
1. [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md)：项目主上下文和当前状态。
2. [AGENTS.md](AGENTS.md)：AI/开发助手协作规则。
3. [决策记录](docs/decisions/decision-log.md)。
4. [开发任务清单](docs/development/task-list.md)。
5. [聊天记录归档](chat-history/README.md)。

所有实质性的需求、技术、数据库、决策、任务和进度变化都应同步到对应文档并提交 Git。详见[知识库维护规范](docs/knowledge-base-maintenance.md)。

## 项目目标

1. 通过 Ozon Seller API 同步店铺商品、图片、俄文商品卡信息、属性规格、价格、库存和内容评级。
2. 将商品数据保存到本地数据库，支持全量/增量同步及同步状态追踪。
3. 在商品管理页面选择单个商品或批量商品，调用太极图像生成 API 生成优化图。
4. 将商品原图、俄文商品名称、中文名称、商品描述、属性规格与运营人员提供的话术组合成模型输入。
5. 保持商品主体真实性；允许优化背景、光影、构图和使用场景，不得擅自改变商品本身。
6. 将图像工作台能力整合进 Ozon 智图工坊，统一商品上下文、任务、历史、文件、权限和数据库。
7. 对生成结果进行预览、管理和审核，再按审核策略回传到 Ozon 商品卡。
8. 对边界价格、划线价、促销限制、成本、申报价值五个字段保留历史变动记录。
9. 通过 Ozon Search Queries 和 Yandex Wordstat 进行双源关键词研究，严格区分搜索需求和 Ozon 转化证据。
10. 基于商品事实生成俄语标题、标签建议、两段描述、原始富文本 JSON 补丁和 8 张独立图片策划。

## 首期范围

- 商品管理：商品图片（支持放大查看）、Ozon Offer ID、Ozon SKU、俄文商品名称、中文商品名称、状态、后台最高价格、仓库库存、内容评级、创建日期。
- 商品数据：商品描述简介、属性和规格、原始图片；价格管理首期只读并跟踪五字段历史。
- 关键词研究：Ozon Search Queries（Premium 权限或后台导入）与 Yandex Wordstat（文件导入）。
- 商品卡优化：俄语标题、标签建议、详细描述、描述-1/2、原始富文本 JSON 定点补丁和 8 张独立图片提示词，首期草稿输出。
- 图片类型：主图优化、场景图、卖点图；完整工作流策划 8 类图片。
- 图像工作台：文生图（太极基础契约已取得，待模型实测）、参考图编辑（接口未确认前关闭）、单商品/批量生成、本地任务处理、历史记录、预览/下载、ZIP 和模型配置。
- 图片生成：使用太极图像生成 API；图像工作台功能在本项目中独立实现，不迁移原 PHP 工作台源码。
- 图片回传：通过 Ozon Seller API 更新商品图片。
- 数据管理：商品信息落库；普通字段按分项同步；price、old_price、min_price、net_price、declared_price 五字段保留历史。

## 已确认核心技术栈（最新版本）

| 层级 | 选型 |
|---|---|
| 前端 | Vue 3.5 + Element Plus 2.9 + ECharts 5.5 |
| 前端资源 | UMD 文件放在 `public/vendor/`，不打包，可离线运行 |
| 后端 | Node.js 24 + 原生 `http`，自写路由，不使用后端框架 |
| 数据库 | SQLite 3.51 |
| 数据库访问 | Node.js 内置 `node:sqlite`，零原生依赖，不使用 `better-sqlite3` |

本选型替代此前记录的 Python/FastAPI、PostgreSQL、SQLAlchemy、Uvicorn 和 Debian/Nginx 方案。当前推荐 SQLite 持久化任务队列 + worker_threads、私有本地文件存储、首期不引入 Redis；部署建议 Linux + Nginx/Caddy + systemd，均待用户审核。**版本冲突：Node 24.22.3 LTS 内置 SQLite 3.54.1，不是 3.51；需用户决定是否接受较新的内置 SQLite 版本。**详见[总体技术架构](docs/architecture/technical-architecture.md)。

## 当前已确认的产品决策

| 事项 | 当前决定 |
|---|---|
| 项目名称 | Ozon 智图工坊 / Ozon AI Visual Studio |
| 商品真实性 | 商品主体必须保持真实；允许调整背景、光影、构图和场景 |
| 生成模式 | 文生图基础接口已由文档确认，需真实模型实测；参考图编辑能力待太极确认，不作为已支持功能 |
| 操作模式 | 单商品与批量操作都支持，由运营选择 |
| 首期图片类型 | 主图优化、场景图、卖点图 |
| 图像工作台 | 参考原 PHP 工作台的功能逻辑，不使用、不迁移其源码；后续在本项目内独立编写 |
| 系统架构 | 统一用户、数据库、文件存储、任务队列和设置，不另建独立生图系统 |
| Ozon 店铺 | 目前一个店铺，未来可能增加多个 |
| 商品主货号 | 采用 Ozon Offer ID |
| 商品数据 | 商品管理页面数据必须落数据库，并提供同步 |
| 历史字段 | 最高价格、促销限制、成本、申报价值保留变动历史 |
| 普通字段 | 同步时覆盖更新，不额外保留历史版本 |
| 生图话术 | 由运营人员后续单独拟定，系统提供模板化管理能力 |
| 项目知识库 | 本仓库为唯一项目知识库；新聊天必须先读取 PROJECT_CONTEXT.md 和 AGENTS.md |

部分选择题只保留了 A/B/C 选项字母，原选项说明未完整出现在当前可见记录中。相关决策在文档中标记为待确认，不擅自推断。

## 仓库目录

- PROJECT_CONTEXT.md：跨聊天项目主上下文。
- AGENTS.md：AI/开发助手协作规则。
- chat-history/：项目讨论记录与决策脉络。
- docs/product/：项目定位、产品需求、商品管理和图像工作台需求。
- docs/architecture/：总体架构、数据库设计、Ozon API 和图像 API 集成方案。
- docs/development/：路线图与开发任务清单。
- docs/decisions/：已确认决策与待确认事项。
- docs/reference/：用户提供的 Ozon API 文档、界面参考说明。

## 文档入口

- [页面信息架构与交互规格](docs/product/ui-page-specification.md)
- [商品卡全流程优化方案](docs/product/product-card-optimization.md)
- [关键词研究接入方案](docs/architecture/keyword-research-integration.md)
- [价格管理方案](docs/architecture/price-management.md)
- [后续推进安排](docs/development/next-steps.md)
- [业务流程与状态机](docs/architecture/business-workflows.md)
- [队列与 Worker 方案](docs/architecture/queue-worker.md)
- [文件存储方案](docs/architecture/file-storage.md)
- [安全与权限方案](docs/architecture/security.md)
- [部署与运维方案](docs/architecture/deployment-operations.md)
- [Ozon API 核验记录（2026-11-27）](docs/reference/Ozon_API_核验记录_2026-11-27.md)
- [测试计划](docs/testing/test-plan.md)
- [功能验收标准](docs/testing/acceptance-criteria.md)
- [开放问题登记册](docs/development/open-questions.md)
- [后续 Agent 开发实施计划](docs/development/implementation-plan.md)
- [方案阶段自查报告](docs/agent-handoff/plan-review-report.md)

- [项目主上下文](PROJECT_CONTEXT.md)
- [AI/开发助手规则](AGENTS.md)
- [文档总目录](docs/README.md)
- [知识库维护规范](docs/knowledge-base-maintenance.md)
- [项目概述](docs/product/project-overview.md)
- [产品需求说明](docs/product/requirements.md)
- [商品管理需求](docs/product/product-management.md)
- [图像工作台功能需求](docs/product/image-workbench.md)
- [技术架构方案](docs/architecture/technical-architecture.md)
- [数据库设计草案](docs/architecture/database-design.md)
- [Ozon API 集成方案](docs/architecture/ozon-api-integration.md)
- [图像工作台与 API 集成方案](docs/architecture/image-generation-integration.md)
- [图像工作台参考功能拆解](docs/architecture/image-workbench-reference.md)
- [开发路线图](docs/development/roadmap.md)
- [开发任务清单](docs/development/task-list.md)
- [决策记录](docs/decisions/decision-log.md)
- [聊天记录归档说明](chat-history/README.md)
- [当前上下文可见聊天原文](chat-history/2026-11-27-visible-transcript.md)

## API 参考资料

仓库中的 Ozon API 文档来自用户于 2026-11-27 上传的资料：
- Ozon Seller API 中文接口总目录，资料整理日期 2026-11-15。
- Ozon 价格管理 API 说明，资料整理日期 2026-11-26。

接口索引是文档快照，不代表已验证当前店铺权限或每个接口的实时可用性。开发前仍需核对官方接口详情、请求参数、响应结构、权限和实际店铺返回。

## 安全原则

- Ozon Client-Id、Api-Key、太极 API Key、APP_KEY 等密钥只能保存在服务端环境变量或加密配置中。
- 禁止提交真实 .env、数据库、用户上传图片、生成图片、日志中的凭证或订单/客户隐私数据。
- 图片生成和 Ozon 回传必须有任务状态、逐项结果、错误记录和可重试机制。
- Ozon API 调用必须处理分页、限流、429、Retry-After、超时和部分失败。
- 图片回传前的审核策略尚待确认；在策略确认前，不应默认自动覆盖线上商品图片。

## 开发阶段与授权门槛

当前由 ChatGPT 直接完善方案。已纳入 Ozon API 目录、价格管理说明、太极 API 文档和商品卡全流程优化规范；Ozon Premium 权限、Wordstat 数据、太极实际模型/编辑能力和商品回传细节仍待验证。

**未经用户明确批准，不得编写代码。** 当前不启动外部 Agent；只有用户确认完整方案并另行授权后，才将代码开发交给 Agent。

## 开发约定

- 所有正式需求先更新 docs/，再进入开发。
- 图像工作台功能在 Ozon 智图工坊内部独立设计和编写，不导入原参考 PHP 项目的源码。
- 每个功能按独立任务提交 Git；重要阶段使用 Pull Request 或清晰的 commit message。
- 不把未经实测的接口字段、模型能力或业务规则写成已完成事实。
- 代码目录与文档目录统一维护在本仓库，后续版本迭代以 Git 历史为准。

## 当前下一步

1. 用户审核首版方案并确认高优先级开放问题。
2. 验证 Ozon Premium/Wordstat 数据源权限，并用太极专用 Key 完成模型列表和一次低成本文生图测试。
3. 核验 Ozon 图片 V2 完整 Schema、360 图处理和测试商品。
4. 确认 Node 24 与 SQLite 内置版本冲突的处理方式。
5. 完成方案定稿后，等待用户另行授权代码开发。
