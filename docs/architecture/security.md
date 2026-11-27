# 安全与权限方案

## 1. 安全边界

- 浏览器不直接访问 Ozon Seller API 或太极 API。
- 所有外部凭证只在服务端使用。
- 所有商品、任务、资产和日志访问均校验 store_id。
- 任何图片回传、价格写入等外部写操作均需要用户明确触发和审计；首期不提供价格写回。

## 2. 凭证管理

- Ozon Client-Id / Api-Key、太极 API Key 加密存储。
- 推荐 AES-256-GCM；密钥由服务器环境变量/密钥管理服务提供，不与加密数据放同一 DB。
- 保存 key version，支持轮换。
- 页面只显示掩码和已配置状态，不提供完整密钥回显。
- 日志、异常、HTTP dump 和任务 payload 中必须剔除 Authorization、Api-Key、Client-Id、APP_KEY 等敏感值。
- GitHub 禁止存储真实凭证和 .env。

## 3. 用户认证

推荐首期本地账号：
- 密码使用 Node crypto.scrypt + 独立 salt；不存明文。
- Session token 使用高熵随机数，数据库只保存 hash。
- Cookie 设置 HttpOnly、Secure（HTTPS）、SameSite=Lax/Strict、合理过期时间。
- 写请求使用 CSRF 防护；同源部署，默认不开放宽泛 CORS。
- 登录失败限速、账户锁定/延迟策略和安全日志。
- 管理员可撤销会话和重置密码。

具体用户数量和是否需要多用户登录待用户确认。

## 4. 角色和店铺权限

建议角色：admin、operator、viewer。
- admin：店铺配置、密钥、用户、系统设置、所有任务和数据。
- operator：商品同步、生图、结果管理、审核、回传。
- viewer：只读商品/结果/历史。
所有查询使用当前用户有权访问的 store_id 集合；前端隐藏按钮不算授权，后端每个接口必须验证。

## 5. HTTP 安全

- 限制请求体大小、超时、上传大小和连接数。
- 设置 CSP、X-Content-Type-Options、Referrer-Policy、Frame 防护等响应头。
- 生产强制 HTTPS。
- JSON 输出避免反射未经转义的用户输入到 HTML。
- 禁止开放任意文件路径、任意远程 URL 抓取或任意代理。
- 记录 request_id 和 actor_id。

## 6. 图片和 SSRF

Ozon/太极返回图片 URL 不能无条件抓取。限制 HTTPS、允许域名、DNS/IP 私网阻断、重定向策略和响应大小，防止 SSRF、恶意图片和存储耗尽。

## 7. 审计

记录登录、凭证轮换、同步、生成、提示词修改、审核、回传确认、回传结果、导出、删除和权限变化。审计日志 append-only，普通用户不可修改。

## 8. 隐私与数据最小化

不拉取与商品视觉工作流无关的买家订单/地址/电话。只保存商品和任务必需字段。API 原始响应需字段筛选、脱敏和保留期限。
