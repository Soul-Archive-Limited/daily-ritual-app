-- Every word in the product list with how many products use it, read by search to fix typos
-- ("moistuising" → "moisturising") and join split words ("cera ve" → "cerave"). Kept up to date by FTS5.
CREATE VIRTUAL TABLE IF NOT EXISTS products_vocab USING fts5vocab(products_fts, 'row');
