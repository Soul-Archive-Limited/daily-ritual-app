-- Which countries a shop link sells to ("GB,IE"), so people only see a Buy link for a shop that delivers
-- to them. Empty means anywhere. Filled from the country codes in front of each SHOP_FEEDS line.
ALTER TABLE products ADD COLUMN link_countries TEXT NOT NULL DEFAULT '';
