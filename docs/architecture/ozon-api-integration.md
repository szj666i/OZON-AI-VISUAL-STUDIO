# Ozon Seller API 对接方案 v1.0

- 核验日期：2026-11-27。
- API Host：`https://api-seller.ozon.ru`。
- 当前状态：2026-11-15 用户提供的官方中文导航目录含 267 个接口路径（基础 175、测试 85、Premium 7）；该文件是接口索引，不是完整 Schema。当前未使用真实店铺凭证，未做线上调用。
- 重要：Ozon Seller API 不应从浏览器直连；所有请求由 Node 服务端发起。

## 1. 认证与通用规则

### 1.1 即将生效的分页字段变更（重要）

Ozon 官方 2026-09-24 公告：`/v3/product/list`、`/v4/product/info/stocks`、`/v5/product/info/prices` 响应中的 `total` 字段将于 2026-12-07 起废弃，推荐改用 `total_items`。因此本系统不得依赖 `total` 作为唯一总数来源；优先读取 `total_items`，并以游标/has_next 为分页结束依据。兼容过渡期内若仅返回 total，记录兼容日志。官方公告：https://dev.ozon.ru/news/801-Otkaz-ot-polia-total-v-metodakh-Seller-API/。

请求头：
- `Client-Id`
- `Api-Key`
- `Content-Type: application/json`

凭证来自 Ozon Seller API 设置。API Key 创建时绑定角色/权限；只读密钥不能调用图片写入接口。建议连接后调用 `POST /v1/roles` 检查当前密钥权限。

常见错误：
- 400：参数或字段校验失败。
- 401：认证失败。
- 403：密钥权限/角色不足。
- 404：路径或实体不存在。
- 409：业务冲突。
- 429：限流，尊重 Retry-After。
- 5xx：Ozon 服务端异常。

错误体常见结构包含 code/message/details，但必须保存 HTTP status 和完整脱敏 body。不同接口可能返回额外业务错误。

限流：用户整理的 API 目录记录同 Client ID 默认 50 req/s，同时注明部分方法有单独限制；不能把 50 req/s 当成所有接口可用吞吐。按 endpoint 配置 token bucket，429 后遵守 Retry-After 或指数退避。API 目录还明确区分基础、测试和 Premium 方法；Premium 权限需检查账号套餐和实际 API Key 角色，不能假设所有店铺都可调用。

## 2. 商品标识

- offer_id：卖家商品货号，string，本系统主业务键。
- product_id：Ozon 内部商品 ID，integer。
- sku：Ozon SKU，常用于库存/内容评级。
不同接口接受的标识不同，不得互换。数据库唯一键使用 (store_id, offer_id)。

## 3. 首期接口契约矩阵

| 优先级 | 方法/路径 | 用途 | 请求/分页概要 | 关键响应/映射 | 证据状态 |
|---|---|---|---|---|---|
| P0 | POST /v1/roles | API Key 权限检查 | 空 JSON 对象 | 角色/可用方法列表 | 用户接口目录；Schema 待核 |
| P0 | POST /v3/product/list | 商品目录枚举 | filter、last_id、limit；分页 last_id | items 中 product_id、offer_id、has_fbo_stocks、has_fbs_stocks、archived 等 | 官方版本迁移公告 + API 镜像 |
| P0 | POST /v3/product/info/list | 商品详情 | offer_id 或 product_id 或 sku 数组；每次最多 1,000 件 | items[].created_at、updated_at、name、offer_id、id、sku、statuses、images、primary_image 等 | API Schema 镜像；未店铺实测 |
| P0 | POST /v4/product/info/attributes | 商品特征/规格 | filter（offer_id/product_id/sku）、last_id、limit（镜像显示 1–1000）、sort | result[].attributes、complex_attributes、尺寸/重量、类目/类型、图片等 | Ozon 2025 迁移公告 + API Schema 镜像 |
| P0 | POST /v1/product/info/description | 商品描述 | offer_id 或 product_id | description、short_description、rich_content_json（需按当前 Schema 核对） | 用户接口目录 + Schema 镜像 |
| P0 | POST /v2/product/pictures/info | 图片读取 | product_id 数组，最多 1,000 | items[].primary_photo、photo、color_photo、photo_360、errors | API Schema 镜像 |
| P0 | POST /v5/product/info/prices | 后台价格读取 | cursor、filter.offer_id/product_id/visibility、limit | items[].price.price、old_price、min_price、net_price、declared_price、currency_code 等 | 用户 2026-11-26 价格资料；字段需实测 |
| P0 | POST /v1/product/rating-by-sku | 内容评级 | skus 数组 | products[].sku、rating（0–100）、groups | API Schema 镜像 |
| P0 | POST /v2/product/info/stocks-by-warehouse/fbs | FBS/rFBS 卖家仓库存 | limit、offer_id[]/sku[]、cursor | cursor、has_next、products[] 仓库库存 | Ozon 官方 2026-03-26 迁移公告 + SDK Schema 镜像 |
| P0 写入 | POST /v2/product/pictures/import | 图片回传 | items[]，每商品 offer_id、primary_image、color_image、images；最多 100 商品、每商品最多 50 URL（来自 2026-10-06 官方 Swagger 捕获的 SDK 记录） | task_id（int64），异步处理 | 2026-10-06 SDK 对官方 Swagger 的捕获；需上线前再核官方 Schema |
| P0 写入后查询 | POST /v1/product/import/info | 查询导入任务 | task_id | 逐商品导入结果/错误（需核当前响应 Schema） | 用户接口目录 + 图片 V2 SDK 说明 |

### 3.1 商品列表与详情

`/v3/product/list` 用于分页枚举商品；用户目录示例使用 `filter`、`limit`。官方/镜像 Schema 采用 `last_id` 分页。需要使用可见性 ALL（如当前 Schema 仍支持）以包含归档/不可见商品，再结合状态字段区分。

`/v3/product/info/list` 用于批量获取详细资料；镜像说明单次最多 1,000 个 product_id/offer_id/sku 标识总量。返回的 `created_at` 是商品创建时间，`updated_at` 是最后更新时间。商品状态从 `statuses` 对象读取，保存原始 status/status_name 和相关标记，不自造状态。

注意：商品详情里的 `price` 或 `marketing_price` 不替代价格 V5 接口中卖家后台价格字段。

### 3.2 属性与描述

`/v4/product/info/attributes` 返回类目属性、复杂属性、包装尺寸/重量、图片等。复杂属性和值应保留 ID、complex_id、dictionary_value_id 和原始 JSON。若响应只给属性 ID/字典值 ID，使用类别属性/字典接口补齐可读名称：
- POST /v1/description-category/attribute
- POST /v1/description-category/attribute/values
- POST /v1/description-category/attribute/values/search

`/v1/product/info/description` 单独获取长描述/短描述/rich content。不得假设属性接口和描述接口字段完全相同。

### 3.3 图片读取

`/v2/product/pictures/info` 读取主图、画廊图、颜色图和 360 图。保存图片顺序和角色，不只存 URL。原图应下载到私有存储用于稳定的生成参考；下载必须做域名/IP 安全校验。

### 3.4 价格读取和历史

`/v5/product/info/prices` 按 cursor 分页，filter 可按 offer_id/product_id/visibility 筛选。按用户提供的 2026-11-26 价格说明映射五个字段：
- `items[].price.price` → 边界价格/无促销时最高价格。
- `items[].price.old_price` → 划线价。
- `items[].price.min_price` → 促销和策略限制。
- `items[].price.net_price` → 商品成本。
- `items[].price.declared_price` → 申报价值。
- `currency_code` → 币种。

`marketing_price`、`marketing_seller_price`、`retail_price` 和 VAT 等是营销/买家侧或税务参考字段，不得混入卖家设定的五个价格字段。Ozon 2026-08-31 调整价格术语，2026-10 起逐步统一边界价格；价格与促销 API 不得分别维护冲突边界价格。首期只读，不调用价格写回 `/v1/product/import/prices`。

### 3.5 库存

`/v2/product/info/stocks-by-warehouse/fbs` 是 2026-03-26 公告指定的新版本，旧 V1 已在 2026-04-07 停用。V2 支持 cursor 分页；请求可带 offer_id/SKU 和 limit。一个 SKU 在多个仓库可能返回多条记录，因此分页基于仓库库存行，不是商品数。

该接口主要对应 FBS/rFBS 卖家仓库存。若用户希望同时展示 FBO，需要单独确定数据来源并与“我的仓库”分开显示；不可把 FBO 和卖家仓库存混合。

### 3.6 内容评级

`/v1/product/rating-by-sku` 请求 `skus` 数组。公开 Schema 镜像显示：
- products[].sku
- products[].rating：0–100
- groups[]：key、name、rating、weight
- conditions[]：key、description、fulfilled、cost
- improve_attributes[]：id、name
- improve_at_least

列表先显示数值（如 77.5）；组别和改进建议放商品详情。API 没有可确认的“基础/高”等通用等级字段，不应按自定义阈值擅自标注。

### 3.7 搜索查询与分析（Premium 权限）

2026-11-15 用户提供的 Ozon API 导航目录将以下方法列入 Premium 分组：
- POST `/v1/search-queries/top`：热门搜索查询。
- POST `/v1/search-queries/text`：按文本筛选搜索查询。
- POST `/v1/analytics/product-queries`：商品搜索查询信息。
- POST `/v1/analytics/product-queries/details`：特定商品查询详情。
- POST `/v1/analytics/data`：分析数据。
- POST `/v1/finance/realization/by-day`、`/v1/product/prices/details` 为同组其他方法，与关键词模块按需关联。

这些路径来自导航索引，不包含完整请求/响应 Schema。实施前必须检查 Seller API 角色、账号 Premium 资格和接口实际权限，并逐一核对指标定义、时间粒度、地区、分页和限额。若 Premium 不可用，优先支持从 Ozon Search Queries 后台导出的文件导入，不得假定可调用。

关键词模块的 Ozon Search Queries 主入口仍是用户指定的官方后台页面 `https://data.ozon.ru/app/search-queries`。后台可见指标和 API 返回指标需分别标记来源。不得把 Wordstat 搜索需求误标为 Ozon 成交转化。


## 4. 图片回传 V2 特别风险

2026-10-06 SDK 记录基于当日捕获的 Ozon 官方 Seller API Swagger：
- POST `/v2/product/pictures/import`。
- 单次 items 最多 100 个商品。
- 每商品最多 50 个图片 URL。
- 字段包含 offer_id、primary_image、color_image、images。
- 返回 task_id，使用 `/v1/product/import/info` 查询导入状态。
- V2 会替换该商品完整图片集，而非只追加单张图。

因此回传算法必须先读取当前图片集，构造完整目标数组，保留所有不打算删除的图片和正确顺序，再提交。旧 V1 文档中有 images360 字段，但 V2 记录的字段列表未明确 360 图处理；必须核对官方 V2 Schema，确认是否会丢失 360 图/颜色图。未确认前，对存在 360 图的商品禁用自动回传或要求人工处理。

默认推荐策略：
- 替换主图：新图设为主图，旧主图保留在画廊，其他图保持。
- 新增场景/卖点图：追加到画廊末尾。
- 全部替换：明确二次确认。
- 回传后轮询 task_id，再重新调用图片读取接口比对目标图片集。

## 5. 同步编排

1. 获取全量商品列表，分页写入临时同步范围。
2. 按批量上限拉商品详情。
3. 拉属性、描述、图片、价格、库存和评级。
4. 每个数据分项独立记录状态；失败保留旧值。
5. 四个价格字段执行 compare-and-append history。
6. 完整同步成功后做缺失商品对账。
7. 写入 sync_jobs 统计，通知前端刷新 DB 查询。

由于未确认有 `updated_since` 过滤参数，定时“增量”采用全目录重新枚举 + 分项批量刷新/按 updated_at 判断变化。后续若官方新增增量接口，再升级策略。

## 6. 错误和限流

- 按 Client ID 和 endpoint 限流。
- 对 429 读取 Retry-After；无头时指数退避+随机抖动。
- 只对读请求和明确幂等操作自动重试。
- 图片回传超时先查 task_id 状态，不盲目重复提交。
- 400/403 等确定性错误不自动重试。
- 逐商品处理 result/errors，不能只看 HTTP 200。
- 日志保留 HTTP status、Ozon code/message、request ID、路径、耗时和脱敏 body。

## 7. API 验证等级

接口索引本身不能作为请求 DTO/响应 Schema 的依据。目录包含 267 条记录：基础方法 175、测试方法 85、Premium 方法 7；测试和 Premium 分组都需要权限核验。用户目录注明同 Client ID 默认 50 req/s，但部分端点另有限额；服务端调用，不允许浏览器直接跨域调用。


- A：官方公告确认路径迁移。
- B：官方 API 文档/Swagger Schema 可见。
- C：第三方 SDK/Schema 镜像支持。
- D：用户提供资料记录。
- E：真实店铺实测。

目前大多数接口处于 B/C/D；所有接口尚未达到 E。正式开发前必须用用户授权的只读店铺凭证做字段实测；图片写入须另行确认真实商品卡测试。


