# Ozon Seller API 集成方案

## 1. 接入基础

用户提供的接口目录记录：
- API Host：`https://api-seller.ozon.ru`
- 请求头：`Client-Id`、`Api-Key`、`Content-Type: application/json`
- 默认频率限制说明：同一 Client ID 每秒最多 50 次；部分接口另有限制。
- 超限可能返回 429；应读取 Ratelimit-Remaining 和 Retry-After。
- API 应由服务端调用，不应从浏览器直接跨域调用。

以上信息来自用户上传的 2026-11-15 接口目录快照；实际开发以当前官方接口说明和店铺响应为准。

## 2. 首期关注接口

| 业务 | 方法与路径 | 计划用途 |
|---|---|---|
| 商品列表 | POST /v3/product/list | 分页获取店铺商品 |
| 商品详情 | POST /v3/product/info/list | 获取商品信息 |
| 商品属性 | POST /v4/product/info/attributes | 获取商品特征/属性 |
| 商品描述 | POST /v1/product/info/description | 获取商品详细描述 |
| 商品图片读取 | POST /v2/product/pictures/info | 获取商品图片信息 |
| 商品图片回传 | POST /v2/product/pictures/import | 上传/更新商品图片 |
| 内容评级 | POST /v1/product/rating-by-sku | 按 SKU 获取内容评级 |
| 价格读取 | POST /v5/product/info/prices | 获取价格对象及相关字段 |
| 价格更新 | POST /v1/product/import/prices | 价格写回接口，是否首期启用待确认 |
| 仓库库存 | POST /v2/product/info/stocks-by-warehouse/fbs；测试分组另有 /v1/product/info/warehouse/stocks | 候选库存接口，需按店铺履约模式和权限验证 |

接口目录中还包含商品列表、价格、库存和图片等其他接口；上表仅列当前项目首期候选接口。

## 3. 商品同步建议

1. 使用商品列表接口分页读取商品 ID、Offer ID 等标识。
2. 按接口要求分批调用商品详情、属性、描述、图片、价格、评级和库存接口。
3. 统一映射到内部商品模型。
4. 以 store_id + offer_id 做 upsert。
5. 比较四个价格字段；有变化则先写历史表。
6. 保存同步游标、处理数量和逐商品错误。
7. 对归档或不再可见商品更新状态，不直接删除本地记录。

## 4. 商品图片回传流程

1. 选择已审核的生成结果。
2. 校验商品所属店铺、Offer ID 和生成图片文件。
3. 按当前官方接口 Schema 组装图片导入请求。
4. 调用图片导入接口。
5. 检查响应中的逐商品状态和错误。
6. 重新读取商品图片信息，确认 Ozon 商品卡图片已更新。
7. 保存请求摘要、响应、图片顺序、回传时间和核验状态。

**重要：** 用户提供的接口目录只列出了 `/v2/product/pictures/import` 和 `/v2/product/pictures/info` 的用途，没有完整请求体/响应 Schema。本文件不猜测图片 URL、图片数组字段或上传约束；开发前必须读取官方单接口文档并用测试商品验证。

## 5. 价格字段映射

依据用户提供的《Ozon 价格管理 API 说明》：
- price：后台最高/边界价格字段。
- min_price：促销和定价策略限制。
- net_price：商品成本。
- declared_price：申报价值。
- old_price：划线价；当前需求未要求该字段保留历史。

不要把 marketing_price、marketing_seller_price 或买家端显示价混同为后台最高价格。

## 6. 错误与限流

- 对 429 按 Retry-After 或指数退避重试。
- 对 5xx、网络超时使用有限次数重试。
- 对 4xx 参数/权限错误不做无限重试，记录错误详情。
- 批量请求逐项解析成功/失败。
- 使用队列控制并发，避免同一店铺请求突发。
- 所有请求日志必须脱敏 Client-Id、Api-Key 和个人数据。

## 7. 验证清单

店铺 API Key 权限、商品列表分页字段和最大 limit、各接口 product_id/offer_id/sku 筛选规则、declared_price 响应、内容评级分值和等级字段、创建日期字段、库存接口与履约模式匹配、图片导入的 URL/文件要求及排序规则，均需在开发前验证。
