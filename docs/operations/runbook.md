# 部署与运维手册（Phase 7）

> 适用版本：`feature/ai-image-workbench`（Phase 1–6 已实现）。
> 本手册给出本机运行、生产部署、备份恢复、真实写入开关与故障排查。

## 1. 运行时基线

| 项 | 当前实测 | 说明 |
|---|---|---|
| Node.js | v24.14.0 | 需 Node 24；部署前建议升级到 24 最新安全补丁并重跑 `npm test` |
| SQLite（node:sqlite） | 3.51.2 | 满足 3.51 基线；低于 CVE-2026-11824 修复版 3.53.2，见 `docs/development/desktop-agent-takeover.md` |
| 依赖 | 无第三方运行时依赖 | 前端 Vue/Element Plus/ECharts 为 `public/vendor` 本地 UMD |
| 数据库 | SQLite（WAL） | `data/app.db`，通过 DB Worker 串行访问 |
| 文件 | 私有目录 `storage/` | 不对外静态暴露，仅经鉴权路由下载 |

## 2. 本机启动

```bash
cp .env.example .env      # 设置 APP_SECRET（必填）
npm start                 # 默认 http://127.0.0.1:8790
npm test                  # 全部单元/接口/E2E 测试
npm run backup            # 备份 data/app.db + storage 到 backups/<时间戳>
npm run healthcheck       # 健康检查
```

首次启动自动执行迁移并创建管理员（`ADMIN_USERNAME` / `ADMIN_PASSWORD`），登录后应立即修改密码。

## 3. 环境变量

| 变量 | 必填 | 说明 |
|---|---|---|
| `APP_SECRET` | 生产必填 | 主密钥，用于加密 Ozon/太极密钥与会话签名；泄露需轮换并重配凭证 |
| `HOST` / `PORT` | 否 | 默认 `127.0.0.1:8790` |
| `DB_PATH` | 否 | 默认 `data/app.db` |
| `STORAGE_DIR` | 否 | 默认 `storage` |
| `SESSION_TTL_DAYS` | 否 | 默认 7 |
| `ADMIN_USERNAME` / `ADMIN_PASSWORD` | 首次 | 仅 users 表为空时创建 |
| `PUBLIC_BASE_URL` | 真实回传必填 | 公网 HTTPS 地址，Ozon 通过它拉取生成图；未配置时仅能预览 |
| `OZON_ALLOW_IMAGE_WRITE` | 否 | `1` 才允许管理员执行真实 Ozon 图片写入，默认 `0` |

## 3.1 仓库内交付物

- 启动脚本：`scripts/start.sh`、`scripts/start.cmd`
- systemd 单元：`deploy/ozon-ai-visual-studio.service`
- Nginx 示例：`deploy/nginx.conf.example`
- 健康检查：`npm run healthcheck`；监控指标：`GET /api/v1/system/metrics`（仅管理员）

## 4. 生产部署（建议）

单机 Linux + Node + systemd + Nginx/Caddy 反向代理：

```
/opt/ozon-ai-visual-studio/
  data/app.db
  storage/
  public/
  src/
  .env
```

systemd 示例：

```ini
[Unit]
Description=Ozon AI Visual Studio
After=network.target

[Service]
Type=simple
User=ozon
WorkingDirectory=/opt/ozon-ai-visual-studio
EnvironmentFile=/opt/ozon-ai-visual-studio/.env
ExecStart=/usr/bin/node src/server.js
Restart=always
RestartSec=3
NoNewPrivileges=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
```

Nginx 关键配置：

```nginx
server {
  listen 443 ssl;
  server_name your-domain.example.com;
  client_max_body_size 20m;

  location / {
    proxy_pass http://127.0.0.1:8790;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_read_timeout 180s;
  }
}
```

要求：

- 必须 HTTPS；`PUBLIC_BASE_URL=https://your-domain.example.com`
- `data/` 与 `storage/` 放本地持久磁盘，不要放网络共享盘
- 反向代理负责 TLS；Node 只监听 127.0.0.1
- 真实写入前保持 `OZON_ALLOW_IMAGE_WRITE=0`

## 5. 备份与恢复

备份（在线、一致性快照）：

```bash
npm run backup
# 产物：backups/<UTC时间戳>/app.db、storage/、manifest.json
```

恢复步骤：

1. 停止服务
2. 备份当前 `data/` 与 `storage/`（防止误覆盖）
3. 复制备份的 `app.db` 到 `data/app.db`，`storage/` 到项目 `storage/`
4. 启动服务，执行 `npm run healthcheck`
5. 抽查商品数、生成结果、图片可访问

建议：每日备份、异机保留一份、每月做一次恢复演练。

## 6. 真实 Ozon 图片写入流程

1. 部署 HTTPS 并配置 `PUBLIC_BASE_URL`
2. 在商品上完成：生成 → 审核通过 → 回传预览（核对差异与目标图片集）
3. 管理员将 `OZON_ALLOW_IMAGE_WRITE=1` 写入 `.env` 并重启
4. 在回传中心点击“确认并提交真实回传”
5. 任务中心查看 `ozon.image_upload`，回传后自动回读核验
6. 验证完成后将开关改回 `0`

> 首次真实写入务必使用测试商品，并获得用户单独授权。

## 7. 安全清单

- [ ] `.env` 不在 Git，权限最小化
- [ ] `APP_SECRET` 随机且 ≥32 字节
- [ ] 生产 `NODE_ENV=production`（缺少 APP_SECRET 会拒绝启动）
- [ ] HTTPS + 安全响应头（CSP、X-Frame-Options 等已内置）
- [ ] Ozon/太极密钥仅服务端加密保存，页面只显示掩码
- [ ] 上传仅允许 JPEG/PNG/WebP，单文件 ≤15MB，文件头嗅探
- [ ] 公开图片仅 `generated_output` + HMAC 签名 + 2 小时过期
- [ ] 真实写入开关默认关闭，仅管理员可执行
- [ ] 定期备份 + 恢复演练

## 8. 故障排查

| 现象 | 排查 |
|---|---|
| 启动报 `APP_SECRET 未配置` | 生产必须设置 `.env` |
| 登录后立即失效 | `APP_SECRET` 变化导致会话失效，固定密钥 |
| Ozon 连接测试 401/403 | 检查 Client-Id/Api-Key、角色权限 |
| 图片回传 403 | `OZON_ALLOW_IMAGE_WRITE` 未开或非管理员 |
| 回传预览提示“未配置 PUBLIC_BASE_URL” | 配置公网 HTTPS 地址 |
| 回传后核验不一致 | 查看任务详情与 `verification_json`，不要盲目重试 |
| SQLite busy | 检查是否有外部进程占用；DB Worker 已串行化 |
| 备份脚本 Windows 崩溃（0xC0000409） | 已改用自实现递归复制，避免 Node 24.14 `fs.cpSync` 问题 |
