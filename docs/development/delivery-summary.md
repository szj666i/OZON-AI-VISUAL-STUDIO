# 阶段交付说明（2026-12-02）

## 1. 交付概览

| 项 | 值 |
|---|---|
| 仓库 | szj666i/OZON-AI-VISUAL-STUDIO |
| 开发分支 | `feature/ai-image-workbench` |
| 基线 | `docs/assistant-plan-completion` @ `bd8e82b` |
| 测试 | `npm test` 74 项通过 |
| 运行 | `npm start` → `http://127.0.0.1:8790` |
| PR | [#3 feat: AI 图像工作台 Phase 1–7](https://github.com/szj666i/OZON-AI-VISUAL-STUDIO/pull/3)（基于 `docs/assistant-plan-completion`，未合并） |
| 文档 | `docs/operations/runbook.md`、`docs/operations/security-review.md`、`docs/testing/acceptance-status.md` |

## 2. 分阶段交付

### Phase 1 基础工程
- 原生 Node HTTP、自写路由、统一错误/安全头/CSRF、请求 ID
- SQLite 迁移 + DB Worker、登录/角色/店铺隔离、审计
- 店铺管理（AES-256-GCM）、任务队列执行器、用户管理、私有文件存储

### Phase 2 Ozon 商品
- 全量同步（列表/详情/属性/库存/评级/描述）、商品列表/详情页
- 真实主店：1,521 商品、属性 39,436 行、库存 2,953 行、评级 1,521 行

### Phase 3 太极 API
- 配置加密、模型发现、文生图适配（URL/Base64）、错误分类
- 真实调用待 Key/预算

### Phase 4 图像工作台
- 上下文构建、模板/版本、提示词预览、单/批量、Mock 全链路
- 任务中心、批次历史/详情、失败重试、取消

### Phase 5 结果与审核
- 结果库、原图对比、收藏/废弃、下载/ZIP
- 审核通过/驳回、五项清单、历史留痕

### Phase 6 图片回传
- 图片集读取、目标集差异、Dry-run 预览、签名公开 URL
- 受控真实写入（`OZON_ALLOW_IMAGE_WRITE=1` + 管理员）、task_id 轮询、回读核验
- 真实主店预览：7 张 → 8 张，主图变更，删除 0

### Phase 7 测试与部署
- E2E 冒烟、65+ 项测试、备份/健康检查、运维手册、安全自查、1,200 商品/20 商品批量性能

## 3. 关键约束与未完成项

| 项 | 状态 | 说明 |
|---|---|---|
| 真实太极生图 | 阻塞 | 缺 API Key 与测试预算 |
| 真实 Ozon 图片写入 | 阻塞 | 需测试商品 + 单独授权 + `PUBLIC_BASE_URL` |
| 参考图编辑 | 关闭 | 太极 endpoint/multipart 未确认 |
| 360 图 / color_image | 待核 | 官方 V2 Schema 复核 |
| 多实例部署 | 暂不支持 | SQLite 单写、限流为进程内 |

## 4. 复现命令

```bash
cp .env.example .env      # 设置 APP_SECRET
npm start
npm test
npm run backup
npm run healthcheck
```

## 5. 交付检查

- [x] 代码已推送开发分支
- [x] 测试全绿
- [x] 文档同步（任务清单、决策、交接记录、验收状态、运维/安全）
- [x] 已创建 PR #3（等待用户审阅，不合并）
- [ ] 真实 API 联调（等待凭证/授权）
