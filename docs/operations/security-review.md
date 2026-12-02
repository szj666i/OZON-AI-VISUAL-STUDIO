# 安全自查（2026-12-02）

> 范围：`feature/ai-image-workbench` 当前实现。结论用于交付前自查，不替代专业渗透测试。

## 1. 已实现的控制

| 领域 | 控制 | 位置 |
|---|---|---|
| 密码 | scrypt（N=16384, r=8, p=1）+ 随机盐，不存明文 | `src/lib/crypto.js` |
| 会话 | 32 字节随机 token，仅存 SHA-256；Cookie HttpOnly / SameSite=Lax；生产加 Secure | `src/services/auth.js` |
| 登录限流 | 同一 IP 10 次失败/10 分钟后返回 429 | `src/lib/rate-limit.js`、`src/routes/auth.js` |
| CSRF | 所有 POST/PATCH/PUT/DELETE 校验 `X-CSRF-Token` 与会话一致 | `src/app.js` |
| 授权 | admin/operator/viewer；商品/任务/资产/回传均校验 `store_id` 归属 | 各路由 `checkStore/disable` |
| 密钥 | Ozon / 太极密钥 AES-256-GCM 加密，页面仅掩码 | `src/services/stores.js`、`src/services/taiji.js` |
| 请求体 | JSON ≤1MB；原始图片 ≤15MB | `src/app.js`、`src/services/assets.js` |
| 上传 | 仅 JPEG/PNG/WebP 文件头嗅探，随机存储键，私有目录 | `src/services/assets.js` |
| 下载 | 登录 + store 校验；附件文件名白名单化 | `src/routes/reviews.js` |
| 公开图 | 仅 `generated_output` + HMAC 签名 + 2 小时过期 | `src/routes/public.js`、`src/lib/public-url.js` |
| SSRF（生成图 URL） | 仅 https，拒绝 localhost/私网/链路本地/.local 字面量 | `src/services/generation-batch.js` |
| 响应头 | CSP、X-Frame-Options、nosniff、Referrer-Policy、Permissions-Policy | `src/lib/http.js`、`src/app.js` |
| 审计 | 登录、店铺、同步、生图、审核、回传、用户操作 | `audit_logs` |
| 日志脱敏 | 键名匹配 token/api-key/password/secret 等输出 `[redacted]` | `src/lib/logger.js` |
| 真实写入 | 默认关闭；`OZON_ALLOW_IMAGE_WRITE=1` 且管理员才可执行 | `src/routes/uploads.js` |
| 备份 | SQLite `VACUUM INTO` + 私有文件递归复制 + manifest | `scripts/backup.mjs` |

## 2. 残余风险

| 风险 | 等级 | 说明 / 建议 |
|---|---|---|
| CSP 允许 `unsafe-eval` | 中 | Vue UMD 运行时模板编译所需；页面不插入用户 HTML。后续可改预编译 render 函数收紧 |
| 无 CSRF token 轮换 | 低 | 会话级固定 token；登出即失效 |
| 登录限流仅进程内 | 低 | 单实例部署可接受；多实例需外部存储 |
| SSRF 未防 DNS rebinding | 中 | 仅字面量私网拦截；建议生产出网白名单/代理 |
| Ozon 限流无主动令牌桶 | 中 | 仅 429 重试；批量同步需控制并发（当前单任务串行） |
| 无多因素认证 | 低 | 内网/单管理员场景；建议生产加 IP 白名单或 SSO |
| 生成图 URL 由供应商返回 | 中 | 已做协议+私网校验；仍依赖供应商可信 |
| 敏感操作无二次密码确认 | 低 | 真实回传有环境开关+管理员+预览确认 |
| 日志保留期未实现自动清理 | 低 | 需按运营要求配置轮转 |
| 备份未加密 | 中 | 备份含商品数据与加密凭证；建议备份目录 ACL + 异机加密存储 |

## 3. 验收命令

```bash
npm test                 # 65 项，含安全/限流/SSRF 相关用例
npm run healthcheck
npm run backup
```

## 4. 上线前检查清单

- [ ] `APP_SECRET` 随机、固定、不入库
- [ ] HTTPS + `PUBLIC_BASE_URL`
- [ ] `.env` 权限收敛，Git 无凭证
- [ ] 管理员初始密码已修改
- [ ] `OZON_ALLOW_IMAGE_WRITE=0` 保持到联调授权
- [ ] 备份/恢复演练一次
- [ ] 真实回传使用测试商品
