# Ozon 智图工坊

**OZON AI VISUAL STUDIO**

面向 Ozon 跨境电商运营的商品数据管理与 AI 商品视觉生产平台。系统以 Ozon Seller API 为商品数据来源，以太极图像生成 API 为图片生成能力，完成商品同步、图片创作、审核、结果管理和图片回传。

> **当前状态：完整方案设计阶段（仅文档工作）。** 当前聊天先把全套方案确定下来，后续才由 Agent 编写代码。没有用户明确确认并授权，不得初始化工程、编写或修改任何应用源码，也不得擅自启动 Agent。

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
8. 对最高价格、促销限制、成本、申报价值保留历史变动记录。

## 首期范围

- 商品管理：商品图片（支持放大查看）、Ozon Offer ID、Ozon SKU、俄文商品名称、中文商品名称、状态、后台最高价格、仓库库存、内容评级、创建日期。
- 商品数据：商品描述简介、属性和规格、原始图片。
- 图片类型：主图优化、场景图、卖点图。
- 图像工作台：文字生图、参考图生图/图片编辑、单商品生成、批量生成、后台任务处理、历史记录、图片预览/下载、ZIP 批量导出、模型和 API 配置。
- 图片生成：使用太极图像生成 API；图像工作台功能在本项目中独立实现，不迁移原 PHP 工作台源码。
- 图片回传：通过 Ozon Seller API 更新商品图片。
- 数据管理：商品信息落库；同步时普通字段覆盖更新；指定价格字段保留历史。

## 已确认核心技术栈（最新版本）

| 层级 | 选型 |
|---|---|
| 前端 | Vue 3.5 + Element Plus 2.9 + ECharts 5.5 |
| 前端资源 | UMD 文件放在 `public/vendor/`，不打包，可离线运行 |
| 后端 | Node.js 24 + 原生 `http`，自写路由，不使用后端框架 |
| 数据库 | SQLite 3.51 |
| 数据库访问 | Node.js 内置 `node:sqlite`，零原生依赖，不使用 `better-sqlite3` |

本选型替代此前记录的 Python/FastAPI、PostgreSQL、SQLAlchemy、Uvicorn 和 Debian/Nginx 方案；旧方案不再作为当前项目基线。任务队列/Worker、文件存储、缓存、SQLite schema migration、认证权限、生产环境、进程管理和备份仍待确定。Node.js 24 具体版本及内置 SQLite 引擎版本需在开发环境验收时核对。详见[总体技术架构](docs/architecture/technical-architecture.md)。

## 当前已确认的产品决策

| 事项 | 当前决定 |
|---|---|
| 项目名称 | Ozon 智图工坊 / Ozon AI Visual Studio |
| 商品真实性 | 商品主体必须保持真实；允许调整背景、光影、构图和场景 |
| 生成模式 | 文字生图与参考图生图两种模式均纳入需求，参考图编辑能力待 API 实测 |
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

当前只进行方案设计和文档完善。方案必须覆盖 PRD、业务流程、Ozon/太极 API 契约、技术架构、数据库物理设计、安全、异常处理、测试验收、部署运维和 Agent 开发任务拆分。

**未经用户明确批准，不得编写代码或启动 Agent 开发。** 用户明确确认方案并授权进入开发后，才按任务清单开展实现。

## 开发约定

- 所有正式需求先更新 docs/，再进入开发。
- 图像工作台功能在 Ozon 智图工坊内部独立设计和编写，不导入原参考 PHP 项目的源码。
- 每个功能按独立任务提交 Git；重要阶段使用 Pull Request 或清晰的 commit message。
- 不把未经实测的接口字段、模型能力或业务规则写成已完成事实。
- 代码目录与文档目录统一维护在本仓库，后续版本迭代以 Git 历史为准。

## 当前下一步

1. 确认待定的图片审核规则、图片结果管理规则及店铺接入方式的具体含义。
2. 确认太极 API 的文生图/参考图编辑能力、模型 ID、请求字段和返回结构。
3. 核验 Ozon 商品信息、库存、内容评级、图片回传接口的真实响应。
4. 完成 SQLite 3.51 数据库物理模型，并确定 schema migration、队列/Worker、文件存储等剩余架构组件。
5. 按本项目架构独立实现图像工作台，并与 Ozon 商品工作流集成。
