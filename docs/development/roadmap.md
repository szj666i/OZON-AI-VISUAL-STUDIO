# 项目路线图 v1.1（2026-11-29）

## 当前阶段：ChatGPT 直接完善方案（Plan-only）

用户已要求由当前 ChatGPT 代替外部 Agent 完成方案。当前只修改 Markdown 文档，不创建源码、不运行服务、不调用真实 Ozon/太极 API。

### 已完成的方案文档
- [x] PRD v1.1：纳入关键词研究、商品卡内容优化、五字段价格管理。
- [x] 商品卡全流程优化方案：固定十部分输出、事实优先级、关键词证据、富文本 JSON、8 张图片策划。
- [x] Ozon API 方案：补入 Premium 搜索/分析接口和权限门槛。
- [x] 价格管理方案：五字段、统一边界价格、只读首期和未来写回约束。
- [x] 太极 API 方案：基础文生图契约、动态模型发现、URL/Base64、计费和同步任务。
- [x] 数据库方案：关键词观测、事实快照、内容版本、old_price 历史。
- [x] 页面规格、业务流程、测试验收和开放问题更新。
- [x] 后续推进安排 v1.1 和 Agent 实施计划更新。

### 仍待完成的方案/验证项
- [ ] Ozon Premium 权限、搜索/分析端点 Schema 和实际店铺只读验证。
- [ ] Yandex Wordstat 登录、地区/周期和文件导入格式确认。
- [ ] 太极 GET /v1/models 和文生图最小请求的真实验证（需用户凭证和费用授权）。
- [ ] 太极参考图编辑端点/multipart 参数专项核验；未确认则首期关闭。
- [ ] Ozon 图片 V2 完整 Schema、360 图、回传逐商品结果和测试商品策略核验。
- [ ] 标签字段是否支持 Hashtag、标题/描述长度、图片尺寸规范核验。
- [ ] 商品原始 rich content JSON、首个试点 Offer ID 和真实商品资料。
- [ ] 高优先级业务决策与 Node/SQLite 版本确认。

## 强制开发授权门槛

**当前仅授权 ChatGPT 执行 Plan-only 方案完善。** 不得创建应用源码、SQL DDL/migration、API Client 或 Worker；不得安装依赖、初始化数据库、运行服务或调用真实 API。用户确认方案并另行明确授权后，才可进入代码开发。

## 未来代码实施路线（未获授权，全部未开始）

1. 基础平台和安全。
2. Ozon 只读商品、库存、评级和五字段价格同步。
3. 关键词研究（Premium API 或文件导入、Wordstat 导入）。
4. 商品卡内容优化（草稿、版本、JSON patch）。
5. 太极文生图工作台（本地队列、URL/Base64、成本追踪；参考图编辑 gated）。
6. 图片审核和 Ozon V2 图片回传。
7. 可选价格写回（单独授权）。
8. QA、部署和用户验收。

详细任务和退出门槛见 [next-steps.md](next-steps.md) 与 [implementation-plan.md](implementation-plan.md)。
