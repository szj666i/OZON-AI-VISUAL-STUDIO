# 2026-12-02｜桌面 Agent 接管与开发启动记录

## 1. 授权与范围

用户于 2026-12-02 下发《Ozon 智图工坊——正式开发交接指令》，正式授权桌面 Agent 在 AI 图像工作台专项 v1.2 范围内：

- 创建工程、编写源码、安装依赖、初始化数据库、执行迁移、启动本地测试服务、运行测试；
- 使用独立开发分支并向 GitHub 推送、通过 PR 阶段性交付；
- 真实收费生图、真实 Ozon 图片写入、生产部署和不可逆操作仍需用户单独授权。

本记录是 Phase 0 的项目接管凭证。

## 2. 仓库与分支

| 项 | 值 |
|---|---|
| 仓库 | szj666i/OZON-AI-VISUAL-STUDIO |
| 接管时远程方案分支最新提交 | `bd8e82b`（docs/assistant-plan-completion） |
| 已知基线提交 | `8df5eb5` |
| 本次开发分支 | `feature/ai-image-workbench`（从方案分支最新提交创建） |
| main | `81849e4`，未合并方案分支；本次不合并 main |

## 3. 本地环境实测（2026-12-02）

| 项 | 实测值 | 方案要求 | 结论 |
|---|---|---|---|
| Node.js | v24.14.0 | Node.js 24 | 满足大版本；低于方案提到的 24.22.3 安全补丁 |
| SQLite（node:sqlite） | 3.51.2 | SQLite 3.51 | 与 3.51 基线一致；低于 CVE-2026-11824 修复版本 3.53.2 |
| npm | 11.9.0 | — | 可用 |
| Git | 2.53.0 | — | 可用 |
| GitHub 连接 | SSH ed25519，已验证 szj666i | — | 可用 |

版本结论：

1. 本地运行时实际为 **Node 24.14.0 + SQLite 3.51.2**，与方案讨论中的 24.22.3 + 3.54.1 不同。
2. 3.51.2 满足原截图“SQLite 3.51”基线，但低于 SQLite 官方 CVE-2026-11824/11822 的修复版本 3.53.2。
3. 本地开发继续使用当前 Node；部署前建议升级到最新 Node 24 LTS 安全补丁并重新跑回归，届时内置 SQLite 会随之上移。**本次不擅自更改技术基线，不升级本机 Node。**
4. 启动时记录 `process.version` 与 `sqlite_version()`，并在健康检查中返回。

## 4. 文档冲突与处理

| 冲突 | 处理 |
|---|---|
| README/AGENTS/PROJECT_CONTEXT 仍有 “Plan-only 禁止写代码” 表述 | 以 2026-12-02 用户交接指令为准；历史表述保留不删，但不再阻止本次已授权开发 |
| 方案分支要求的 PR #2 未合并 | 开发分支基于 `docs/assistant-plan-completion` 最新提交，不合并 main |
| 文档写 Node 24.22.3/SQLite 3.54.1 | 以本机实测为准记录差异；不擅自替换技术选型 |
| 任务清单仍写 “未授权代码开发” | 本次接管后更新任务清单状态与开发阶段 |
| 商品管理页价格历史 | 当前仅保留展示字段；价格历史与写回不实现 |

## 5. 本次开发实施顺序（按交接指令）

Phase 0 接管与环境检查 → Phase 1 基础工程 → Phase 2 Ozon 商品管理 → Phase 3 太极 API 适配 → Phase 4 AI 图像工作台 → Phase 5 结果与审核 → Phase 6 Ozon 图片回传 → Phase 7 测试与部署准备。

## 6. 阻塞项登记（不阻塞基础工程）

| ID | 事项 | 当前处理 |
|---|---|---|
| B-01 | Ozon 真实店铺只读凭证 | 用 Mock/适配层开发，读取接口实现后待用户提供凭证联调 |
| B-02 | 太极 API Key、模型权限、测试预算 | 先实现适配层与 Mock，真实调用待用户授权 |
| B-03 | 太极参考图编辑契约未确认 | 入口保持 disabled，不假设 `/v1/images/edits` |
| B-04 | Ozon 图片 V2 完整 Schema/360 图 | 回传模块实现前专项核验，未确认前禁用真实回传 |
| B-05 | B/C 选项原文、库存口径、中文名来源 | 按保守默认实现，标记待确认 |
| B-06 | 生产部署环境 | 仅本地开发与测试，不做生产部署 |


## 7. Phase 1 交付状态（2026-12-02）

分支 `feature/ai-image-workbench`，首个提交 `4d2a281`。

已交付：

- 原生 Node HTTP 服务（`src/server.js`、`src/app.js`），自写路由、统一错误响应、CSP 与安全响应头、请求 ID。
- SQLite 迁移框架（`schema_migrations` + `001_init.sql`），DB Worker Thread 承载 `node:sqlite` 同步访问。
- 登录（scrypt）、会话 Cookie（仅存 token 哈希）、CSRF 双校验、admin/operator/viewer 角色表、店铺归属表。
- 店铺管理：AES-256-GCM 加密 Client-Id/Api-Key，`POST /v1/roles` 真实连接测试（主店返回 42 个角色），审计日志。
- 持久任务队列表结构（task_jobs/task_attempts），执行器待 Phase 1 收尾接入。
- Vue 3.5 + Element Plus 2.9 + ECharts 5.5 UMD 本地资源（`public/vendor/`），登录页、布局、总览、店铺页。
- `node:test` 测试 17 项全部通过（crypto / database / API）。
- 浏览器验收：登录成功、总览数据正确、店铺页显示主店连接正常。

已知技术决策：当前前端使用 Vue UMD 运行时模板编译（不引入打包体系），CSP 需允许 `'unsafe-eval'`；页面不插入用户 HTML，后续可改为预编译 render 函数收紧 CSP。

### Phase 1 收尾（第二轮）

- 任务队列执行器：SQLite 原子领取、租约与心跳、指数退避重试、取消/重试、启动时恢复过期任务；`system.echo` 演示处理器。
- 用户管理：新增用户、角色变更、启停用、管理员重置密码、本人改密（旧会话全部失效）。
- 私有文件存储：`assets` 表（迁移 002）、JPEG/PNG/WebP 文件头嗅探、15MB 上限、SHA-256、受控下载路由、店铺归属校验。
- Phase 1 测试合计 **30 项全部通过**（加密 6、数据库 4、API 8、用户 4、任务 5、资产 4）。
- 浏览器验收：任务中心、用户管理页面正常。

Phase 1 剩余：文件列表/预览 UI 接入、备份脚本、健康检查扩展（队列积压指标）。


## 8. Phase 2 进展（2026-12-02）

已完成商品主链路：

- Ozon Client（Header/超时/429 与 5xx 重试/错误分类）。
- 商品全量同步：`/v3/product/list` 游标分页 + `/v3/product/info/list` 批量详情，按 `(store_id, offer_id)` upsert。
- `products` / `sync_jobs` 表与同步统计；任务队列执行 `ozon.product_sync`。
- 商品列表/详情 API 与商品管理页面（搜索、分页、图片预览、详情弹窗、同步轮询）。
- 真实主店同步：**1,521 个商品，0 失败**，约 10 秒。
- 测试新增 3 项（同步/幂等/列表），累计 33 项通过。

Phase 2 收尾（本轮）：

- 分项同步：`/v4/product/info/attributes`（39,436 行）、`/v4/product/info/stocks`（2,953 行）、`/v1/product/rating-by-sku`（1,521 行）。
- 单商品同步：`POST /products/:id/sync`，补全 `/v1/product/info/description` 描述并刷新分项。
- 商品详情展示简介、属性、库存（fbs/rfbs）、内容评级；全部来自本地 SQLite。
- 测试 35 项通过。

待补：商品中文名维护、属性名称字典补全、库存按仓库展开。


## 9. Phase 3 进展（2026-12-02）

- 太极配置表（005）：Base URL、API Key 加密、启用状态、最近检查结果。
- 模型发现：`GET /v1/models`，模型快照 upsert；设置页可刷新模型列表。
- 文生图适配：`POST /v1/images/generations`，URL / Base64 双格式解析，401/403 转可读错误。
- 设置页「太极图像 API」卡片：保存、启用、模型列表。
- 测试累计 40 项通过。
- 阻塞：无真实 API Key 与测试预算，未发起真实收费调用；参考图编辑 endpoint 未确认，入口保持关闭。


## 10. Phase 4 进展（2026-12-02）

- 生成域数据模型（006）：批次、子任务、输出、模板/版本、API 调用日志。
- 商品上下文：名称、描述、属性、价格、库存快照；模板变量渲染与缺失项提示。
- 工作台：商品多选（单/批量）、图片类型（主图/场景/卖点）、模型、模板、运营话术、Mock 开关。
- Mock 全链路验证：批次 #1 成功，输出图片落盘至 assets，结果库可查看。
- 测试累计 45 项通过。
- 真实生图仍阻塞于太极 API Key/预算；参考图编辑入口保持关闭。


## 11. Phase 5 进展（2026-12-02）

- 审核记录表（007）与审核 API：通过/驳回、驳回理由必填、历史查询。
- 结果库支持勾选、单张下载、ZIP 批量导出（自研 ZIP writer，零依赖）。
- 审核中心页面：待审核/已通过/已驳回筛选，图片预览与审核操作。
- 浏览器验收：待审核 1 条 → 通过 → 队列清空；结果库勾选后 ZIP 按钮可用。
- 测试累计 50 项通过。


## 12. Phase 6 进展（2026-12-02）

- 图片集读取与本地快照（008），修正 Ozon `primary_photo` 为数组的实际返回。
- 回传预览：真实主店商品 7 张当前图 + 1 张生成图 → 目标 8 张，主图变更，删除 0。
- 真实写入默认关闭：需 `OZON_ALLOW_IMAGE_WRITE=1` 且管理员；未配置 `PUBLIC_BASE_URL` 时只生成预览（Ozon 需公网 URL）。
- 签名公开图片路由验证：200，仅允许 `generated_output`，链接 2 小时过期。
- 回传中心页面可用；测试累计 55 项通过。
- 阻塞：真实测试商品写入需用户单独授权；360/color_image Schema 待复核。


## 13. Phase 7 进展（2026-12-02）

- E2E 冒烟测试通过；测试累计 56 项。
- 备份脚本：VACUUM INTO 一致性快照 + storage 递归复制 + manifest；实测产物完整。
- 健康检查脚本与 npm scripts 接入。
- 运维手册 `docs/operations/runbook.md`、验收状态 `docs/testing/acceptance-status.md`。
- 已知环境问题：Node 24.14 在 Windows 上 `fs.cpSync` 崩溃（0xC0000409），备份脚本已改为自实现递归复制。
- 仍待授权：真实太极调用、真实 Ozon 图片写入、PUBLIC_BASE_URL 公网地址。


## 14. 日志与重试增强（2026-12-02）

- `/logs/sync`、`/logs/api`、`/logs/audit` 与同步日志页面；真实同步数据可见。
- 失败批次“重试失败子任务”，provider_mode 随批次保存，Mock 批次重试仍走 Mock。
- 任务中心自动刷新。
- 测试累计 59 项通过。


## 15. 结果对比与审核清单（2026-12-02）

- 迁移 010：输出收藏/废弃标记。
- `/outputs/:id` 详情含原图与提示词快照；结果库支持对比弹窗。
- 审核通过/驳回均可勾选五项清单，写入 `review_decisions.checklist_json`。
- 浏览器验收：对比弹窗正常；收藏/废弃过滤生效。
- 测试累计 62 项通过。


## 16. 回传历史与批次详情（2026-12-02）

- 回传历史：列表 + 详情（Ozon task_id、回读核验、错误）。
- 批次详情：子任务、事实快照、输出。
- 前端 `app.js`/`styles.css` 增加版本参数，修复验收时 hash 导航导致的旧脚本缓存问题。
- 测试累计 62 项通过。


## 17. 提示词预览与中文名（2026-12-02）

- `/generations/preview`：逐商品渲染模板/默认提示词，返回缺失变量，不产生批次。
- 批次取消：queued/retry_wait 子任务取消，运行中置 cancel_requested。
- 商品中文名 `PATCH /products/:id` 与详情页编辑。
- 模板版本下拉选择。
- 测试累计 68 项通过。


## 18. PR 交付（2026-12-02）

- 已创建 PR #3：https://github.com/szj666i/OZON-AI-VISUAL-STUDIO/pull/3
- 目标分支：`docs/assistant-plan-completion`（不合并 main）
- 内容：Phase 1–7 实现 + 文档 + 68 项测试
- 后续真实联调仍待用户授权。
