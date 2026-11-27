# Ozon Seller API 中文接口总目录

> **抓取基准**：2026-11-15（当前浏览器中打开的官方中文文档）  
> **官方来源**：[Ozon Seller API 中文文档](https://docs.ozon.ru/api/seller/zh/)  
> **整理范围**：当前页面导航目录可识别的接口路径、HTTP 方法、中文用途及分类。

## 重要说明

- 本文列出的是**文档当前导航目录收录的接口**，不是对实际账号调用权限或接口服务端在线状态的逐个验证。不同接口可能受店铺身份、物流模式、Seller API 角色、测试版权限或 Premium 订阅限制。
- **测试方法**是文档中的 Beta/测试分组，不代表全部卖家均可调用；**Premium 方法**需核实对应的套餐及授权。
- 同一接口如同时存在于不同文档分组，本目录依原导航分类整理；此版不存在重复路径。
- 页面中的历史更新日志含已废弃、替代和删除的路径，**不把仅出现于历史日志的旧接口算作当前可用接口**。
- 本文件是可检索的**接口索引**。完整请求参数、响应 JSON Schema、字段校验、错误码和示例请参考官方每个接口的具体说明；不能仅凭本索引生成可靠的请求体。

## 接入与认证

| 项目 | 内容 |
|---|---|
| API Host | `https://api-seller.ozon.ru` |
| 通用认证请求头 | `Client-Id`、`Api-Key` |
| 常用内容类型 | `Content-Type: application/json` |
| 文档所述默认频率限制 | 同一 `Client ID` 每秒最多 **50** 次请求；部分 API 有单独限额 |
| 限流行为 | 超额可能返回 `429 Too Many Requests`；关注 `Ratelimit-Remaining` 和 `Retry-After` 响应头 |
| API 调用位置 | 服务端至服务端；文档注明自 2025-05-16 起不支持浏览器直接跨域调用 |

示例（以查询商品列表为例，**请求体请按接口文档核对**）：

```bash
curl -X POST 'https://api-seller.ozon.ru/v3/product/list' \
  -H 'Client-Id: YOUR_CLIENT_ID' \
  -H 'Api-Key: YOUR_API_KEY' \
  -H 'Content-Type: application/json' \
  -d '{"filter":{},"limit":100}'
```

## 接口统计

| 文档分组 | 接口数 |
|---|---:|
| 基础方法 | 175 |
| 测试方法 | 85 |
| Premium 方法 | 7 |
| **合计** | **267** |

按主题查看下方的接口表。每个路径应拼接 API Host 形成完整请求 URL。

## 基础方法（175 个）

### API密钥相关信息（1 个）

| HTTP 方法 | API 路径 | 中文用途 |
|---|---|---|
| `POST` | `/v1/roles` | 使用API密钥获取角色和方式列表 |

### 卖家账户信息（2 个）

| HTTP 方法 | API 路径 | 中文用途 |
|---|---|---|
| `POST` | `/v1/seller/info` | 卖家个人中心信息 |
| `POST` | `/v1/seller/ozon-logistics/info` | Ozon配送开通信息 |

### Ozon 的属性和特征（4 个）

| HTTP 方法 | API 路径 | 中文用途 |
|---|---|---|
| `POST` | `/v1/description-category/tree` | 商品类别和类型的树形图 |
| `POST` | `/v1/description-category/attribute` | 类别特征列表 |
| `POST` | `/v1/description-category/attribute/values` | 特征值指南 |
| `POST` | `/v1/description-category/attribute/values/search` | 根据属性的参考值进行搜索 |

### 商品上传和更新（19 个）

| HTTP 方法 | API 路径 | 中文用途 |
|---|---|---|
| `POST` | `/v3/product/import` | 创建或更新商品 |
| `POST` | `/v1/product/import/info` | 查询商品添加或更新状态 |
| `POST` | `/v1/product/import-by-sku` | 通过SKU创建商品 |
| `POST` | `/v1/product/attributes/update` | 更新商品特征 |
| `POST` | `/v2/product/pictures/import` | 上传或更新商品图片 |
| `POST` | `/v3/product/list` | 获取商品列表 |
| `POST` | `/v1/product/rating-by-sku` | 按SKU获得商品的内容排名 |
| `POST` | `/v3/product/info/list` | 根据标识符获取商品信息 |
| `POST` | `/v4/product/info/attributes` | 获取商品特征描述 |
| `POST` | `/v1/product/info/description` | 获取商品详细信息 |
| `POST` | `/v4/product/info/limit` | 品类限制、商品的创建和更新 |
| `POST` | `/v1/product/update/offer-id` | 更改商品货号 |
| `POST` | `/v1/product/archive` | 将商品归档 |
| `POST` | `/v1/product/unarchive` | 从档案中还原商品 |
| `POST` | `/v2/products/delete` | 从存档删除没有SKU的商品 |
| `POST` | `/v1/product/info/subscription` | 订阅该商品的用户数 |
| `POST` | `/v1/product/related-sku/get` | 获取相关SKU |
| `POST` | `/v2/product/pictures/info` | 获取商品图片 |
| `POST` | `/v1/product/info/wrong-volume` | 体积重量特征不正确的商品列表 |

### 商品条形码列表（3 个）

| HTTP 方法 | API 路径 | 中文用途 |
|---|---|---|
| `POST` | `/v1/barcode/add` | 为商品绑定条形码 |
| `POST` | `/v1/barcode/delete` | 将条形码与商品解除绑定 |
| `POST` | `/v1/barcode/generate` | 创建商品条形码 |

### 商品价格和库存（9 个）

| HTTP 方法 | API 路径 | 中文用途 |
|---|---|---|
| `POST` | `/v2/products/stocks` | 更新库存商品的数量 |
| `POST` | `/v4/product/info/stocks` | 关于商品数量的信息 |
| `POST` | `/v2/product/info/stocks-by-warehouse/fbs` | 获取卖家仓库库存信息 |
| `POST` | `/v1/product/import/prices` | 更新价格 |
| `POST` | `/v1/product/action/timer/update` | 最低价格时效性计时器更新 |
| `POST` | `/v1/product/action/timer/status` | 获取已设置计时器状态 |
| `POST` | `/v5/product/info/prices` | 获取商品价格信息 |
| `POST` | `/v1/product/info/discounted` | 减价商品与主商品的信息 |
| `POST` | `/v1/product/update/discount` | 为打折商品设置折扣 |

### Ozon促销活动（13 个）

| HTTP 方法 | API 路径 | 中文用途 |
|---|---|---|
| `GET` | `/v1/actions` | 活动清单 |
| `POST` | `/v2/actions/candidates` | 可用的促销商品清单 |
| `POST` | `/v2/actions/products` | 获取参与活动的商品列表 |
| `POST` | `/v1/actions/products/activate` | 在促销活动中增加一个商品 |
| `POST` | `/v1/actions/products/update` | 将商品加入促销活动或更新商品 |
| `POST` | `/v2/actions/products/deactivate` | 从活动中删除商品 |
| `POST` | `/v1/actions/discounts-task/list` | 申请折扣列表 |
| `POST` | `/v1/actions/discounts-task/approve` | 同意折扣申请 |
| `POST` | `/v1/actions/discounts-task/decline` | 取消折扣申请 |
| `POST` | `/v2/actions/auto-add/products/list` | 促销活动自动添加列表中的商品列表 |
| `POST` | `/v2/actions/auto-add/products/candidates` | 可自动添加到促销活动中的商品列表 |
| `POST` | `/v2/actions/auto-add/products/delete` | 从促销活动自动添加列表中删除商品 |
| `POST` | `/v2/actions/auto-add/products/update` | 在促销活动自动添加列表中添加或更新商品 |

### 定价策略（12 个）

| HTTP 方法 | API 路径 | 中文用途 |
|---|---|---|
| `POST` | `/v1/pricing-strategy/competitors/list` | 竞争对手名单 |
| `POST` | `/v1/pricing-strategy/list` | 策略列表 |
| `POST` | `/v1/pricing-strategy/create` | 创建策略 |
| `POST` | `/v1/pricing-strategy/info` | 策略信息 |
| `POST` | `/v1/pricing-strategy/update` | 更新策略 |
| `POST` | `/v1/pricing-strategy/products/add` | 将商品添加到策略 |
| `POST` | `/v1/pricing-strategy/strategy-ids-by-product-ids` | 策略ID列表 |
| `POST` | `/v1/pricing-strategy/products/list` | 策略中的商品列表 |
| `POST` | `/v1/pricing-strategy/product/info` | 竞争对手商品价格 |
| `POST` | `/v1/pricing-strategy/products/delete` | 从策略中删除商品 |
| `POST` | `/v1/pricing-strategy/status` | 更改策略状态 |
| `POST` | `/v1/pricing-strategy/delete` | 删除策略 |

### FBS 和 rFBS 仓库管理（7 个）

| HTTP 方法 | API 路径 | 中文用途 |
|---|---|---|
| `POST` | `/v2/warehouse/list` | 仓库列表 |
| `POST` | `/v2/delivery-method/list` | realFBS仓库的配送方式列表 |
| `POST` | `/v1/warehouse/operation/status` | 获取操作状态 |
| `POST` | `/v1/warehouse/archive` | 将仓库归档 |
| `POST` | `/v1/warehouse/unarchive` | 将仓库解除归档 |
| `POST` | `/v1/warehouse/invalid-products/get` | 获取配送受限商品列表 |
| `POST` | `/v1/warehouse/warehouses-with-invalid-products` | 获取含有配送受限商品的仓库列表 |

### 创建并管理 FBS 仓库（9 个）

| HTTP 方法 | API 路径 | 中文用途 |
|---|---|---|
| `POST` | `/v1/warehouse/fbs/create/drop-off/list` | 获取用于创建仓库的揽收点列表 |
| `POST` | `/v1/warehouse/fbs/update/drop-off/list` | 获取用于修改仓库信息的揽收点列表 |
| `POST` | `/v1/warehouse/fbs/create/drop-off/timeslot/list` | 创建drop-off仓库的时间段列表 |
| `POST` | `/v1/warehouse/fbs/update/drop-off/timeslot/list` | 更新drop-off仓库的时间段列表 |
| `POST` | `/v1/warehouse/fbs/create/pick-up/timeslot/list` | 创建pick-up仓库的时间段列表 |
| `POST` | `/v1/warehouse/fbs/update/pick-up/timeslot/list` | 更新pick-up仓库的时间段列表 |
| `POST` | `/v1/warehouse/fbs/create` | 创建仓库 |
| `POST` | `/v1/warehouse/fbs/update` | 更新仓库 |
| `POST` | `/v1/warehouse/fbs/first-mile/update` | 更新头程物流 |

### FBS和rFBS订单处理（14 个）

| HTTP 方法 | API 路径 | 中文用途 |
|---|---|---|
| `POST` | `/v4/posting/fbs/unfulfilled/list` | 获取未处理货件列表 |
| `POST` | `/v4/posting/fbs/list` | 获取货件列表 |
| `POST` | `/v3/posting/fbs/get` | 按照ID获取货件信息 |
| `POST` | `/v2/posting/fbs/get-by-barcode` | 按条形码获取货件信息 |
| `POST` | `/v2/posting/fbs/product/country/list` | 可用产地名单 |
| `POST` | `/v2/posting/fbs/product/country/set` | 添加商品产地信息 |
| `POST` | `/v2/posting/fbs/package-label` | 打印标签 |
| `POST` | `/v3/posting/fbs/package-label/create` | 创建标签生成任务 |
| `POST` | `/v2/posting/fbs/package-label/get` | 获取标签文件 |
| `POST` | `/v2/posting/fbs/awaiting-delivery` | 货件装运 |
| `POST` | `/v2/posting/fbs/cancel-reason/list` | 货件取消原因 |
| `POST` | `/v1/posting/fbs/cancel-reason` | 货运取消原因 |
| `POST` | `/v2/posting/fbs/cancel` | 取消货运 |
| `POST` | `/v2/posting/fbs/product/cancel` | 取消某些商品发货 |

### 多边形（2 个）

| HTTP 方法 | API 路径 | 中文用途 |
|---|---|---|
| `POST` | `/v1/polygon/create` | 创建一个快递的设施 |
| `POST` | `/v1/polygon/bind` | 将快递方式与快递设施联系起来 |

### FBO（1 个）

| HTTP 方法 | API 路径 | 中文用途 |
|---|---|---|
| `POST` | `/v1/supply-order/bundle` | 交货或交货申请的商品组成 |

### FBS/rFBS标志代码和订单备货管理（7 个）

| HTTP 方法 | API 路径 | 中文用途 |
|---|---|---|
| `POST` | `/v4/posting/fbs/ship` | 搜集订单 (第4方案) |
| `POST` | `/v4/posting/fbs/ship/package` | 货件的部分装配 (第4方案) |
| `POST` | `/v6/fbs/posting/product/exemplar/set` | 检查并保存份数数据 |
| `POST` | `/v6/fbs/posting/product/exemplar/create-or-get` | 获取已创建样件数据 |
| `POST` | `/v5/fbs/posting/product/exemplar/status` | 获取样件添加状态 |
| `POST` | `/v5/fbs/posting/product/exemplar/validate` | 标志代码验证 |
| `POST` | `/v1/fbs/posting/product/exemplar/update` | 更新样件数据 |

### FBS配送（14 个）

| HTTP 方法 | API 路径 | 中文用途 |
|---|---|---|
| `POST` | `/v1/carriage/create` | 创建发运 |
| `POST` | `/v1/carriage/approve` | 发运确认 |
| `POST` | `/v1/carriage/get` | 运输信息 |
| `POST` | `/v1/carriage/courier-contact/set` | 添加或更新快递员卖家联系方式 |
| `POST` | `/v1/carriage/courier-contact/get` | 获取快递员卖家联系方式 |
| `POST` | `/v1/posting/carriage-available/list` | 可供运输的列表 |
| `POST` | `/v1/carriage/set-postings` | 更改发运组成 |
| `POST` | `/v1/carriage/cancel` | 发运删除 |
| `POST` | `/v2/posting/fbs/act/get-postings` | 单据中的货件列表 |
| `POST` | `/v2/posting/fbs/act/get-container-labels` | 货位标签 |
| `POST` | `/v1/assembly/carriage/posting/list` | 获取发运中的货件列表 |
| `POST` | `/v1/assembly/carriage/product/list` | 获取发运中的商品列表 |
| `POST` | `/v1/assembly/fbs/posting/list` | 获取货件列表 |
| `POST` | `/v1/assembly/fbs/product/list` | 获取货件中的商品列表 |

### rFBS配送（5 个）

| HTTP 方法 | API 路径 | 中文用途 |
|---|---|---|
| `POST` | `/v2/fbs/posting/delivering` | 将状态改成运输中 |
| `POST` | `/v2/fbs/posting/tracking-number/set` | 添加跟踪号 |
| `POST` | `/v2/fbs/posting/last-mile` | 状态改为最后一英里 |
| `POST` | `/v2/fbs/posting/delivered` | 将状态改成已送达 |
| `POST` | `/v1/posting/cutoff/set` | 确认货件发运日期 |

### 通行证（8 个）

| HTTP 方法 | API 路径 | 中文用途 |
|---|---|---|
| `POST` | `/v1/pass/list` | 通行证列表 |
| `POST` | `/v1/carriage/pass/create` | 创建通行证 |
| `POST` | `/v1/carriage/pass/update` | 更新通行证 |
| `POST` | `/v1/carriage/pass/delete` | 删除通行证 |
| `POST` | `/v1/return/pass/create` | 创建退货通行证 |
| `POST` | `/v1/return/pass/update` | 更新退货通行证 |
| `POST` | `/v1/return/pass/delete` | 删除退货通行证 |
| `POST` | `/v1/returns/company/fbs/info` | FBS退货数量 |

### FBO和FBS商品退货（1 个）

| HTTP 方法 | API 路径 | 中文用途 |
|---|---|---|
| `POST` | `/v1/returns/list` | FBO和FBS退货信息 |

### rFBS商品退货（3 个）

| HTTP 方法 | API 路径 | 中文用途 |
|---|---|---|
| `POST` | `/v2/returns/rfbs/list` | 退货申请列表 |
| `POST` | `/v2/returns/rfbs/get` | 退货申请信息 |
| `POST` | `/v1/returns/rfbs/action/set` | 执行rFBS退货操作 |

### 取消订单（3 个）

| HTTP 方法 | API 路径 | 中文用途 |
|---|---|---|
| `POST` | `/v2/conditional-cancellation/list` | 获取rFBS取消申请列表 |
| `POST` | `/v2/conditional-cancellation/approve` | 确认rFBS取消申请 |
| `POST` | `/v2/conditional-cancellation/reject` | 拒绝rFBS取消申请 |

### 与买家的聊天（6 个）

| HTTP 方法 | API 路径 | 中文用途 |
|---|---|---|
| `POST` | `/v1/chat/send/message` | 发送信息 |
| `POST` | `/v1/chat/send/file` | 发送文件 |
| `POST` | `/v1/chat/start` | 创建新聊天 |
| `POST` | `/v3/chat/list` | 聊天清单 |
| `POST` | `/v3/chat/history` | 聊天历史记录 |
| `POST` | `/v2/chat/read` | 将信息标记为已读 |

### 报告（9 个）

| HTTP 方法 | API 路径 | 中文用途 |
|---|---|---|
| `POST` | `/v1/report/info` | 报告信息 |
| `POST` | `/v1/report/list` | 报告清单 |
| `POST` | `/v1/report/products/create` | 商品报告 |
| `POST` | `/v1/report/postings/create` | 发货报告 |
| `POST` | `/v1/finance/cash-flow-statement/list` | 财务报告 |
| `POST` | `/v1/report/discounted/create` | 减价商品报告 |
| `POST` | `/v1/report/warehouse/stock` | FBS仓库库存报告 |
| `POST` | `/v1/report/marked-products-sales/create` | 标记商品销售报告 |
| `POST` | `/v1/report/realization/posting/create` | 每订单商品销售报告 |

### 财务报告（6 个）

| HTTP 方法 | API 路径 | 中文用途 |
|---|---|---|
| `POST` | `/v2/finance/realization` | 商品销售报告（第2版） |
| `POST` | `/v1/finance/realization/posting` | 按订单细分的商品销售报告 |
| `POST` | `/v3/finance/transaction/list` | 交易清单 |
| `POST` | `/v3/finance/transaction/totals` | 交易汇总数目 |
| `POST` | `/v1/finance/compensation` | 赔偿报告 |
| `POST` | `/v1/finance/decompensation` | 赔偿返还报告 |

### 卖家评级（2 个）

| HTTP 方法 | API 路径 | 中文用途 |
|---|---|---|
| `POST` | `/v1/rating/index/fbs/info` | 获取错误指数：FBS 和 rFBS |
| `POST` | `/v1/rating/index/fbs/posting/list` | 影响错误指数的货件列表 |

### 评价管理（7 个）

| HTTP 方法 | API 路径 | 中文用途 |
|---|---|---|
| `POST` | `/v1/review/comment/create` | 对评价留下评论 |
| `POST` | `/v1/review/comment/delete` | 删除对评价的评论 |
| `POST` | `/v1/review/comment/list` | 评价的评论列表 |
| `POST` | `/v1/review/change-status` | 更改评价状态 |
| `POST` | `/v1/review/count` | 根据状态统计评价数量 |
| `POST` | `/v1/review/info` | 获取评价信息 |
| `POST` | `/v2/review/list` | 获取评价列表 |

### 问题和回答管理（8 个）

| HTTP 方法 | API 路径 | 中文用途 |
|---|---|---|
| `POST` | `/v1/question/answer/create` | 创建对问题的回答 |
| `POST` | `/v1/question/answer/delete` | 删除问题回答 |
| `POST` | `/v1/question/answer/list` | 问题回答列表 |
| `POST` | `/v1/question/change_status` | 更改问题状态 |
| `POST` | `/v1/question/count` | 按状态统计问题数量 |
| `POST` | `/v1/question/info` | 问题详情 |
| `POST` | `/v1/question/list` | 问题列表 |
| `POST` | `/v1/question/top-sku` | 提问数量最多的商品 |

## 测试方法（85 个）

### 其他方法（16 个）

| HTTP 方法 | API 路径 | 中文用途 |
|---|---|---|
| `POST` | `/v1/posting/fbs/split` | 将订单拆分为不带备货的货件 |
| `POST` | `/v1/product/info/warehouse/stocks` | 获取FBS和rFBS仓库库存信息 |
| `POST` | `/v1/product/stairway-discount/by-quantity/set` | 管理按数量折扣 |
| `POST` | `/v1/product/stairway-discount/by-quantity/get` | 获取按数量折扣信息 |
| `POST` | `/v1/finance/balance` | 获取余额报告 |
| `POST` | `/v1/description-category/tips` | 获取用于确定商品类目的提示 |
| `POST` | `/v2/actions/discounts-task/list` | 获取折扣申请列表 |
| `POST` | `/v1/product/visibility/set` | 设置Ozon和Ozon Select的商品可见性 |
| `POST` | `/v1/finance/accrual/postings` | 获取按货件统计的应计项目 |
| `POST` | `/v1/finance/accrual/types` | 获取应计项目参考信息 |
| `POST` | `/v1/finance/accrual/by-day` | 获取某日应计项目 |
| `POST` | `/v1/product/visibility/info` | 获取商品可见性信息 |
| `POST` | `/v1/posting/fbp/get` | 按标识符获取货件信息 |
| `POST` | `/v1/description-category/dependent-attributes` | 获取依赖特征 |
| `POST` | `/v1/description-category/dependent-attributes/values` | 获取子特征的可能值 |
| `POST` | `/v1/return/box/get-by-barcode` | 通过标签条形码获取退货箱信息 |

### 卖家促销活动（18 个）

| HTTP 方法 | API 路径 | 中文用途 |
|---|---|---|
| `POST` | `/v1/seller-actions/create/discount` | 创建折扣促销 |
| `POST` | `/v1/seller-actions/create/discount-with-condition` | 创建基于订单总额的折扣促销 |
| `POST` | `/v1/seller-actions/create/installment` | 创建免息分期促销 |
| `POST` | `/v1/seller-actions/create/multi-level-discount` | 创建多级满额折扣促销 |
| `POST` | `/v1/seller-actions/create/voucher` | 创建促销码折扣活动 |
| `POST` | `/v1/seller-actions/update/discount` | 更新折扣促销 |
| `POST` | `/v1/seller-actions/update/discount-with-condition` | 更新基于订单总额的折扣促销 |
| `POST` | `/v1/seller-actions/update/installment` | 更新免息分期促销 |
| `POST` | `/v1/seller-actions/update/multi-level-discount` | 更新多级满额折扣促销 |
| `POST` | `/v1/seller-actions/update/voucher` | 更新促销码折扣活动 |
| `POST` | `/v1/seller-actions/products/add` | 向卖家促销添加商品 |
| `POST` | `/v1/seller-actions/products/candidates` | 获取卖家促销可用商品 |
| `POST` | `/v1/seller-actions/products/delete` | 移除卖家促销商品 |
| `POST` | `/v1/seller-actions/products/list` | 获取卖家促销商品列表 |
| `POST` | `/v1/seller-actions/archive` | 归档卖家促销活动 |
| `POST` | `/v1/seller-actions/change-activity` | 启用或关闭卖家活动 |
| `POST` | `/v1/seller-actions/list` | 获取卖家促销活动列表 |
| `POST` | `/v1/seller-actions/voucher/get` | 获取CSV格式促销码 |

### Ozon促销活动（4 个）

| HTTP 方法 | API 路径 | 中文用途 |
|---|---|---|
| `POST` | `/v1/actions/auto-add/products/list` | 自动参与促销的商品列表 |
| `POST` | `/v1/actions/auto-add/products/candidates` | 可自动参与促销的商品列表 |
| `POST` | `/v1/actions/auto-add/products/delete` | 删除自动参与促销商品 |
| `POST` | `/v1/actions/auto-add/products/update` | 添加或更新自动参与促销商品 |

### 使用FBP草稿（3 个）

| HTTP 方法 | API 路径 | 中文用途 |
|---|---|---|
| `POST` | `/v1/fbp/warehouse/list` | 获取合作伙伴仓库列表 |
| `POST` | `/v1/fbp/draft/get` | 获取交货草稿信息 |
| `POST` | `/v1/fbp/draft/list` | 交货草稿列表 |

### 处理 FBP direct 交货草稿（10 个）

| HTTP 方法 | API 路径 | 中文用途 |
|---|---|---|
| `POST` | `/v1/fbp/draft/direct/seller-dlv/create` | 创建卖家配送草稿 |
| `POST` | `/v1/fbp/draft/direct/seller-dlv/edit` | 编辑卖家配送草稿 |
| `POST` | `/v1/fbp/draft/direct/timeslot/edit` | 编辑草稿时间段 |
| `POST` | `/v1/fbp/draft/direct/timeslot/get` | 获取直供时间段 |
| `POST` | `/v1/fbp/draft/direct/create` | 创建未指定配送方式草稿 |
| `POST` | `/v1/fbp/draft/direct/delete` | 删除交货草稿 |
| `POST` | `/v1/fbp/draft/direct/product/validate` | 检查合作伙伴仓库商品 |
| `POST` | `/v1/fbp/draft/direct/registrate` | 草稿转正式交货 |
| `POST` | `/v1/fbp/draft/direct/tpl-dlv/create` | 创建第三方物流配送草稿 |
| `POST` | `/v1/fbp/draft/direct/tpl-dlv/edit` | 编辑第三方物流配送草稿 |

### 处理 FBP drop-off 交货草稿（8 个）

| HTTP 方法 | API 路径 | 中文用途 |
|---|---|---|
| `POST` | `/v1/fbp/draft/drop-off/province/list` | 获取省份列表 |
| `POST` | `/v1/fbp/draft/drop-off/point/list` | 获取省内接收点列表 |
| `POST` | `/v1/fbp/draft/drop-off/point/timetable` | 获取接收点营业时间 |
| `POST` | `/v1/fbp/draft/drop-off/product/validate` | 检查仓库可接收商品 |
| `POST` | `/v1/fbp/draft/drop-off/create` | 创建接收点配送草稿 |
| `POST` | `/v1/fbp/draft/drop-off/delete` | 删除接收点配送草稿 |
| `POST` | `/v1/fbp/draft/drop-off/dlv/edit` | 编辑接收点配送详情 |
| `POST` | `/v1/fbp/draft/drop-off/registrate` | 草稿转正式交货 |

### 处理 FBP pick-up 交货草稿（5 个）

| HTTP 方法 | API 路径 | 中文用途 |
|---|---|---|
| `POST` | `/v1/fbp/draft/pick-up/create` | 创建pick-up交货草稿 |
| `POST` | `/v1/fbp/draft/pick-up/delete` | 取消pick-up交货草稿 |
| `POST` | `/v1/fbp/draft/pick-up/dlv/edit` | 修改pick-up交货申请 |
| `POST` | `/v1/fbp/draft/pick-up/product/validate` | 验证pick-up交货商品 |
| `POST` | `/v1/fbp/draft/pick-up/registrate` | 草稿转正式交货 |

### 处理 FBP direct 请求（5 个）

| HTTP 方法 | API 路径 | 中文用途 |
|---|---|---|
| `POST` | `/v1/fbp/order/direct/cancel` | 取消交货 |
| `POST` | `/v1/fbp/order/direct/seller-dlv/edit` | 更新卖家自配送信息 |
| `POST` | `/v1/fbp/order/direct/tpl-dlv/edit` | 更新第三方物流配送信息 |
| `POST` | `/v1/fbp/order/direct/timeslot/edit` | 编辑交货时间段 |
| `POST` | `/v1/fbp/order/direct/timeslot/list` | 获取交货时间段 |

### 处理 FBP drop-off 请求（3 个）

| HTTP 方法 | API 路径 | 中文用途 |
|---|---|---|
| `POST` | `/v1/fbp/order/drop-off/cancel` | 取消drop-off交货 |
| `POST` | `/v1/fbp/order/drop-off/dlv/edit` | 编辑收货点送货信息 |
| `POST` | `/v1/fbp/order/drop-off/timetable` | 获取接收点营业时间 |

### 处理 FBP pick-up 请求（2 个）

| HTTP 方法 | API 路径 | 中文用途 |
|---|---|---|
| `POST` | `/v1/fbp/order/pick-up/cancel` | 取消上门揽收交货 |
| `POST` | `/v1/fbp/order/pick-up/dlv/edit` | 更改取货地点 |

### FBP配送（11 个）

| HTTP 方法 | API 路径 | 中文用途 |
|---|---|---|
| `POST` | `/v1/fbp/act-from/create` | 生成验收证明书 |
| `POST` | `/v1/fbp/act-from/get` | 获取验收证明书生成状态 |
| `POST` | `/v1/fbp/act-to/create` | 生成货物运单 |
| `POST` | `/v1/fbp/act-to/get` | 获取货物运单生成状态 |
| `POST` | `/v1/fbp/archive/get` | 获取已完成交货信息 |
| `POST` | `/v1/fbp/archive/list` | 获取已完成交货列表 |
| `POST` | `/v1/fbp/label/create` | 创建标签生成任务 |
| `POST` | `/v1/fbp/label/get` | 获取标签生成任务状态 |
| `POST` | `/v1/fbp/order/get` | 获取特定交货信息 |
| `POST` | `/v1/fbp/order/list` | 获取交货列表 |
| `POST` | `/v1/posting/fbp/list` | 获取货件列表 |

## Premium 方法（7 个）

### Premium（7 个）

| HTTP 方法 | API 路径 | 中文用途 |
|---|---|---|
| `POST` | `/v1/analytics/data` | 分析数据 |
| `POST` | `/v1/analytics/product-queries` | 获取商品搜索查询信息 |
| `POST` | `/v1/analytics/product-queries/details` | 特定商品查询信息 |
| `POST` | `/v1/finance/realization/by-day` | 每日商品销售报告 |
| `POST` | `/v1/search-queries/text` | 获取按文本筛选的搜索查询列表 |
| `POST` | `/v1/search-queries/top` | 获取热门搜索查询列表 |
| `POST` | `/v1/product/prices/details` | 获取商品价格详细信息 |

## 跨境电商运营常用接口速查

| 业务场景 | 优先关注的 API |
|---|---|
| 商品上传与维护 | `/v3/product/import`、`/v1/product/import/info`、`/v4/product/info/attributes` |
| 商品列表与详情 | `/v3/product/list`、`/v3/product/info/list` |
| 库存同步 | `/v2/products/stocks`、`/v4/product/info/stocks` |
| 价格调整 | `/v1/product/import/prices`、`/v5/product/info/prices` |
| rFBS/FBS 订单拉取 | `/v4/posting/fbs/list`、`/v4/posting/fbs/unfulfilled/list`、`/v3/posting/fbs/get` |
| 订单履约、轨迹 | `/v4/posting/fbs/ship`、`/v2/fbs/posting/tracking-number/set` |
| 物流仓库 | `/v2/warehouse/list`、`/v2/delivery-method/list` |
| 退货与取消申请 | `/v2/returns/rfbs/list`、`/v2/conditional-cancellation/list` |
| 促销活动 | `/v1/actions`、`/v2/actions/candidates`、`/v1/actions/products/activate` |
| 财务结算 | `/v3/finance/transaction/list`、`/v2/finance/realization` |

## 旧版本及迁移注意事项

以下是当前页面历史更新记录提及的**旧版本/迁移示例**，仅用于排查旧代码，不计入上方的接口总数：

| 旧接口 | 文档所提替代/说明 |
|---|---|
| `/v2/product/list` | 历史记录标记过期并移除，使用 `/v3/product/list` |
| `/v2/product/info/list` | 已移除，改为 `/v3/product/info/list` |
| `/v3/products/info/attributes` | 旧版，改用 `/v4/product/info/attributes` |
| `/v3/product/info/stocks` | 已移除，改为 `/v4/product/info/stocks` |
| `/v4/product/info/prices` | 已过期，使用 `/v5/product/info/prices` |
| `/v1/finance/realization` | 已移除，改为 `/v2/finance/realization` |
| `/v1/conditional-cancellation/list` | 旧版；改为 `/v2/conditional-cancellation/list` |
| `/v2/chat/history` | 旧版；改为 `/v3/chat/history` |

**数据质量提醒**：本次提取来源为网页渲染文本，个别导航中文标题有截断或译文不畅；已对明显截断的标题作语义化修正，API 路径未作主观补全。官方页面可能随时更新。建议上线前按权限、调用参数及响应结构再次核验。

---

**来源**：https://docs.ozon.ru/api/seller/zh/  
**整理日期**：2026-11-15  
**目录记录**：267 条，唯一 API 路径 267 条。