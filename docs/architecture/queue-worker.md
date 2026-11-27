# 任务队列与 Worker 方案

## 1. 推荐选型

首期推荐 SQLite 持久化任务表 + Node 内置 `worker_threads`，不引入 Redis、BullMQ 或第三方队列。理由：首期单服务器、单店铺、任务量可控；任务状态与业务数据同库，部署简单。

这是技术建议，待用户确认。

## 2. 任务类型

- ozon_full_sync / ozon_manual_sync / ozon_selected_sync
- ozon_product_component_sync
- image_generation_batch / image_generation_item
- ozon_image_upload_batch / ozon_image_upload_item
- ozon_upload_verification
- asset_thumbnail / zip_export
- cleanup / backup_check

## 3. 任务模型

通用任务记录：
- task_id、store_id、task_type、status、priority。
- payload_json（只存引用 ID 和参数，不存密钥/大图片）。
- idempotency_key。
- attempt_count、max_attempts、next_run_at。
- lease_owner、lease_until、heartbeat_at。
- cancel_requested_at。
- created_by、created_at、started_at、finished_at。
- last_error_code、last_error_message。

## 4. 状态机

queued → running → succeeded / failed / retry_wait / cancel_requested → cancelled。
供应商异步任务可进入 waiting_provider，再轮询状态。
部分成功由批次层表示，不把子任务错误混成一个成功状态。

## 5. 执行模型

- 一个店铺同一时刻只允许一个全量同步任务。
- 生成批次拆为每商品子任务；按配置并发执行。
- DB Worker 负责 SQLite 读写；任务 Worker 只做外部 API 异步 I/O 和文件流。
- Worker 定期 heartbeat；lease 超时可被重新领取。
- 所有任务领取和状态变更通过短事务完成。
- 任务运行中不得持有数据库事务等待外部 API。
- 批次进度由子任务状态汇总。

## 6. 重试和幂等

- 429：遵守 Retry-After；无此头时指数退避 + 随机抖动。
- 5xx/网络瞬断：有限重试。
- 400/401/403/404 等确定性错误：不自动重试，提示修复请求或权限。
- 外部生成 API 可能按请求计费；没有供应商 idempotency key 或查询能力时，超时应标记 outcome_unknown，禁止自动重复提交。
- Ozon 图片写操作先查询 task_id 状态，再决定是否重试。
- 同一批次/子任务有本地唯一幂等键，防止 UI 连点重复创建。

## 7. 取消语义

- queued/retry_wait：可立即取消。
- running 且尚未提交外部 API：可停止。
- 已提交供应商任务：只有供应商正式支持取消才调用；否则标记 cancel_requested，待结果返回后不进入审核/回传。
- 已经提交 Ozon 图片回传的任务不可简单“撤销”；需读取线上图片并由运营另行发起补偿回传。

## 8. 并发控制

- 分店铺限制同步并发。
- 按 API provider、endpoint、Client ID 做限流桶。
- 首期并发配置保守，最终数值依据 Ozon/太极限额和实测。
- 文件下载/上传设置单独并发限制和单文件大小上限。
- DB 写入始终单通道或严格短事务串行。

## 9. 运维

- 服务启动恢复 lease 过期任务。
- 任务失败写 attempt history。
- 监控 queued backlog、oldest task age、retry count、lease expiry、worker heartbeat。
- 管理界面支持查看任务、取消未开始任务、重试可重试任务。
