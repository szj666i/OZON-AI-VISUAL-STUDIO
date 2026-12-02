# 2026-11-29 三份接口资料学习与路线更新

用户要求学习三份新上传文档并完善后续推进安排。当前同时将已上传的《商品卡全流程优化》业务规范纳入方案。

## 1. 学习的资料

1. `Ozon_Seller_API_接口总目录_2026-11-15.md`：267 条接口路径索引（基础 175、测试 85、Premium 7）。Premium 组包含 /v1/search-queries/top、/v1/search-queries/text、/v1/analytics/product-queries、/v1/analytics/product-queries/details、/v1/analytics/data 等搜索/分析接口。该目录不是完整请求/响应 Schema；账号权限、套餐和 endpoint 限额仍需验证。
2. `Ozon_价格管理_API说明.md`：明确 price、old_price、min_price、net_price、declared_price 五字段；price 现为统一边界价格术语，old_price 为划线价，min_price 为促销/策略限制，net_price 为成本，declared_price 为赔偿申报价值。/v1/product/import/prices 可写入，但单 SKU 每小时最多 10 次，需逐 SKU 检查 updated/errors 和 V5 回读。首期继续只读。
3. `taiji-api-docs.md`：确认 Base URL https://api.aiyung.cn、GET /v1/models、POST /v1/images/generations、Bearer token、生图分组权限、data[].url / data[].b64_json、模型/尺寸/费用/使用日志规则。模型示例列表不是所有 Key 的可用列表。
4. 《商品卡全流程优化》：要求 Ozon Search Queries + Yandex Wordstat 双源研究、商品事实优先级、俄语标题/标签/双段描述、富文本 JSON 原始结构定点替换、8 张独立图片提示词和合规检查。

## 2. 关键结论

- Ozon Search Queries/分析 API 属 Premium，需权限检查；不可用时从后台导出文件导入。
- Wordstat 是俄罗斯搜索需求，不是 Ozon 成交转化；首期使用授权导出 CSV/XLSX，不做未授权抓取。
- 价格模型扩展为五字段，新增 old_price；首期只读，写回独立审批。
- 太极文生图已有基础契约；参考图编辑路径 /v1/images/edits 及 multipart 字段仍未被平台文档确认。
- 太极文档未说明 provider task_id/异步查询；首期本地持久队列逐张发同步请求，n=1；不做未经证实的供应商轮询。
- 太极 URL 输出可能失效，需及时下载；Base64 输出也必须支持；模型和价格从 GET /v1/models、模型广场和使用日志动态核验。
- 8 张图片策划与 8 张实际生图分开验收：策划先覆盖 8 类，首期实际生成只开放已验证的 3 类。
- 商品内容首期只生成草稿，不自动写回 Ozon；富文本 JSON 缺原始 JSON 时不生成完整替换版。

## 3. GitHub 方案更新

新增：
- docs/product/product-card-optimization.md
- docs/architecture/keyword-research-integration.md
- docs/architecture/price-management.md
- docs/development/next-steps.md

更新：PRD、页面规格、Ozon API、Taiji API、数据库、业务流程、测试计划、验收标准、开放问题、开发路线图、实施计划、README、PROJECT_CONTEXT、决策记录和自查报告。

## 4. 下一步

1. 取得 Ozon 只读凭证，检查 /v1/roles 和 Premium 搜索/分析权限；核验端点 Schema。
2. 取得 Taiji 专用 API Key、模型分组和测试预算，执行 GET /v1/models + 一次低成本 n=1 文生图。
3. 确认 Yandex Wordstat 可访问和导出格式。
4. 提供试点商品 Offer ID、实物/参数/包装资料和原始 rich content JSON。
5. 核验 Ozon 标签字段、标题/描述长度、图片规格、V2 图片回传和 360 图。
6. 用户审阅方案并另行明确授权后，才进入代码开发。

本轮仅修改 Markdown 方案文档；未写应用源码、SQL DDL/migration，未安装依赖、运行服务或调用真实 API。
