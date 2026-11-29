> **状态（2026-11-30）：后续版本参考文档，当前不开发。** 当前项目范围已收敛为 AI 图像工作台。此文档保留历史方案，不能作为当前首期开发任务。\n\n# Ozon 价格管理与历史方案 v1.0

- 依据：《Ozon 价格管理 API 说明》（整理日期 2026-11-26）。
- 首期范围：只读同步、五字段历史和价格信息展示；价格写回留待单独授权。

## 1. 字段语义和 UI 映射

| API 字段 | 业务含义 | 首期处理 |
|---|---|---|
| `price` | 无促销时边界价格/后台最高价格 | 读取、展示、历史 |
| `old_price` | 划线价/折前展示价 | 读取、展示、历史 |
| `min_price` | 促销和定价策略限制 | 读取、展示、历史 |
| `net_price` | 商品成本 | 读取、展示、历史 |
| `declared_price` | 申报价值，影响丢失/损坏赔偿计算 | 读取、展示、历史 |
| `currency_code` | 价格币种 | 所有金额共同的币种上下文 |

`marketing_price`、`marketing_seller_price`、`retail_price` 和 VAT 不能替代上述卖家设置字段。买家页面最终展示价格可能叠加促销/折扣，不应直接等同于 `price`。

Ozon 于 2026-08-31 调整后台价格术语，并自 2026-10 起逐步引入统一边界价格逻辑。修改边界价格可能影响促销参与状态；不得让价格管理和促销管理两套规则互相覆盖。

## 2. 查询接口

`POST /v5/product/info/prices`

- API Host：`https://api-seller.ozon.ru`。
- 请求认证：`Client-Id`、`Api-Key`。
- 常见分页：`cursor`、`limit`、`filter.offer_id/product_id/visibility`。
- 响应重点：`items[].price.{price,old_price,min_price,net_price,declared_price,currency_code}`。
- 2026-09-28 起文档增加 `declared_price` 响应字段；上线前仍需核对实际店铺响应。

## 3. 写入接口（首期禁用）

`POST /v1/product/import/prices` 可批量更新价格。请求可使用 `offer_id` 或 `product_id`，建议单个商品只传一种标识；字段以字符串金额和币种提交。

重要规则：
- 单个 SKU 每小时最多更新 10 次。
- 清除划线价时按接口说明将 `old_price` 设为 `0`。
- 通常 `old_price` 应高于 `price`。
- `currency_code` 必须符合卖家账户币种。
- `min_price` 需结合当前价格和促销规则，避免无效限制。
- `declared_price` 不是售价或成本，且按 Ozon 公告存在延迟生效规则。
- 2026-09-11 废弃参数 `auto_action_enabled` 和 `manage_elastic_boosting_through_price` 不得加入新请求。

写入流程（未来阶段，独立授权后）：
1. 读取 Ozon 当前值并生成变更预览。
2. 校验币种、价格关系、促销限制和每 SKU 小时频率。
3. 运营明确确认后提交。
4. 逐商品检查 `result[].updated` 和 `errors[]`，不能只看 HTTP 200。
5. 再调用 V5 读取实际值核验。
6. 保存请求快照、响应、操作者、确认时间和回读差异。
7. 失败不自动反复写入；未知结果先查日志和当前值。

## 4. 数据模型要求

- `product_price_current` 保存五个字段的 raw string、minor units、currency_code、currency_scale 和 last_synced_at。
- `product_price_history` 的 `field_key` 包含 price、old_price、min_price、net_price、declared_price。
- 只有值或币种发生变化时追加历史；同值不重复写。
- 缺字段、明确 null、数值 0 三种情况分别处理；缺字段不清空旧值。
- 当前值和历史 append 必须同一 DB 事务提交。

## 5. 验收

- 五个字段可独立查看当前值和历史。
- 不混淆卖家边界价格与买家营销价格。
- 同步重复不产生重复历史。
- 缺字段不变成 0；币种变化会生成历史。
- 首期 UI 无价格写入入口；未来写入必须有二次确认、逐 SKU 结果和读后核验。
