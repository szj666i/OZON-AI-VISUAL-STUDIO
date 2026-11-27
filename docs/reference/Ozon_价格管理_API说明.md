# Ozon Seller 价格管理 API 说明

> **整理日期：** 2026-11-26\
> **适用场景：** 根据 Ozon Seller
> 后台「价格管理」页面，对商品价格字段进行 API 查询、更新和同步。\
> **接口 Host：** `https://api-seller.ozon.ru`

------------------------------------------------------------------------

## 1. 截图字段与 API 字段映射

  ------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  后台字段（截图）        API 字段                用途说明
  ----------------------- ----------------------- ------------------------------------------------------------------------------------------------------------------------
  最高价格                `price`                 商品价格字段。Ozon 2026 年调整价格术语后，后台采用「Предельная цена（Предельная цена без
                                                  акций）」等新术语；以当前店铺界面显示为准。

  划线价                  `old_price`             折前价/划线展示价。若要清除划线价，更新接口文档说明将 `old_price` 设为 `0`。

  促销活动限制            `min_price`             原「最低价格」，现后台名称为「限制促销和定价策略的价格门槛」。用于限制促销或策略场景下的价格下限，不是活动报名价本身。

  成本                    `net_price`             商品成本字段。

  申报价值                `declared_price`        商品申报价值，用于 Ozon 对商品丢失或损坏的赔偿计算；不是售价、成本或促销最低价。
  ------------------------------------------------------------------------------------------------------------------------------------------------------------------------

### 重要术语变化

Ozon 于 2026-08-31 调整了后台价格术语：

-   「你的价格」改为「无促销时的最高/边界价格」（俄文：`Предельная цена без акций`）。
-   「最低价格」改为「促销和策略限制」（俄文：`Ограничение для акций и стратегий`）。
-   「折前价」改为「划线价」（俄文：`Зачёркнутая цена`）。
-   「网站价格」指买家在商品页面看到的价格，可能已考虑促销和额外折扣，不应直接等同于卖家设置的
    `price`。

Ozon 自 2026-10-12
起逐步引入统一边界价格逻辑：修改商品边界价格可能同步影响其促销参与状态。因此，不要在价格
API 和促销 API 中分别维护互相冲突的价格值。

------------------------------------------------------------------------

## 2. 核心 API 接口

### 2.1 更新商品价格

-   **HTTP 方法：** `POST`
-   **接口路径：** `/v1/product/import/prices`
-   **完整 URL：** `https://api-seller.ozon.ru/v1/product/import/prices`
-   **用途：** 批量更新一个或多个商品的价格字段。

### 2.2 查询商品价格

-   **HTTP 方法：** `POST`
-   **接口路径：** `/v5/product/info/prices`
-   **完整 URL：** `https://api-seller.ozon.ru/v5/product/info/prices`
-   **用途：**
    查询商品价格、划线价、促销限制、成本、价格相关指标及费用信息。

### 2.3 认证请求头

两个接口均使用以下请求头：

``` http
Client-Id: YOUR_CLIENT_ID
Api-Key: YOUR_API_KEY
Content-Type: application/json
```

请将 `Client-Id` 和 `Api-Key`
放在服务端安全保存，不要写入前端页面或公开代码仓库。

------------------------------------------------------------------------

## 3. 更新价格接口示例

### 3.1 请求体

以下示例使用截图中的商家 SKU
和价格作为演示；`min_price`、`net_price`、`declared_price`
是示例值，不代表该商品真实设置。

``` json
{
  "prices": [
    {
      "offer_id": "3014083114-20261126-L0",
      "price": "57.20",
      "old_price": "114.40",
      "min_price": "40.00",
      "net_price": "20.00",
      "declared_price": "25.00",
      "currency_code": "RUB"
    }
  ]
}
```

### 3.2 字段说明

  ----------------------------------------------------------------------------------------------
  字段               类型（请求示例）   是否建议传入      说明
  ------------------ ------------------ ----------------- --------------------------------------
  `offer_id`         string             是，或改用        卖家自己的商品货号。
                                        `product_id`      

  `product_id`       integer            与 `offer_id`     Ozon 商品 ID。更新接口说明：如果两个
                                        二选一            ID 同时传入，会优先使用
                                                          `offer_id`；建议只传一个，避免歧义。

  `price`            string             是                商品价格字段。

  `old_price`        string             按需              划线价；如需清除，按接口说明传 `0`。

  `min_price`        string             按需              促销和策略价格限制。

  `net_price`        string             按需              商品成本。

  `declared_price`   string             按需              申报价值。Ozon 于 2026-09-28
                                                          将该字段加入价格更新请求。

  `currency_code`    string             建议传入          币种，例如
                                                          `RUB`；应与店铺账户币种一致。
  ----------------------------------------------------------------------------------------------

### 3.3 cURL 示例

``` bash
curl --location 'https://api-seller.ozon.ru/v1/product/import/prices' \
  --header 'Client-Id: YOUR_CLIENT_ID' \
  --header 'Api-Key: YOUR_API_KEY' \
  --header 'Content-Type: application/json' \
  --data '{
    "prices": [
      {
        "offer_id": "3014083114-20261126-L0",
        "price": "57.20",
        "old_price": "114.40",
        "min_price": "40.00",
        "net_price": "20.00",
        "declared_price": "25.00",
        "currency_code": "RUB"
      }
    ]
  }'
```

### 3.4 成功响应示例

``` json
{
  "result": [
    {
      "product_id": 1386,
      "offer_id": "3014083114-20261126-L0",
      "updated": true,
      "errors": []
    }
  ]
}
```

**注意：** 批量请求需要逐个检查 `result` 中每个商品的 `updated` 和
`errors`，不能只根据 HTTP 200 判断所有商品均更新成功。

------------------------------------------------------------------------

## 4. 查询价格接口示例

### 4.1 请求体

``` json
{
  "cursor": "",
  "filter": {
    "offer_id": [
      "3014083114-20261126-L0"
    ],
    "visibility": "ALL"
  },
  "limit": 100
}
```

常用参数：

  参数                  说明
  --------------------- ----------------------------------------------------------
  `cursor`              分页游标。首次查询传空字符串；后续分页使用响应中的游标。
  `filter.offer_id`     按卖家 SKU 筛选。
  `filter.product_id`   按 Ozon 商品 ID 筛选。
  `filter.visibility`   商品可见性筛选；示例使用 `ALL`。
  `limit`               单次返回数量；示例使用 `100`。

### 4.2 响应中的重点字段

价格数据位于 `items[].price` 对象中。常用字段包括：

``` json
{
  "offer_id": "3014083114-20261126-L0",
  "product_id": 1386,
  "price": {
    "currency_code": "RUB",
    "price": 57.20,
    "old_price": 114.40,
    "min_price": 40.00,
    "net_price": 20.00,
    "declared_price": 25.00,
    "marketing_price": 0,
    "marketing_seller_price": 0,
    "retail_price": 0,
    "vat": 0.20
  }
}
```

说明：

-   `price.price`：商品价格字段。
-   `price.old_price`：划线价。
-   `price.min_price`：促销和策略价格限制。
-   `price.net_price`：成本。
-   `price.declared_price`：申报价值。该字段于 2026-09-28 加入
    `/v5/product/info/prices` 响应。
-   `price.marketing_price`、`price.marketing_seller_price`：价格营销相关字段；与卖家手动设置的基础价格字段不是同一概念。

以上 JSON
是字段结构示意，具体字段是否返回及数值类型，以当前接口响应为准。

------------------------------------------------------------------------

## 5. 价格更新规则与注意事项

1.  **单个商品更新频率：** 更新价格接口文档注明，每个商品每小时最多更新
    10 次。批量更新也应控制单个 SKU 的调用频率。
2.  **清除划线价：** 将 `old_price` 设为 `0`。
3.  **商品标识：** 建议在 `offer_id` 和 `product_id`
    中选择一个传入；如果同时传入，接口优先使用 `offer_id`。
4.  **价格关系：** 通常应保证 `old_price` 高于 `price`；否则可能出现
    `Old price is less than price` 一类校验错误。
5.  **最低限制：** `min_price`
    应结合当前商品价格和促销规则设置，避免限制值高于当前可设置价格而触发校验问题。
6.  **币种：** `currency_code` 应与卖家账户设置一致，不要仅因为示例使用
    `RUB` 就将其固定写死。
7.  **申报价值：** `declared_price` 用于赔偿计算。Ozon
    会将申报价值与按平台公式计算的赔偿限额比较，赔偿按规则受该限额约束；不要将它当作销售价格或成本。
8.  **申报价值生效时间：** Ozon
    说明申报价值不是即时生效；若在当天莫斯科时间 23:59
    前设置，按公告规则会在后天生效。
9.  **检查逐商品结果：** 对每个 SKU
    记录请求值、响应结果、错误信息和更新时间；更新后可再调用
    `/v5/product/info/prices` 核对。

### 2026 年接口字段变更提醒

-   **2026-09-11：** Ozon 将 `/v1/product/import/prices` 请求中的
    `auto_action_enabled` 和 `manage_elastic_boosting_through_price`
    标记为废弃参数。新集成不要继续依赖这两个旧参数控制自动促销或弹性提升。
-   **2026-09-28：** Ozon 将 `declared_price` 加入
    `/v1/product/import/prices` 请求，以及 `/v5/product/info/prices`
    响应中的 `items.price.declared_price`。
-   **2026-10 起：** Ozon 逐步推行统一边界价格。若价格 API 与促销 API
    分别设置不同的边界价格，可能发生相互覆盖或反复改价。建议在系统中指定一个价格主数据来源，避免两套规则同时写入。

------------------------------------------------------------------------

## 6. 推荐的系统同步流程

``` text
读取本地商品价格主数据
        |
        v
按 SKU 生成价格更新数据
        |
        v
调用 POST /v1/product/import/prices
        |
        v
逐 SKU 检查 updated / errors
        |
        v
记录成功、失败及错误原因
        |
        v
调用 POST /v5/product/info/prices
        |
        v
核对 Ozon 实际价格并更新本地同步状态
```

建议在本地系统中分别保存以下字段，不要把它们合并成一个"价格"字段：

-   销售价格：`price`
-   划线价：`old_price`
-   促销/策略限制：`min_price`
-   商品成本：`net_price`
-   申报价值：`declared_price`
-   币种：`currency_code`
-   最近同步时间、同步状态和 API 错误信息

------------------------------------------------------------------------

## 7. 参考资料

### 用户提供的接口目录

-   《Ozon Seller API 中文接口总目录》，整理日期 2026-11-15。
-   其中「商品价格和库存」分类列出：
    -   `POST /v1/product/import/prices`
    -   `POST /v5/product/info/prices`

### Ozon 官方及接口文档参考

-   [Ozon Seller API 中文文档](https://docs.ozon.ru/api/seller/zh/)
-   [更新价格接口说明（请求示例及频率限制）](https://s.apifox.cn/apidoc/docs-site/3531025/api-121998338)
-   [获取商品价格信息接口说明](https://s.apifox.cn/apidoc/docs-site/3531025/api-306863052)
-   [Ozon：2026-08-31
    后台价格与折扣术语调整](https://seller.ozon.ru/media/news/obnovili-nazvaniya-dlya-cen-i-skidok-v-lichnom-kabinete/)
-   [Ozon：2026-10
    统一边界价格及促销逻辑](https://seller.ozon.ru/media/news/edinaya-predelnaya-cena-menshe-ruchnoj-raboty-s-akciyami/)
-   [Ozon：2026-09-28
    申报价值说明](https://seller.ozon.ru/media/news/obuyavlennuyu-stoimost-uzhe-mozhno-ukazat-chto-eshyo-izmenilos-v-cenah-i-akciyah/)
-   [Ozon Seller API 更新通知（含 2026-09-11、2026-09-28
    字段变更）](https://t.me/s/OzonSellerAPI?before=705)
-   [Ozon：2026-10-22 统一边界价格对 API
    集成的影响](https://dev.ozon.ru/news/840-Seller-API-napominanie-o-edinoi-predelnoi-tsene/)

> **上线前核验：** 本文用于接口字段梳理和集成开发参考。Ozon API
> 会更新，实际调用前应以当前 Seller API
> 文档、店铺权限和真实响应结构为准；先用少量 SKU 测试，再扩大批量更新。