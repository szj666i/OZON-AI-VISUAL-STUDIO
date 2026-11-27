# 总体技术架构方案 v1.0

- 状态：推荐方案，待用户审核。
- 已确认技术栈必须遵守最新截图；本文件新增的队列、存储、安全和部署项属于技术建议，未经用户确认不算既定决策。

## 1. 已确认技术基线

| 层级 | 选型 | 强制约束 |
|---|---|---|
| 前端 | Vue 3.5 + Element Plus 2.9 + ECharts 5.5 | UMD 文件放 `public/vendor/`，不打包，离线加载 |
| 后端 | Node.js 24 + 原生 `http` | 自写路由，不使用后端 Web 框架 |
| 数据库 | SQLite 3.51（用户截图选型） | 使用 Node 内置 `node:sqlite`，不使用 ORM、`better-sqlite3` 或原生 SQLite 扩展 |

此前 Python/FastAPI、PostgreSQL、SQLAlchemy、Uvicorn、Debian/Nginx 方案已被替代。生产 OS、反向代理和进程管理并未在最新截图中明确。

## 2. 需要用户确认的 Node/SQLite 版本冲突

截至 2026-11-27，Node.js 官方发布页显示 Node 24 LTS 最新安全版为 24.22.3，且该版本将内置 SQLite 更新至 3.54.1；Node v24.15.0 源码头文件显示 SQLite 3.51.3。前者是 2026-11-11 安全发布，后者是 2026-04-15 发布的旧版本。也就是说，“使用当前安全补丁 Node 24”与“内置 SQLite 必须精确为 3.51”不能同时满足。

推荐：
- 优先使用受支持的 Node 24 LTS 安全补丁版本；当前核验的 Node 24.22.3 是 2026-11-11 安全发布，内置 SQLite 3.54.1。
- 将 SQLite 3.51 视为原始选型基线，而不是必须锁定的精确内核版本；允许使用 3.54.1，保持 SQL 特性兼容并获得上游修复。
- SQLite 官方 CVE 页面列出 CVE-2026-11824/11822，修复版本为 3.53.2；3.51.3 低于该修复版本。虽然此类问题需要特定 FTS5/恶意数据库前提，仍不建议为了精确版本锁定旧 SQLite。
- 启动/部署验收执行 SQLite 版本探测（例如查询 `sqlite_version()`），记录真实版本。
- 如果 SQLite 3.51 是不可更改的精确要求，需用户明确接受旧版本风险或评估自定义构建；不建议固定旧 Node 安全补丁。

此项为 P-019，必须由用户确认。来源见 [Node 24.22.3 安全发布说明](https://nodejs.org/en/blog/release/v24.22.3/)、[Node v24.15.0 SQLite 头文件](https://raw.githubusercontent.com/nodejs/node/v24.15.0/deps/sqlite/sqlite3.h)、[Node v24 node:sqlite 文档](https://nodejs.org/docs/latest-v24.x/api/sqlite.html) 和 [SQLite 官方 CVE 列表](https://www.sqlite.org/cves.html)。

另：Node v24.19 文档将 `node:sqlite` 标记为 Stability 1.2 - Release candidate；`DatabaseSync` 的所有 API 同步执行，数据库操作会阻塞调用线程。推荐 DB Worker Thread 隔离同步数据库访问。架构必须隔离同步数据库访问，且后续开发需锁定 Node 版本并做回归测试。参考 [Node.js v24 node:sqlite 文档](https://nodejs.org/docs/latest-v24.x/api/sqlite.html)。

## 3. 总体逻辑架构

浏览器
→ 本地静态前端（Vue/Element Plus/ECharts UMD）
→ Node.js 原生 HTTP 服务
→ 自写路由层
→ 认证/权限与业务服务
→ 任务编排层
→ Ozon Seller API / 太极图像 API
→ SQLite 数据库与私有文件存储

建议模块：
1. Static UI：静态 HTML、Vue 3.5、Element Plus、ECharts。
2. HTTP Server：原生 `http`，请求解析、路由分发、统一响应和错误处理。
3. Auth：会话、密码校验、角色、store scope。
4. Product Service：商品查询、商品详情和字段映射。
5. Ozon Client：认证头、请求、分页、限流、重试、响应规范化。
6. Sync Service：全量/手动/定时同步及分项结果。
7. Image Generation Service：商品上下文、提示词快照、模型能力、太极 API 适配。
8. Review Service：审核、驳回、操作审计。
9. Upload Service：图片集计算、Ozon V2 回传、异步轮询和回读核验。
10. Task Service：任务持久化、租约、并发、重试和恢复。
11. Data Access：仅通过 Node 内置 `node:sqlite` 执行 SQL。
12. File Service：原图、参考图、输出图、缩略图、导出文件。
13. Audit/Observability：结构化日志、API 调用日志、健康状态和告警。

## 4. 前端架构

- 不使用 Vite/Webpack/Rollup 等构建打包流程作为前端交付链路。
- Vue、Element Plus、ECharts 的 UMD 文件固定版本并放入 `public/vendor/`。
- 页面通过本地静态文件加载，不依赖 CDN。
- 采用 Vue SPA 页面路由；路由方案可用 Vue Router UMD（是否引入需开发前确认），也可先使用轻量自写路由。
- 前端只调用本系统同源 HTTP API，不直接调用 Ozon/太极 API。
- 所有列表使用后端分页、筛选和排序。
- vendor 文件保留 license、来源版本和 SHA-256 清单。
- 离线是指前端依赖可本地加载；Ozon/太极 API 和远程图片下载仍需要网络。

## 5. 后端原生 HTTP 架构

- 使用 Node.js 24 原生 `http.createServer`。
- 路由注册、路径参数、查询参数、JSON 请求体限制、响应序列化和错误映射由项目自行实现。
- 不使用 Express、Koa、Fastify、NestJS 等框架。
- 不在 Route Handler 中写复杂业务；路由只做认证、参数校验、调用 Service、响应。
- API 统一前缀建议 `/api/v1`；成功响应和错误响应格式在 API 设计阶段统一。
- 设置请求体最大长度、请求超时、并发连接保护和安全响应头。
- 对图片上传使用流式写入和大小限制，不把大文件整体读入内存。

## 6. 数据库访问和事件循环隔离

`node:sqlite` 的 `DatabaseSync` 为同步 API。推荐使用一个专用 DB Worker Thread：
- DB Worker 独占 SQLite 数据库句柄。
- HTTP 主线程通过结构化消息请求 DB Worker 执行有限的、命名化数据操作。
- 业务模块不直接持有 DatabaseSync 句柄，不允许从多个模块随意创建数据库连接。
- DB Worker 对写操作串行化，事务边界清晰。
- Worker 线程只执行数据库操作，不执行图像 API 网络请求或长耗时图片处理。
- 若 DB Worker 故障，由主进程检测、重启并恢复连接；正在执行的事务回滚，任务状态由 job lease 恢复。
- 对查询设置分页、最大返回条数和执行耗时监控。

这是推荐方案；如用户希望更简单的单线程访问，必须以压测证明同步 DB 操作不会阻塞 HTTP 服务。

## 7. 后台任务与 Worker

推荐使用 SQLite 持久化任务表 + Node 内置 `worker_threads`，首期不引入 Redis/BullMQ：
- 所有耗时工作先落任务表，再由 Worker 领取。
- Worker 处理 Ozon/太极 API 网络调用（异步 I/O）和文件流。
- DB Worker 独立处理数据库事务。
- 任务使用 lease_owner、lease_until、heartbeat_at，服务崩溃后租约过期可重新领取。
- 一个店铺的全量同步同一时间最多一个。
- 生图批次拆分为商品子任务；每个商品/图片类型/输出组独立状态。
- 并发值按供应商限额和实测配置，默认保守，不能写死高并发。
- 服务重启后恢复 queued/retry_wait/lease 过期任务。
- 任务取消：未执行任务可立即取消；已提交供应商任务仅在供应商支持取消时调用取消接口，否则标记 cancel_requested，待结果返回后不自动回传。

## 8. 文件存储

首期建议本机私有目录（非 public）+ 存储抽象：
- 商品原图、运营参考图、生成结果、缩略图、ZIP 导出分别归档。
- 数据库保存 storage_key、MIME、尺寸、大小、SHA-256、来源和关联实体。
- 用户浏览器只能通过权限检查后的受控下载路由访问文件。
- 原图下载 Ozon URL 前执行域名 allowlist、HTTPS、DNS/IP 私网拦截和大小限制。
- 未来多服务器或容量增长时，再迁移到对象存储，不改变业务资产 ID。

## 9. 缓存

首期不引入 Redis：
- 商品列表、价格和任务状态以 SQLite 为准。
- 可使用进程内短时缓存保存静态配置、状态字典和模型能力信息。
- 任何可变商品数据都不允许出现长时间缓存与数据库不一致。
- 多实例/高并发需要时再评估 Redis；当前 SQLite 单文件架构不适合多节点共享写。

## 10. API 集成边界

- Ozon 和太极 API 均由 Node 服务端调用。
- Ozon Seller API 使用 Client-Id + Api-Key；凭证加密保存。
- 太极 API 适配器以正式文档为准，未知端点/模型/参数不预设。
- 外部 API 统一处理超时、错误分类、限流、重试和 request_id。
- 写操作必须有用户确认、请求快照、任务 ID 和结果核验。

## 11. 安全、部署和运维

详见：
- [安全与权限](security.md)
- [文件存储](file-storage.md)
- [队列与任务执行](queue-worker.md)
- [部署与运维](deployment-operations.md)

推荐单机部署，Linux + Nginx（或 Caddy）反向代理 + systemd 管理 Node 进程；该项为建议，不是用户已确认生产环境。SQLite 文件放本地持久化磁盘，不放网络共享盘。

## 12. 方案边界

已确认：前端、Node 原生 HTTP、自写路由、SQLite + node:sqlite、不用 ORM/原生扩展。
推荐待确认：DB Worker、SQLite job queue、私有本地文件目录、无 Redis、Linux + Nginx + systemd、角色权限方案。
未验证：太极 API、Ozon 店铺权限和实际响应、Node/SQLite 精确版本。
