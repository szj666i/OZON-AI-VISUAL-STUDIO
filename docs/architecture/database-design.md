# 数据库设计方案（逻辑模型初稿）

> **当前正式数据库基线：SQLite 3.51 + Node.js 内置 `node:sqlite`。** 不使用 ORM，不使用 `better-sqlite3`，不引入原生数据库扩展依赖。本文只进行设计，不生成迁移代码或应用代码。

## 1. 数据库技术约束

- 数据库：SQLite 3.51。
- 数据访问：Node.js 24 内置 `node:sqlite`。
- 不使用 ORM；SQL 执行和数据访问层基于 Node 内置模块设计。
- 不使用 `better-sqlite3` 或其他原生 SQLite 扩展。
- 商品和所有 Ozon 业务数据按 store_id 隔离，为未来多店铺预留。
- 价格字段必须保证精确性，不能未经评估直接使用可能引入二进制浮点误差的金额表示；最终采用整数最小货币单位或十进制文本等方案，需结合 Ozon 返回值和币种规则确认。
- 时间字段应明确区分 Ozon 原始时间、统一存储时间和前端显示时区；具体时区策略待确认。
- Node.js 24 具体补丁版本及其内置 SQLite 引擎版本需在环境验收时确认，确保与 SQLite 3.51 选型一致。

## 2. 核心实体与逻辑表

### stores（店铺）
建议字段：id、store_name、platform、client_id_enc、api_key_enc、currency_code、status、created_at、updated_at。

密钥必须加密保存；禁止将明文 API Key 写入日志。

### products（商品当前表）
建议字段：id、store_id、offer_id、product_id、sku、name_ru、name_zh、description、status、created_at_ozon、warehouse_stock_summary、content_rating_value、content_rating_label、price、old_price、min_price、net_price、declared_price、currency_code、last_synced_at、created_at、updated_at。

唯一约束建议：UNIQUE(store_id, offer_id)。

### product_attributes（商品属性）
建议字段：id、product_id、attribute_id、attribute_name、value_id、value_text、unit、source_payload、updated_at。

属性和规格应可扩展，不应将所有类别属性固定成 products 表列。

### product_images（商品图片）
建议字段：id、product_id、image_url 或 storage_key、image_role、sort_order、source（ozon_original / generated / uploaded）、is_active、checksum、created_at、updated_at。

### product_price_history（价格历史）
建议字段：id、product_id、field_name（price / min_price / net_price / declared_price）、old_value、new_value、currency_code、source（ozon_sync / manual）、sync_job_id、changed_at。

仅当四个指定字段的值发生变化时新增记录。其他商品字段不做历史版本表。

### generation_jobs（图片生成任务）
建议字段：id、store_id、created_by、mode、batch_id、status、model、prompt_template_id、prompt_snapshot、requested_count、completed_count、failed_count、created_at、started_at、completed_at。

### generation_outputs（生成图片）
建议字段：id、job_id、product_id、image_type、storage_key、mime_type、width、height、source_image_ids、model、prompt_snapshot、review_status、ozon_upload_status、ozon_image_reference、created_at。

### prompt_templates（提示词模板）
建议字段：id、name、image_type、mode、template_content、version、is_active、created_by、created_at、updated_at。

### sync_jobs（同步任务）
建议字段：id、store_id、sync_type（full / incremental / manual）、status、cursor、total_count、success_count、failed_count、error_summary、started_at、completed_at。

### ozon_upload_jobs（图片回传任务）
建议字段：id、store_id、product_id、generation_output_id、status、request_snapshot、response_snapshot、error_message、created_at、completed_at。

### audit_logs（操作审计）
建议字段：id、store_id、user_id、action、entity_type、entity_id、detail、created_at。

以上是逻辑实体草案；字段类型、外键、唯一约束、索引、级联策略和必要的 JSON 文本字段需继续细化。

## 3. 历史保存规则

必须保留历史的字段：
- price：后台最高价格。
- min_price：促销限制。
- net_price：成本。
- declared_price：申报价值。

同步流程：
1. 获取 Ozon 当前值。
2. 读取数据库旧值。
3. 规范化数值和币种。
4. 若值有变化，插入 product_price_history。
5. 更新 products 当前值。
6. 记录同步结果。

应处理 null、0、空字符串和币种变化，避免把缺失字段误判为价格变更。金额存储精度必须在物理模型阶段明确。

## 4. 多店铺隔离

所有 Ozon 业务表应通过 product/store 关系关联店铺。查询、更新、任务和文件授权均须校验 store_id。即使首期只有一个店铺，也不应把 store_id 写死为常量。

## 5. 图片文件策略

数据库只存文件元数据、对象存储 key 或受控 URL。原图、参考图、生成图和缩略图应分目录/前缀管理，记录 checksum、MIME type、尺寸和关联任务。不要把图片二进制写入商品主表或提交 Git。

## 6. SQLite 专项设计与待确认事项

1. SQLite 连接/数据库句柄生命周期，以及 Node 事件循环中的数据库调用开销。
2. WAL 是否启用、busy timeout、事务边界和锁冲突处理。
3. 单进程或多进程访问数据库的方式，以及多 Worker 并发写入策略。
4. SQLite schema migration / 数据库结构版本表的设计与迁移执行机制。
5. 商品、属性、图片、任务等表的完整字段类型、约束、索引和可空规则。
6. 金额的精确存储方式及币种小数位处理。
7. Ozon 原始响应是否需要完整留档，以及保存周期。
8. 商品中文名称的维护来源。
9. 图片保留周期、存储容量和清理策略。
10. 多用户角色、审计粒度和软删除/归档规则。
11. 数据库备份、在线备份、恢复演练和版本升级策略。
12. 数据规模、读写并发和锁竞争压力测试；如未来超出 SQLite 的适用范围，应另行提出架构变更，不自动替换数据库。

当前只确定 SQLite 3.51 和 Node 内置 `node:sqlite`，数据库物理模型、迁移机制和运行参数仍未完成。
