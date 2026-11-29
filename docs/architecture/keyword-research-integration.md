> **状态（2026-11-30）：后续版本参考文档，当前不开发。** 当前项目范围已收敛为 AI 图像工作台。此文档保留历史方案，不能作为当前首期开发任务。\n\n# Ozon 关键词研究数据接入方案 v1.0

## 1. 数据源和证据边界

### Ozon Search Queries

优先入口为用户指定的 Ozon Search Queries 后台：`https://data.ozon.ru/app/search-queries`。按商品类目、真实属性和核心俄语词提取搜索词及后台实际可见指标。

用户提供的 2026-11-15 Ozon Seller API 目录将以下接口列入 Premium 分组：
- `POST /v1/search-queries/top`
- `POST /v1/search-queries/text`
- `POST /v1/analytics/product-queries`
- `POST /v1/analytics/product-queries/details`
- `POST /v1/analytics/data`

该目录是路径索引，不是请求/响应 Schema。实施前必须核对 Premium 订阅、`/v1/roles` 权限、完整端点文档、指标口径、分页和限额。不可用时先支持后台 CSV/XLSX 导入，不得假设所有卖家均有权限。

### Yandex Wordstat

- 入口：`https://wordstat.yandex.ru/`。
- Wordstat 表示俄罗斯搜索需求、相关短语和趋势，不是 Ozon 曝光、点击、加购或成交数据。
- 首期优先支持用户从有权访问的 Wordstat 环境导出 CSV/XLSX 后导入。
- 只有取得官方 API 访问资格、文档和凭证后，才规划自动 API 接入；不做未经授权的网页抓取。

## 2. 数据字段和来源标记

每条观测至少保存：
- keyword_ru、keyword_zh（翻译/解释）。
- source_type（ozon_search_ui、ozon_search_api、yandex_wordstat、manual）。
- source_endpoint、store_id、product_id/offer_id（适用时）。
- period_start、period_end、region、collected_at。
- metric_key、metric_value、unit、raw_payload 或原始导入文件引用。
- evidence_level、availability_status、import_batch_id。

“未获取”与真实数值 0 必须区分。缺失指标不得填 0。

## 3. 分类规则

- 核心热搜词：有来源数据支持搜索需求，且与商品高度相关。
- 已验证高转化词：仅在 Ozon 点击/加购/订单/转化证据可用时标记。
- 高购买意图词：表达明确产品/功能/购买需求，但没有转化数据时标为“潜在购买意图”。
- 长尾精准词：需求较窄但与真实属性和场景匹配。
- 蓝海机会词：无竞争供给数据时只能标记“待验证机会”，不得宣称低竞争。
- 季节性热词：保留统计时间和地区，不把历史趋势当作当前热度。

## 4. 输出和质量控制

关键词输出：俄语关键词、中文含义、数据来源、搜索需求、转化证据、推荐用途。每个数字附时间区间、地区和来源。最终推荐 1–3 个核心词、5–10 个辅助词、10–20 个长尾词及购买意图词；若数据量不足，应明确少于目标数量，不为凑数编造。
