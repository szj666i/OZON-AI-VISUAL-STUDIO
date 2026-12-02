-- 004_product_components.sql
-- 商品描述、属性、库存、内容评级

CREATE TABLE product_descriptions (
  product_id INTEGER PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE,
  short_description TEXT,
  description TEXT,
  rich_content_json TEXT,
  source_payload_json TEXT,
  synced_at TEXT NOT NULL
) STRICT;

CREATE TABLE product_attributes (
  id INTEGER PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  attribute_id INTEGER,
  complex_id INTEGER,
  attribute_name_ru TEXT,
  value_text TEXT,
  dictionary_value_id INTEGER,
  unit TEXT,
  value_index INTEGER NOT NULL DEFAULT 0,
  raw_attribute_json TEXT,
  synced_at TEXT NOT NULL,
  UNIQUE(product_id, attribute_id, complex_id, value_index)
) STRICT;

CREATE INDEX idx_product_attributes_product ON product_attributes(product_id, attribute_id);

CREATE TABLE product_stock_current (
  id INTEGER PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  fulfillment_type TEXT NOT NULL,
  warehouse_id TEXT NOT NULL,
  warehouse_name TEXT,
  present_quantity INTEGER,
  reserved_quantity INTEGER,
  free_quantity INTEGER,
  source_payload_json TEXT,
  synced_at TEXT NOT NULL,
  UNIQUE(product_id, fulfillment_type, warehouse_id)
) STRICT;

CREATE TABLE product_content_ratings (
  product_id INTEGER PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE,
  sku INTEGER,
  rating_value REAL,
  groups_json TEXT,
  raw_payload_json TEXT,
  synced_at TEXT NOT NULL
) STRICT;
