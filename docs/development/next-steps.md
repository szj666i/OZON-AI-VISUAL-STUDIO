# 后续推进安排 v1.1（2026-11-29）

> 当前仍是 Plan-only。此安排更新了三份新技术资料和《商品卡全流程优化》的要求；不代表代码开发或真实 API 调用授权。

## 一、当前判断

项目目标从“商品同步 + AI 图片工作台”扩展为“Ozon 商品卡全流程运营优化工作台”，包括商品事实、关键词研究、俄语内容、价格分析、图片策划/生成、审核和 Ozon 回传。

三份技术资料带来的基线修正：
- Ozon API 目录是 2026-11-15 的 267 条路径索引，不是完整 Schema；其中 7 个 Premium 方法包含搜索/分析接口，必须先验证套餐和权限。
- 价格管理需从原四字段扩展为五字段，新增 old_price；价格写入 API 虽有文档，但首期仍只读。
- 太极文档已确认文生图基本路径、模型发现、Bearer 鉴权、URL/Base64 输出和模型分组规则；参考图编辑与供应商异步查询仍未形成可执行契约。
- 商品卡优化要求新增 Ozon Search Queries + Yandex Wordstat 双源关键词研究、真实商品事实证据、俄语标题/标签/双段描述、原始富文本 JSON 定点修改和 8 张独立图片提示词。

## 二、接下来先做的工作（不写代码）

### P0-1：Ozon 账号权限和接口契约核验
- 使用只读 Client-Id/Api-Key，调用 POST /v1/roles 检查可用方法。
- 确认店铺 Premium 资格；逐项核验 /v1/search-queries/top、/v1/search-queries/text、/v1/analytics/product-queries、/v1/analytics/product-queries/details、/v1/analytics/data 的请求/响应 Schema、指标、周期、地区和限额。
- 对商品同步接口确认 /v3/product/list、/v3/product/info/list、/v4/product/info/attributes、/v1/product/info/description、/v2/product/pictures/info、/v5/product/info/prices、库存 V2 和 rating-by-sku。
- 对价格 V5 重点核验 price、old_price、min_price、net_price、declared_price、currency_code。
- 对图片回传 V2 单独核验完整图片集替换、task_id、逐商品结果、360 图和 color_image。
- 默认不调用任何 Ozon 写接口；图片回传/价格写入必须另行授权。

### P0-2：太极文生图受控验证
- 提供专用 TAIJI_API_KEY，确认令牌分组具有生图权限。
- 调用 GET /v1/models，读取真实可用模型，不硬编码文档中的 7 个示例模型。
- 用户先设定测试预算，再选低成本模型发送一次 POST /v1/images/generations，n=1。
- 保存脱敏请求/响应，验证 data[].url 与 data[].b64_json、尺寸参数、下载和使用日志/实际扣费。
- 参考图编辑先向太极确认 /v1/images/edits 是否存在及 multipart 字段；未确认前禁用。
- 不假设太极有异步 task_id 轮询；先按同步响应 + 本地 Worker 设计。

### P0-3：关键词数据源准备
- 确认 Ozon Search Queries 后台可访问；若 Premium API 不可用，提供后台导出文件。
- 确认 Yandex Wordstat 登录/地区/周期，并提供 CSV/XLSX；未取得官方 API 权限前不做自动抓取。
- 统一指标口径，分别保留搜索需求、曝光、点击、加购、订单和转化；未获取不填 0。
- 为首个试点商品保留俄语核心词和采集时间范围。

### P0-4：商品卡优化输入资料
- 选定一个试点 Offer ID/SKU。
- 提供真实实物图、尺寸图、包装清单、供应商规格和冲突参数说明。
- 提供该商品 Ozon 原始 rich content JSON；没有原始 JSON 就不生成完整富文本 JSON。
- 核验 Ozon 当前标题、标签字段是否支持 # hashtag 格式、描述长度和图片规格。
- 补充之前 B/C 选择题原始选项，及库存/图片回传规则。

### P0-5：价格与版本决策
- 确认新增 old_price 纳入价格当前值和历史。
- 首期维持价格只读；若未来要价格写回，另行批准。
- 确认 Node 24.22.3 + SQLite 3.54.1 是否接受，优先安全补丁。

## 三、代码开发授权后的阶段顺序

| 阶段 | 工作内容 | 关键交付/退出条件 |
|---|---|---|
| 1. 基础平台 | Auth、store scope、SQLite migration、DB Worker、任务队列、文件存储、审计 | 安全/备份/恢复基础测试通过 |
| 2. Ozon 只读数据 | 商品、属性、描述、图片、库存、评级和五字段价格同步 | 真实店铺只读数据映射通过；10k 商品分页稳定 |
| 3. 关键词研究 | Ozon Premium API 或文件导入；Wordstat 文件导入 | 数据来源/周期/地区可追溯，缺失不造零 |
| 4. 商品卡内容优化 | 商品事实快照、标题、标签、描述-1/2、JSON patch、版本和审核 | 事实证据和 JSON 结构 diff 全通过；不自动写回 |
| 5. 太极图片工作台 | 动态模型、费用预估、同步文生图、本地 Worker、URL/Base64 保存、3 类首期图片 | 真实请求和成本核对通过；timeout 不重复扣费 |
| 6. 图片审核与回传 | 逐张审核、完整图片集预览、Ozon V2 异步回传和回读 | 360 图等风险已验证；测试商品回传经单独授权 |
| 7. 可选价格写回 | /v1/product/import/prices、限频、逐 SKU errors、V5 回读 | 单独业务授权、二次确认和审计 |
| 8. 上线验收 | 自动化、安全、性能、部署、备份恢复、操作手册 | P0 验收通过，用户签收 |

## 四、重要边界

- Ozon 的异步图片导入 task_id 与太极图像生成不是同一种状态机。
- 太极当前文档只证明同步图像响应结构，不证明供应商异步查询或图生图请求结构。
- 8 张图片策划与 8 张实际生图分开验收：策划输出首期覆盖 8 类；实际生图只开放模型/平台已验证的类型。
- 首期商品文案、价格和图片均不自动写回线上 Ozon；任何写入能力需单独审批。
- 当前 ChatGPT 继续只修改 Markdown 方案；代码开发仍须用户另行明确授权。
