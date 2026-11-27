-- The world product list (Open Beauty Facts plus the routine builder's suggestions), refreshed monthly by
-- scripts/products. Searched with FTS5: prefix matches on name and brand, accents ignored.
CREATE TABLE IF NOT EXISTS products (
  code TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  brand TEXT NOT NULL DEFAULT '',
  quantity TEXT NOT NULL DEFAULT '',
  img TEXT NOT NULL DEFAULT '',
  countries TEXT NOT NULL DEFAULT '',
  curated INTEGER NOT NULL DEFAULT 0
);
CREATE VIRTUAL TABLE IF NOT EXISTS products_fts USING fts5(
  name, brand, content='products', content_rowid='rowid', tokenize='unicode61 remove_diacritics 2', prefix='2 3'
);
CREATE TABLE IF NOT EXISTS catalog_meta (k TEXT PRIMARY KEY, v TEXT NOT NULL);
