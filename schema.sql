DROP TABLE IF EXISTS products;

CREATE TABLE products (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  price NUMERIC(10,2) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_products_created_id
ON products (created_at DESC, id DESC);

CREATE INDEX idx_products_category_created_id
ON products (category, created_at DESC, id DESC);