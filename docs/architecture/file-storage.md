# 文件存储方案

## 1. 推荐方案

首期使用单机私有文件目录，数据库存资产元数据和 storage_key；通过 Storage Service 抽象文件访问，未来可切换 S3 兼容对象存储。

本地存储不放在 `public/`，不允许通过静态目录猜测文件 URL。

## 2. 资产类别

- ozon_original：从 Ozon 下载的商品原图。
- operator_reference：运营上传参考图。
- generated_output：太极 API 生成结果。
- thumbnail：缩略图。
- export：ZIP 导出和临时文件。

## 3. 目录布局建议

以 store_id、asset kind、日期分区和不可预测 asset ID 组织。实际路径不包含原始 Offer ID 或用户文件名作为唯一键，避免路径注入和隐私泄露。

## 4. 元数据

保存 asset_id、store_id、asset_kind、storage_key、mime_type、byte_size、width、height、sha256、source_provider、source_url（脱敏/白名单）、created_by、created_at、retention_until、is_deleted。

## 5. 上传与下载安全

- 仅允许白名单 MIME：JPEG、PNG、WebP（供应商/ Ozon 实际支持格式另核验）。
- 校验文件头，不只相信扩展名/MIME header。
- 设置单文件大小、图片像素和批量总大小上限。
- 文件名规范化；存储 key 使用随机 ID。
- 防止路径穿越。
- 私有文件通过登录态和 store_id 权限路由下载。
- 对 Ozon/太极返回的 URL 下载时只允许 HTTPS 和配置的供应商域名；禁止访问 localhost、RFC1918、link-local、metadata IP，防 SSRF。
- 远程 URL 下载设置超时、重定向次数和响应大小限制。
- 上传前后计算 SHA-256；相同文件可复用内容哈希但需按权限隔离引用。

## 6. 保留和清理

- 原图和生成图按用户确认的保留策略保存。
- 被 generation_outputs、review_decisions、upload items 引用的资产不可直接删除。
- 临时导出文件设置短期过期时间。
- 删除先软删除，定期清理任务在无引用且过保留期后物理删除。
- 文件和数据库备份需保持时间点一致。

## 7. 容量与备份

- 监控磁盘使用量、剩余空间、文件数、失败下载和孤儿文件。
- 备份包括 SQLite 数据库和私有文件目录。
- 定期做恢复演练，校验资产引用和 SHA-256。
- 未来多服务器/高容量时迁移到对象存储；当前不提前引入对象存储服务。
