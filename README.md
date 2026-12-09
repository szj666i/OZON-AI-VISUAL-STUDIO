# Ozon 智图工坊

> **2026-12-02 最新移交决定：** 用户要求直接移交桌面 Agent 进入 AI 图像工作台开发，并由当前聊天拟定交接指令。此前 Plan-only 约束对本聊天仍有效；桌面 Agent 接收到用户正式开发交接指令后，允许在 AI 图像工作台专项 v1.2 范围内创建工程、编写代码、安装依赖、初始化本地数据库、启动本地测试及执行测试。以下历史 Plan-only 表述不应阻止该已授权的桌面开发任务。真实收费生图、真实 Ozon 图片写入、生产部署及不可逆操作仍需单独授权。当前仅完成交接准备，尚无桌面 Agent 启动或源码完成的证据。详见 `chat-history/2026-12-02-desktop-agent-handoff.md`。

**OZON AI VISUAL STUDIO**

面向 Ozon 跨境电商运营的 AI 商品图像工作台。当前阶段只聚焦：从 Ozon 同步商品与原始图片，调用太极图像 API 生成图片，管理生成任务与结果，人工确认后回传 Ozon，并追踪回传结果。

> **当前范围（2026-11-30）：仅推进 AI 图像工作台。** 商品卡全流程优化、关键词研究、俄语标题/描述、富文本 JSON、独立价格管理等暂缓到后续版本。相关方案文档保留作未来参考，不属于当前开发范围。

> **当前执行阶段：Phase 1–6 已实现，Phase 7 测试与部署准备。** 开发分支 `feature/ai-image-workbench`；单元/接口/E2E 测试 56 项通过。真实收费生图与真实 Ozon 图片写入仍需单独授权。

## 当前 GitHub 状态

- 方案分支：docs/assistant-plan-completion
- [Draft PR #2：AI 图像工作台专项方案](https://github.com/szj666i/OZON-AI-VISUAL-STUDIO/pull/2)
- [项目推进 Issue #1](https://github.com/szj666i/OZON-AI-VISUAL-STUDIO/issues/1)
- PR 未合并到 main；当前提交仅包含 Markdown 文档，不包含应用源码。

## 项目知识库与跨聊天接续

**本 GitHub 仓库是 Ozon 智图工坊的唯一项目知识库。** 任何新聊天或 AI 开发助手都必须先读取：
1. [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md)：项目主上下文和当前状态。
2. [AGENTS.md](AGENTS.md)：AI/开发助手协作规则。
3. [决策记录](docs/decisions/decision-log.md)。
4. [开发任务清单](docs/development/task-list.md)。
5. [聊天记录归档](chat-history/README.md)。

所有实质性的需求、技术、数据库、决策、任务、范围和进度变化都应同步到对应文档并提交 Git。

## 本地开发快速开始（Phase 1）

```bash
npm start          # 启动本地服务（默认 http://127.0.0.1:8790）
npm test           # 运行单元/接口测试
npm run migrate     # 查看/执行数据库迁移
npm run backup      # 备份数据库与私有文件
npm run healthcheck # 健康检查
```

首次启动会创建初始管理员（默认 `admin / admin123`，可用 `.env` 覆盖），数据库位于 `data/app.db`，私有文件目录为 `storage/`。复制 `.env.example` 为 `.env` 并设置 `APP_SECRET`，否则重启后会话与已加密凭证会失效。

本机实测运行时为 Node 24.14.0、内置 SQLite 3.51.2，与方案讨论中的 24.22.3 / 3.54.1 存在差异，详见 `docs/development/desktop-agent-takeover.md`。

## 已实现功能（Phase 1–6）

- 登录/角色/CSRF、店铺管理（凭证 AES-256-GCM 加密）、审计日志、持久任务队列、用户管理
- Ozon 商品全量同步（列表/详情/属性/库存/评级/描述）、商品列表与详情页
- 太极配置、模型发现、文生图适配层（URL/Base64）
- AI 图像工作台：单/批量、主图/场景/卖点、模板变量、Mock 全链路、结果落盘
- 审核中心（通过/驳回/理由/历史）、结果库（预览/下载/ZIP）
- Ozon 图片回传：图片集读取、目标集差异预览、签名公开 URL、受控真实写入与回读核验
- 备份/健康检查脚本、部署与运维手册：[runbook.md](docs/operations/runbook.md)
- 安全自查：[security-review.md](docs/operations/security-review.md)

## 当前唯一开发范围：AI 图像工作台

1. Ozon 店铺接入：当前一个店铺，架构预留未来多店铺。
2. Ozon 商品同步：同步工作台选择商品所需的商品标识、名称、简介、属性/规格、原始图片和状态。
3. 商品选择与上下文：商品管理页作为图像工作台入口，使用 Offer ID 为主标识，保留 SKU 等辅助标识。
4. AI 生图：太极文生图基础接口；参考图编辑作为目标能力，必须先验证供应商接口和模型权限。
5. 图片类型：首期主图优化、场景图、卖点图。
6. 操作方式：单商品和批量均支持，由运营人员选择。
7. 提示词：运营人员后续提供话术；工作台支持手动输入、模板化管理、预览和版本快照。
8. 任务中心：排队、执行、成功、失败、取消、部分成功、重试和中断恢复。
9. 结果库：预览、放大、原图对比、单张下载、ZIP 导出和版本追踪。
10. 审核：保存审核状态、审核人、时间和驳回原因；未得到明确确认前不自动回传。
11. Ozon 图片回传：图片集预览、写入、异步任务跟踪、逐商品结果和回读核验。
12. 店铺/太极配置、提示词模板、同步日志、API 日志和审计。

### 商品管理的定位

商品管理不是当前独立扩展项目，而是 AI 图像工作台的商品选择与上下文入口。此前确认的列表字段继续作为页面基线：图片（可放大）、Offer ID、SKU、中俄文名称、状态、后台最高价格、我的仓库库存、内容评级、创建日期。价格历史和独立价格管理不属于当前 AI 图像工作台开发范围。

## 当前明确后置的功能

以下需求并未取消，只是暂缓到后续版本：
- 商品卡全流程优化。
- Ozon Search Queries / Yandex Wordstat 关键词研究。
- 俄语标题、标签、商品描述生成。
- rich content JSON 定点修改。
- 8 张商品卡内容策划图。
- 独立价格管理、五字段历史管理界面和价格写回。
- 主图/场景图/卖点图以外的其他图片类型。

相关文档保留在仓库，但不得作为当前首期开发任务。

## 已确认核心技术栈

| 层级 | 选型 |
|---|---|
| 前端 | Vue 3.5 + Element Plus 2.9 + ECharts 5.5 |
| 前端资源 | UMD 文件放在 public/vendor/，不打包，可离线运行 |
| 后端 | Node.js 24 + 原生 http，自写路由，不使用后端框架 |
| 数据库 | SQLite 3.51（与 Node 内置版本存在待确认差异） |
| 数据库访问 | Node.js 内置 node:sqlite，零原生依赖，不使用 better-sqlite3 |

Node 24.22.3 LTS 内置 SQLite 3.54.1，不是 3.51；需用户决定是否接受当前安全补丁对应的内置版本。推荐 SQLite 持久任务队列 + worker_threads、私有本地文件存储、首期不引入 Redis；部署建议 Linux + Nginx/Caddy + systemd，均待最终确认。详见[总体技术架构](docs/architecture/technical-architecture.md)。

## 核心业务约束

- 商品主体必须保持真实；允许改变背景、光影、构图和场景。
- 商品原图、简介、属性、规格与运营话术共同构成生成上下文。
- 单商品与批量两种操作都要支持。
- 太极当前文档确认 GET /v1/models、POST /v1/images/generations、Bearer 鉴权、URL/Base64 输出；真实模型权限和调用仍待实测。
- 太极参考图编辑 endpoint/multipart 字段尚未确认；确认前不得将其标记为已支持。
- 太极当前文档没有 provider task_id 查询协议；不假设供应商异步轮询。
- Ozon 图片回传 V2 需核验完整 Schema、全量替换风险、360 图、逐商品错误和异步 task_id。
- 任何线上图片写入必须有明确操作确认；测试商品回传须另行授权。

## 文档入口

### 当前范围
- [AI 图像工作台专项 PRD](docs/product/requirements.md)
- [图像工作台功能需求](docs/product/image-workbench.md)
- [商品管理支撑页](docs/product/product-management.md)
- [页面信息架构与交互规格](docs/product/ui-page-specification.md)
- [后续推进安排](docs/development/next-steps.md)
- [业务流程与状态机](docs/architecture/business-workflows.md)
- [总体技术架构](docs/architecture/technical-architecture.md)
- [数据库设计草案](docs/architecture/database-design.md)
- [Ozon API 集成方案](docs/architecture/ozon-api-integration.md)
- [太极图像 API 集成方案](docs/architecture/image-generation-integration.md)
- [测试计划](docs/testing/test-plan.md)
- [功能验收标准](docs/testing/acceptance-criteria.md)
- [开发路线图](docs/development/roadmap.md)
- [开发任务清单](docs/development/task-list.md)
- [开放问题登记册](docs/development/open-questions.md)
- [决策记录](docs/decisions/decision-log.md)
- [方案阶段自查报告](docs/agent-handoff/plan-review-report.md)

### 后续阶段参考（当前不开发）
- [商品卡全流程优化方案](docs/product/product-card-optimization.md)
- [关键词研究接入方案](docs/architecture/keyword-research-integration.md)
- [价格管理方案](docs/architecture/price-management.md)

## API 参考资料

仓库保存用户提供的 Ozon Seller API 接口目录、价格管理说明和太极 API 文档。接口索引/文档不代表已验证当前店铺权限或每个接口实时可用性。实施前仍需核对官方接口详情、请求参数、响应结构、权限和真实店铺返回。

## 安全与开发授权

- Ozon Client-Id、Api-Key、太极 API Key 等密钥只能保存在服务端环境变量或加密配置中。
- 禁止提交真实 .env、数据库、用户上传图片、生成图片或日志中的凭证。
- API 调用必须处理分页、限流、429、Retry-After、超时和部分失败。
- 不得默认自动覆盖线上商品图片。
- **当前仅允许完善方案文档。** 用户另行明确授权前，不得编写代码、创建工程、安装依赖、初始化数据库、运行服务或调用真实 API。
