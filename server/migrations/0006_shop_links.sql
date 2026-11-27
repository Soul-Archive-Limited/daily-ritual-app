-- Shop links from affiliate product feeds (Awin and similar): the shop's name and a link to buy the product.
-- Feed products bring the shop's own studio photo; `img` then holds a full https URL instead of an Open
-- Beauty Facts photo path. Filled by scripts/products/build.mjs when SHOP_FEEDS is set.
ALTER TABLE products ADD COLUMN shop TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN link TEXT NOT NULL DEFAULT '';
