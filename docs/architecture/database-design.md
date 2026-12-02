> **范围说明（2026-11-30）：本数据库设计包含未来扩展模型。当前 AI 图像工作台优先实现 stores/users/roles、products（必要字段）、商品属性/描述/图片、同步任务、生图批次/子任务/输出资产、提示词模板、审核记录、Ozon 图片回传任务、文件资产和审计日志。关键词观测、商品内容版本、独立价格历史等表属于后续版本，不得自动纳入当前迁移。**

# SQLite 数据库设计（物理模型方案 v1.0）

- 数据库：SQLite（用户截图版本 3.51；Node 24.22.3 内置 SQLite 3.54.1，建议优先安全补丁，精确版本冲突待确认）。
- 数据访问：Node 内置 `node:sqlite`。
- 不使用 ORM、`better-sqlite3` 或其他原生扩展。
- 本文件是设计，不包含可执行 DDL/migration。

## 1. 数据库通用规则

1. 所有业务表均包含必要的 `store_id` 或通过外键关联到店铺。
2. 主键推荐 INTEGER PRIMARY KEY；跨系统公开 ID 使用 UUID/随机 ID 另存 TEXT，避免暴露连续主键。
3. 时间统一存 UTC ISO-8601 TEXT（含 Z），例如 `2026-11-27T09:00:00.000Z`；前端按用户设置时区显示。
4. JSON 数据存 TEXT，并在写入层校验 JSON；不把复杂 Ozon payload 拆成不稳定列。
5. 核心表建议使用 STRICT 表；多对多关联表可考虑 WITHOUT ROWID。
6. 外键启用；业务历史和审计记录默认 RESTRICT，不因商品删除而级联丢失。
7. 商品采用软归档/失效标记，不物理删除历史。
8. 金额不能用 SQLite REAL 作为唯一真值；保存最小货币单位整数和币种 scale，并保留来源十进制文本。
9. 原始 API 响应只保存必要字段，脱敏并设保留期；不得保存密钥头。
10. 每个数据源字段要能追溯到 API 路径和同步任务。

## 2. 表清单

| 表 | 作用 | 关键唯一/索引 |
|---|---|---|
| stores | Ozon 店铺和凭证配置 | store_code UNIQUE |
| users | 本系统用户 | username UNIQUE |
| roles | 角色字典 | role_key UNIQUE |
| user_store_roles | 用户在店铺内角色 | UNIQUE(user_id, store_id, role_id) |
| sessions | 登录会话 | token_hash UNIQUE, expires_at |
| products | 商品当前资料 | UNIQUE(store_id, offer_id) |
| product_sync_states | 商品各数据分项同步状态 | UNIQUE(product_id, source_key) |
| product_attributes | 商品属性/规格 | INDEX(product_id, attribute_id) |
| product_descriptions | 商品简介/长描述/原始富文本 | UNIQUE(product_id) |
| product_fact_snapshots | 商品事实与来源快照 | INDEX(product_id, created_at) |
| keyword_research_jobs | 关键词研究任务 | INDEX(store_id, created_at) |
| keyword_observations | 关键词来源与指标观测 | INDEX(product_id, source_type, period_end) |
| product_content_versions | 商品卡优化草稿版本 | INDEX(product_id, created_at) |
| product_images | Ozon 图片当前清单 | INDEX(product_id, sort_order) |
| assets | 本地文件资产元数据 | storage_key UNIQUE, sha256 |
| product_stock_current | 当前仓库库存 | UNIQUE(product_id, fulfillment_type, warehouse_id) |
| product_content_ratings | 当前内容评级 | UNIQUE(product_id) |
| product_price_current | 五个价格字段当前值 | UNIQUE(product_id) |
| product_price_history | 五字段变更历史 | INDEX(product_id, field_key, changed_at) |
| sync_jobs | 商品同步任务 | INDEX(store_id, created_at) |
| sync_job_items | 同步任务逐项结果 | UNIQUE(sync_job_id, source_key, entity_key) |
| task_jobs | 通用持久化任务队列 | INDEX(status, next_run_at, priority) |
| task_attempts | 任务尝试和错误 | INDEX(task_job_id, attempt_no) |
| generation_batches | 单次生成批次 | INDEX(store_id, created_at) |
| generation_tasks | 商品级生成子任务 | INDEX(batch_id, status) |
| prompt_templates | 提示词模板 | INDEX(is_active, image_type) |
| prompt_template_versions | 模板不可变版本 | UNIQUE(template_id, version_no) |
| generation_outputs | 生成输出和 lineage | INDEX(product_id, created_at) |
| review_decisions | 图片审核记录 | INDEX(output_id, reviewed_at) |
| ozon_upload_jobs | 回传批次 | INDEX(store_id, status, created_at) |
| ozon_upload_items | 回传逐商品结果 | INDEX(upload_job_id, product_id) |
| api_call_logs | 外部 API 调用元数据 | INDEX(provider, created_at) |
| audit_logs | 用户操作审计 | INDEX(store_id, created_at) |
| schema_migrations | schema 版本记录 | version PRIMARY KEY |

## 3. 核心字段数据字典

### stores
- id INTEGER PK。
- store_code TEXT NOT NULL UNIQUE。
- store_name TEXT NOT NULL。
- platform TEXT NOT NULL DEFAULT 'ozon'。
- client_id_encrypted TEXT NOT NULL。
- api_key_encrypted TEXT NOT NULL。
- encryption_key_version TEXT NOT NULL。
- currency_code TEXT NULL。
- is_active INTEGER NOT NULL。
- created_at、updated_at、last_connection_at TEXT。

### products
- id INTEGER PK。
- store_id INTEGER FK stores。
- offer_id TEXT NOT NULL。
- product_id INTEGER NULL。
- sku INTEGER NULL。
- name_ru TEXT NULL。
- name_zh TEXT NULL（运营维护）。
- status_code TEXT NULL、status_name TEXT NULL。
- is_archived INTEGER、is_autoarchived INTEGER。
- description_category_id INTEGER、type_id INTEGER。
- primary_asset_id INTEGER NULL FK assets。
- created_at_ozon TEXT NULL、updated_at_ozon TEXT NULL。
- last_seen_full_sync_id INTEGER NULL。
- created_at、updated_at、last_synced_at TEXT。
- UNIQUE(store_id, offer_id)；按 product_id、sku、status、created_at 建索引。

### product_descriptions
- product_id INTEGER PK/FK。
- short_description TEXT NULL。
- description TEXT NULL。
- rich_content_json TEXT NULL（保留 Ozon 原始 JSON，不擅自重建）。
- source_payload_json TEXT NULL。
- source_updated_at、synced_at TEXT。

### product_fact_snapshots
- id INTEGER PK、product_id INTEGER FK。
- facts_json TEXT、source_manifest_json TEXT、conflicts_json TEXT。
- facts_hash TEXT、created_at TEXT。
- 不同来源对材质/尺寸/重量/配件/功能等事实冲突时保存冲突，不静默覆盖。

### keyword_research_jobs
- id INTEGER PK、store_id INTEGER FK、product_id INTEGER NULL FK。
- source_scope TEXT（Ozon UI/API、Wordstat、manual import）。
- period_start、period_end、region TEXT NULL。
- status TEXT、started_at、finished_at、created_by。
- 记录 Premium 权限状态和导入批次，不将权限失败当成空结果。

### keyword_observations
- id INTEGER PK、research_job_id INTEGER FK、product_id INTEGER NULL FK。
- keyword_ru TEXT、keyword_zh TEXT NULL、source_type TEXT、source_endpoint TEXT NULL。
- period_start、period_end、region TEXT NULL、collected_at TEXT。
- metric_key TEXT、metric_value REAL NULL、metric_unit TEXT NULL。
- availability_status TEXT（available/not_available/permission_denied/not_exported）。
- evidence_level TEXT、raw_payload_asset_id INTEGER NULL FK assets。
- metric 缺失与真实 0 必须可区分；来源、周期、地区作为证据的一部分。

### product_content_versions
- id INTEGER PK、product_id INTEGER FK、version_no INTEGER。
- fact_snapshot_id INTEGER FK、keyword_research_job_id INTEGER NULL FK。
- title_ru TEXT、tags_json TEXT、description_full_ru TEXT。
- description_1_ru TEXT、description_2_ru TEXT。
- rich_content_source_json TEXT NULL、rich_content_output_json TEXT NULL。
- rich_content_source_hash TEXT NULL、json_validation_status TEXT。
- compliance_findings_json TEXT、status TEXT（draft/reviewed/approved/exported）。
- created_by、reviewed_by、created_at、reviewed_at。
- UNIQUE(product_id, version_no)；输出只保存草稿，不自动写回 Ozon。

### product_attributes
- id INTEGER PK。
- product_id INTEGER FK。
- attribute_id INTEGER NULL。
- complex_id INTEGER NULL。
- attribute_name_ru TEXT NULL。
- value_text TEXT NULL。
- dictionary_value_id INTEGER NULL。
- unit TEXT NULL。
- value_index INTEGER NOT NULL。
- raw_attribute_json TEXT NULL。
- UNIQUE(product_id, attribute_id, complex_id, value_index)。

### product_images
- id INTEGER PK。
- product_id INTEGER FK。
- asset_id INTEGER NULL FK assets。
- remote_url TEXT NULL。
- image_role TEXT（primary/gallery/color/360/unknown）。
- sort_order INTEGER。
- source_type TEXT（ozon/generated/operator）。
- is_active INTEGER。
- source_checksum TEXT NULL。
- last_synced_at TEXT。
- INDEX(product_id, image_role, sort_order)。

### assets
- id INTEGER PK。
- store_id INTEGER FK。
- asset_kind TEXT（ozon_original/operator_reference/generated/thumbnail/export）。
- storage_key TEXT NOT NULL UNIQUE。
- original_filename TEXT NULL。
- mime_type TEXT NOT NULL。
- byte_size INTEGER NOT NULL。
- width INTEGER NULL、height INTEGER NULL。
- sha256 TEXT NOT NULL。
- created_by INTEGER NULL FK users。
- created_at TEXT。
- is_deleted INTEGER DEFAULT 0。
- INDEX(store_id, sha256)。

### product_stock_current
- id INTEGER PK。
- product_id INTEGER FK。
- fulfillment_type TEXT（FBS/rFBS/FBO/FBP/unknown）。
- warehouse_id TEXT。
- warehouse_name TEXT。
- present_quantity INTEGER NULL。
- reserved_quantity INTEGER NULL。
- free_quantity INTEGER NULL。
- source_payload_json TEXT NULL。
- synced_at TEXT。
- UNIQUE(product_id, fulfillment_type, warehouse_id)。

### product_content_ratings
- product_id INTEGER PK/FK。
- sku INTEGER NULL。
- rating_value REAL NULL（API 0–100）。
- groups_json TEXT NULL。
- raw_payload_json TEXT NULL。
- synced_at TEXT。
- 不将 API 缺失解释为 0；不自行设置“基础/高”等等级阈值。

### product_price_current
- product_id INTEGER PK/FK。
- currency_code TEXT NULL。
- currency_scale INTEGER NULL。
- price_minor INTEGER NULL。
- price_raw TEXT NULL。
- old_price_minor INTEGER NULL、old_price_raw TEXT NULL。
- min_price_minor INTEGER NULL、min_price_raw TEXT NULL。
- net_price_minor INTEGER NULL、net_price_raw TEXT NULL。
- declared_price_minor INTEGER NULL、declared_price_raw TEXT NULL。
- last_synced_at TEXT。
- 价格字段均可空；字段缺失和明确 null 必须区分。

### product_price_history
- id INTEGER PK。
- product_id INTEGER FK。
- field_key TEXT CHECK 为 price/old_price/min_price/net_price/declared_price。
- old_amount_minor INTEGER NULL、new_amount_minor INTEGER NULL。
- old_raw TEXT NULL、new_raw TEXT NULL。
- currency_code TEXT NULL、currency_scale INTEGER NULL。
- source TEXT（ozon_sync/manual_import）。
- sync_job_id INTEGER NULL FK sync_jobs。
- changed_at TEXT。
- INDEX(product_id, field_key, changed_at DESC)。
- 仅在规范化值或币种发生变化时插入；append-only，不覆盖历史。

### sync_jobs / sync_job_items
sync_jobs：id、store_id、sync_type（full/manual/scheduled/selected）、status、cursor、total_count、success_count、failed_count、started_at、finished_at、error_summary。
sync_job_items：sync_job_id、source_key、entity_key、status、attempts、error_code、error_message、updated_at。
不同数据分项的 last_success/status 建议另存 product_sync_states。

### task_jobs / task_attempts
task_jobs：id、store_id、task_type、status、priority、payload_json、idempotency_key、attempt_count、max_attempts、next_run_at、lease_owner、lease_until、heartbeat_at、cancel_requested_at、created_at、started_at、finished_at、last_error。
task_attempts：task_job_id、attempt_no、started_at、finished_at、outcome、provider_request_id、error_code、error_message、redacted_response_json。
唯一约束防止同一业务请求被重复创建。

### generation_batches / generation_tasks / generation_outputs
generation_batches：id、store_id、created_by、mode、image_type、model_id、prompt_template_version_id、status、requested_products、success_count、failed_count、created_at。
generation_tasks：id、batch_id、product_id、reference_asset_ids_json、product_facts_snapshot_json、prompt_snapshot、provider_task_id、status、attempt_count、started_at、finished_at、error_message。
generation_outputs：id、generation_task_id、product_id、asset_id、output_index、model_id、prompt_snapshot、review_status、upload_status、created_at。
一个 task 可生成多个 outputs；输出不可覆盖。

### prompt_templates / prompt_template_versions
模板定义与版本分离；版本记录 template_text、variables_json、image_type、generation_mode、model_scope、created_by、created_at。已被任务引用的版本不可修改。

### review_decisions
output_id、reviewer_id、decision（approved/rejected）、reason、checklist_json、reviewed_at。每次审核新建记录，不覆盖既有审核历史。

### ozon_upload_jobs / ozon_upload_items
批次记录 store_id、created_by、status、confirmation_snapshot、created_at。
逐商品记录 product_id、target_images_json、previous_images_json、strategy、provider_task_id、status、provider_response_json、verification_result_json、error_message。

### users / roles / sessions / audit_logs
用户密码只存 scrypt hash 和 salt，不存明文；session 只存随机 token 的 hash。审计保存 actor、store_id、action、entity_type/id、request_id、details_json、created_at。

## 4. 价格精度和变更事务

- API 金额进入系统时按 currency_code 取得小数位 scale。
- 转为整数最小货币单位；保留规范化十进制文本。
- 禁止将 REAL 作为唯一真值。
- 在同一个 DB 事务中：读取旧值 → 比较五字段 → 插入变化历史 → 更新当前值 → 标记同步分项成功。
- API 未返回字段：保留旧值。
- API 明确返回 null：先依据官方 Schema 语义决定清空还是无数据；未确认前保留旧值并记录异常。
- 币种变化时，即使金额 minor 相同也写入历史。

## 5. 同步覆盖规则

普通字段覆盖更新；四价格字段追加历史。商品属性/图片/库存属于集合数据，需以完整成功的分项结果替换对应集合；部分响应不得清空整组。只有全量同步完成后才可标记本轮未见商品，且建议连续两次完整全量同步未见再置为 inactive，避免临时接口异常造成误删。

## 6. SQLite 并发与可靠性建议

- WAL 模式。
- foreign_keys=ON。
- busy_timeout 建议 5 秒起步，压测后调整。
- 单数据库写入通道（DB Worker），避免多个 Worker 竞争写锁。
- 写事务短小；网络请求不放在事务内。
- 任务领取使用短事务原子更新 lease。
- 定期 checkpoint；监控 WAL 文件大小。
- 备份使用 SQLite 在线备份能力或安全 checkpoint 后的受控备份流程，禁止在 WAL 活跃时随意只复制主 DB 文件。
- 定期执行 integrity_check 并做恢复演练。

## 7. Schema migration 方案

推荐自有轻量 migration 管理：
- schema_migrations 保存版本号、文件名、checksum、执行时间。
- 每次发布前按顺序执行未应用版本。
- migration 单次事务可执行时放入事务；不可事务操作须单独说明。
- 迁移前自动备份，迁移失败停止启动，不继续写业务数据。
- 不使用 ORM migration 工具。
- 本阶段不创建 SQL DDL 或 migration 文件。

## 8. 数据保留和清理

- 价格历史、审核历史、回传历史和审计日志不随商品归档删除。
- API 调用日志按保留期轮转，需去敏。
- 临时 ZIP/预览缓存定期清理。
- 图片资产按保留规则清理；被历史任务/回传引用的资产不可物理删除。
- 备份包含 DB 和文件存储的同一时间点一致性说明。

## 9. 待确认

- 是否接受 Node 24.22.3 + SQLite 3.54.1 作为运行时，保留 SQLite 3.51 作为原始设计基线。SQLite 3.51.3 低于 CVE-2026-11824 修复版本 3.53.2，不建议锁定旧版。

- Node 24 内置 SQLite 精确版本冲突。
- FBS/rFBS/FBO 库存口径。
- 中文名称来源。
- 时区。
- 用户/角色数量。
- 原始 API payload 保留期限。
- 图片资产容量/保留期限。


## 10. 2026-11-29 新增运营数据模型说明

- 商品事实快照、关键词研究观测和商品内容版本必须相互关联，保证每个标题/描述/图片提示词都能追溯生成时采用的商品事实和关键词证据。
- 关键词来源区分 Ozon Search Queries UI、Ozon Premium API、Yandex Wordstat 和人工导入；指标值 NULL 不等于 0。
- 商品内容版本保存原始 rich content JSON hash 和输出 JSON；仅允许两个指定 raTextBlock 文本节点变化，结构校验失败时禁止标记 approved。
- 价格历史从原四字段扩展为五字段，新增 old_price；所有金额保留 raw string 和 currency scale。
- 太极模型列表和能力应保存快照，但当前模型权限以运行时 `GET /v1/models` 和令牌分组为准，不把示例模型列表视为永久枚举。
