# 数据库设计草案

> 逻辑模型初稿。字段类型、索引和迁移脚本需在技术栈确认后落地。

## 1. 核心实体

### stores（店铺）
id、store_name、platform、client_id_enc、api_key_enc、currency_code、status、created_at、updated_at。密钥必须加密保存；不要记录明文 API Key 到日志。

### products（商品当前表）
id、store_id、offer_id、product_id、sku、name_ru、name_zh、description、status、created_at_ozon、warehouse_stock_summary、content_rating_value、content_rating_label、price、old_price、min_price、net_price、declared_price、currency_code、last_synced_at、created_at、updated_at。

唯一约束建议：`UNIQUE(store_id, offer_id)`。

### product_attributes（商品属性）
id、product_id、attribute_id、attribute_name、value_id、value_text、unit、source_payload、updated_at。属性和规格应可扩展，不应将所有类别属性固定成 products 表列。

### product_images（商品图片）
id、product_id、image_url 或 storage_key、image_role、sort_order、source（ozon_original / generated / uploaded）、is_active、checksum、created_at、updated_at。

### product_price_history（价格历史）
id、product_id、field_name（price / min_price / net_price / declared_price）、old_value、new_value、currency_code、source（ozon_sync / manual）、sync_job_id、changed_at。

仅当四个指定字段的值发生变化时新增记录。其他商品字段不做历史版本表。

### generation_jobs（图片生成任务）
id、store_id、created_by、mode、batch_id、status、model、prompt_template_id、prompt_snapshot、requested_count、completed_count、failed_count、created_at、started_at、completed_at。

### generation_outputs（生成图片）
id、job_id、product_id、image_type、storage_key、mime_type、width、height、source_image_ids、model、prompt_snapshot、review_status、ozon_upload_status、ozon_image_reference、created_at。

### prompt_templates（提示词模板）
id、name、image_type、mode、template_content、version、is_active、created_by、created_at、updated_at。

### sync_jobs（同步任务）
id、store_id、sync_type（full / incremental / manual）、status、cursor、total_count、success_count、failed_count、error_summary、started_at、completed_at。

### ozon_upload_jobs（图片回传任务）
id、store_id、product_id、generation_output_id、status、request_snapshot、response_snapshot、error_message、created_at、completed_at。

### audit_logs（操作审计）
id、store_id、user_id、action、entity_type、entity_id、detail、created_at。

## 2. 历史保存规则

必须保留历史的字段：price（后台最高价格）、min_price（促销限制）、net_price（成本）、declared_price（申报价值）。

同步流程：
1. 获取 Ozon 当前值。
2. 读取数据库旧值。
3. 规范化数值和币种。
4. 若值有变化，插入 product_price_history。
5. 更新 products 当前值。
6. 记录同步结果。

应处理 null、0、空字符串和币种变化，避免把缺失字段误判为价格变更。

## 3. 多店铺隔离

所有 Ozon 业务表应通过 product/store 关系关联店铺。查询、更新、任务和文件授权均须校验 store_id。即使首期只有一个店铺，也不应把 store_id 写死为常量。

## 4. 图片文件策略

数据库只存文件元数据、对象存储 key 或受控 URL。原图、参考图、生成图和缩略图应分目录/前缀管理，记录 checksum、mime type、尺寸和关联任务。不要把生成图片直接提交 Git。

## 5. 待确认

数据库引擎及迁移工具、Ozon 原始响应是否需要完整留档、商品中文名称的维护来源、图片保留周期与存储成本策略、多用户角色与审计粒度。
