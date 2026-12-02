> **范围说明（2026-11-30）：当前只实现店铺/商品图片同步、生图、结果管理、审核和 Ozon 图片回传流程。价格历史、关键词研究、商品卡内容优化工作流为未来版本，保留文档但不进入当前实现。**

# 业务流程与状态机方案

## 1. 店铺接入

1. 管理员创建店铺记录，填写 Client-Id、Api-Key。
2. 服务端加密保存凭证。
3. 调用 `/v1/roles` 检查权限；必要时调用只读 seller info 接口。
4. 显示连接状态和缺少的 API 权限。
5. 创建首个全量同步任务。
6. 只有连接成功且权限满足时才开放商品同步。

## 2. 商品首次全量同步

1. 以 store_id 创建 full sync job；同店铺同一时刻只允许一个 full sync。
2. 调用 `/v3/product/list`，使用 last_id 分页枚举商品。
3. 将本次发现的 Offer ID / product_id 写入同步范围。
4. 分批调用 `/v3/product/info/list` 获取详情。
5. 分别获取工作台所需的属性/规格、描述和图片；此前确认的价格、库存、内容评级字段如保留在商品列表中，按已核验接口读取，但独立价格历史/分析不属于当前工作流。
6. 各分项成功时在独立事务中 upsert；失败时保留旧值并写错误状态。
7. 当前工作台同步流程不实现价格历史；五字段价格历史留待后续价格管理阶段。
8. 所有必要分项成功后完成全量对账；不完整时禁止将未见商品标记 inactive。
9. 写入总量、成功数、失败数和结束时间。
10. 前端刷新本地数据库列表。

## 3. 手动/定时同步

- 浏览器加载/刷新：只读本地 DB。
- 用户点击“同步商品”：创建任务。
- 定时任务：按用户确认的周期触发。
- 由于当前接口未发现 updated_since 参数，先全量枚举商品清单；按 updated_at、数据分项同步时间决定详情是否变化。价格/库存等动态字段按设定频率独立刷新。
- 单商品刷新只拉当前商品相关数据，不触发全店铺同步。

## 4. 价格历史流程（后续版本，当前不实现）

1. 读取 V5 价格响应。
2. 对每个字段判断“字段缺失/明确 null/数值”三种情况。
3. 字段缺失：保留当前值，记录数据源异常或 schema mismatch。
4. 明确值：按币种 scale 转为 minor units。
5. 与当前值比较；值或币种变化时新增 history。
6. 同一事务更新 current price 和 history。
7. 相同值不新增历史。
8. API 响应部分失败时只更新成功商品/字段，不清空其余。

## 5. 单商品生图

1. 从商品列表/详情选择商品。
2. 检查店铺、商品状态、原图和 API 配置。
3. 读取商品事实，生成不可变 snapshot。
4. 运营选择生成模式、图片类型、模型、模板、张数和补充话术。
5. 显示 prompt preview 和事实摘要。
6. 运营确认生成。
7. 创建 batch 和 task，提交太极 API。
8. 当前太极文档仅说明同步响应，不假设 provider task_id；若未来官方契约证实异步，再启用 provider task 轮询。
9. 保存输出与输入/模板/模型/事实 lineage。
10. 输出进入待审核或草稿状态。

## 6. 批量生图

1. 商品列表跨页选择商品。
2. 选择统一图片类型/模式/模型/模板/张数。
3. 对每个商品分别构建事实快照和最终提示词。
4. 每个商品创建独立子任务。
5. Worker 按限额执行；单个失败不影响其他任务。
6. 批次汇总 queued/running/succeeded/failed/needs_review。
7. 只允许重试失败子任务，不重复成功任务。
8. 批量审核仍保存每张图片的独立审核记录。

## 7. 图片审核

1. 生成输出进入 pending_review。
2. 审核人员查看原图和输出对比。
3. 检查主体、属性、配件、文字、卖点和图片合规。
4. 通过：review_status=approved。
5. 驳回：review_status=rejected，必须填写理由。
6. 驳回输出不可回传；可以基于原商品事实重新生成新版本。
7. 用户选择 B 的原始语义不可见；此流程是保守建议。

## 8. Ozon 图片回传

1. 运营选中审核通过的输出。
2. 系统读取 Ozon 当前完整图片集。
3. 根据策略计算目标完整图片集。
4. UI 展示主图、画廊顺序、保留/新增/替换/删除差异。
5. 显示 V2 API 全量替换警告。
6. 运营二次确认，记录确认快照。
7. 调用 V2 import，保存 task_id。
8. 轮询 `/v1/product/import/info`，逐商品读取结果。
9. 任务成功后调用 `/v2/product/pictures/info` 回读。
10. 比较线上图片顺序/主图/图片数与目标集；不一致标记 verification_failed。
11. 不自动覆盖/补偿；运营检查后再发起新的明确回传任务。

## 9. 异常处理

- 429：延迟重试并遵守 Retry-After。
- 5xx/网络瞬断：有限重试。
- 403：停止相关接口任务，提示权限不足。
- 图片 URL 下载失败：保留生成输出，标记上传准备失败。
- 太极超时且任务结果未知：不自动重复提交，避免重复计费。
- Ozon 回传超时：先查询原 task_id；不盲目重发。
- SQLite busy/locked：短时等待后有限重试；超过阈值标记任务错误并报警。
- 服务重启：恢复 queued/retry_wait 和 lease 过期任务。
- 部分成功：批次状态 partially_succeeded，成功结果不回滚。

## 10. 状态机

### Sync Job
queued → running → succeeded / partially_succeeded / failed / cancel_requested → cancelled

### Generation Batch
queued → running → succeeded / partially_succeeded / failed / cancel_requested → cancelled

### Generation Task
queued → running → waiting_provider → downloading → succeeded
任一可重试失败 → retry_wait → queued
不可重试失败 → failed
已提交且无法确定供应商结果 → outcome_unknown
取消请求 → cancel_requested → cancelled（供应商已执行时仅停止后续处理）

### Review
pending_review → approved / rejected
rejected → 新建 generation output（不覆盖旧输出）
approved → 若输入/文件被更改，应使旧审核失效并要求重新审核。

### Upload Job / Item
draft → awaiting_confirmation → queued → submitting → waiting_provider → succeeded → verifying → verified
任何明确错误 → failed
复核不一致 → verification_failed
部分商品成功 → partially_succeeded
不能仅凭 HTTP 200 进入 verified。

## 11. 审计要求

所有同步、生成、重试、取消、审核、回传确认、回传提交、异步结果和复核动作记录 actor、store、时间、job ID、product ID 和结果。


## 12. 关键词研究工作流（后续版本，当前不实现）

1. 选择商品、类目、核心俄语词、地区和时间范围。
2. 检查 Ozon Premium 权限；有权限时调用已核验的搜索/分析接口，无权限时提示导入 Ozon Search Queries 后台导出文件。
3. 导入或采集 Yandex Wordstat 数据；首期使用用户有权导出的 CSV/XLSX。
4. 保存来源、采集时间、统计周期、地区、指标和原始文件/响应引用。
5. 统一关键词，但不合并不同来源指标；Wordstat 搜索量不作为 Ozon 转化。
6. 依据真实证据分类，未获取显示“未获取”，不能填 0。
7. 输出关键词研究快照，关联商品和后续内容版本。

## 13. 商品事实与内容优化工作流（后续版本，当前不实现）

1. 从商品图片、参数图、供应商资料、用户信息和 Ozon 商品卡收集事实。
2. 按来源优先级生成 fact snapshot；发现冲突时暂停相关文案并要求确认。
3. 关联关键词研究快照。
4. 生成俄语标题、标签建议、详细描述、描述-1、描述-2。
5. 若用户提供原始 rich content JSON，复制原文并仅替换前两个 raTextBlock 的 text.items。
6. 运行 JSON parse 和结构 diff；除指定文本节点外的节点必须保持一致。
7. 生成 8 张独立图片策划提示词；只允许引用已确认商品事实。
8. 输出固定十部分报告，保存版本和审核状态。
9. 首期只导出/复制，不自动调用 Ozon 商品内容写入接口。

## 14. 价格管理工作流（后续版本，当前不实现）

1. 通过 `/v5/product/info/prices` 读取当前价格。
2. 规范化 price、old_price、min_price、net_price、declared_price 和 currency_code。
3. 缺失字段、明确 null 和数值 0 分开处理。
4. 每个字段值或币种变化时，在同一事务中更新 current 并 append history。
5. UI 展示业务解释、同步时间和字段历史。
6. 首期禁用 `/v1/product/import/prices` 写入；未来价格写入需单独授权、逐 SKU 校验、限频和回读。

## 15. 太极生图工作流补充

1. 通过 `GET /v1/models` 发现令牌可用模型并确认生图分组权限。
2. 根据模型广场价格和分组倍率预估费用，执行预算检查。
3. 本地任务队列按单输出调度，首期每次请求 `n=1`。
4. 调用 `POST /v1/images/generations`，同步解析 `data[].url` 或 `data[].b64_json`。
5. URL 结果立即下载并校验；Base64 结果解码并校验。
6. 供应商超时且结果/扣费未知时标记 outcome_unknown，不自动重复提交。
7. 参考图编辑在 endpoint 和 multipart 字段被太极确认前保持 disabled。
8. 当前文档未提供供应商异步 task_id 查询协议，不设计供应商轮询；本地队列与 Ozon 图片回传异步任务分开。
