# 验收状态（2026-12-02）

分支：`feature/ai-image-workbench`。测试：`npm test` 共 **74 项**（含 E2E 冒烟、安全限流、性能、多店铺隔离）。

| 阶段 | 验收项 | 状态 | 证据 |
|---|---|---|---|
| Phase 1 | 登录/会话/CSRF/角色、店铺隔离、凭证加密、审计、任务队列、用户管理、私有文件存储 | ✅ | `tests/api.test.js`、`tests/users.test.js`、`tests/tasks.test.js`、`tests/assets.test.js` |
| Phase 2 | 商品全量同步、分项属性/库存/评级、单商品同步、描述、商品列表/详情 | ✅ | `tests/products.test.js`；真实主店 1,521 商品 0 失败 |
| Phase 3 | 太极配置加密、模型发现、文生图适配 URL/Base64、错误处理 | ✅（Mock/桩） | `tests/taiji.test.js`；真实调用未授权 |
| Phase 4 | 上下文构建、模板变量、批次/子任务、Mock 生图落盘、工作台/结果库页面 | ✅（Mock） | `tests/generation.test.js`；浏览器批次 #1 成功 |
| Phase 5 | 审核通过/驳回/理由必填/历史、单张下载、ZIP 导出 | ✅ | `tests/reviews.test.js` |
| Phase 6 | 图片集读取、目标集差异、回传预览、签名公开 URL、受控写入与回读核验 | ✅（预览/桩） | `tests/uploads.test.js`；真实主店 7→8 张预览 |
| Phase 7 | E2E 冒烟、备份/健康检查脚本、部署运维手册、安全清单 | ✅ | `tests/e2e.test.js`、`scripts/backup.mjs`、`docs/operations/runbook.md` |
| 加固 | 登录限流、生成图 URL SSRF 校验、安全自查、1,200 商品/20 商品批量性能 | ✅ | `tests/security.test.js`、`tests/perf.test.js`、`docs/operations/security-review.md` |
| 多店铺 | 店铺切换、商品/工作台/审核/回传/日志隔离、用户店铺授权 | ✅ | `tests/store-access.test.js`、`tests/generation.test.js`；备店 689 / 主店 1,944 商品 |
| 运维 | systemd/Nginx/启动脚本、metrics、健康队列、日志筛选 | ✅ | `deploy/`、`scripts/start.*`、`GET /system/metrics` |

## 未完成 / 待外部条件

- 真实太极收费生图：缺 API Key 与预算。
- 真实 Ozon 图片写入：需测试商品与单独授权，且需 `PUBLIC_BASE_URL`。
- 太极参考图编辑：接口契约未确认，入口保持关闭。
- Ozon 360 图 / color_image 回传规则：官方 Schema 待复核。
- 商品中文名维护、属性名称字典补全、生成版本对比等增强项。
