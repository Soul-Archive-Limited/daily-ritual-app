// Affiliate product feeds (Awin "Create-a-Feed" CSV, or any similar CSV): the shop's own studio photo of
// each product and a link to buy it. Shops in an affiliate programme license their feed's photos for
// exactly this use, so these are the only shop photos the app shows.
// Columns are found by name, so a feed may have them in any order or with other names (see COLS).

/** Accepted column names for each field, first match wins. */
export const COLS = {
  id: ['aw_product_id', 'merchant_product_id', 'product_id', 'id', 'sku'],
  name: ['product_name', 'title', 'name'],
  brand: ['brand_name', 'brand'],
  // Largest photo first.
  image: ['large_image', 'merchant_image_url', 'image_link', 'image_url', 'image', 'aw_image_url'],
  link: ['aw_deep_link', 'deep_link', 'deeplink', 'link', 'url', 'product_url'],
  shop: ['merchant_name', 'merchant', 'advertiser_name', 'store'],
  ean: ['ean', 'gtin', 'product_gtin', 'upc', 'barcode', 'isbn'],
  category: ['merchant_category', 'category_name', 'product_type', 'category', 'google_product_category'],
  size: ['product_size', 'size', 'quantity', 'volume'],
};

/** Beauty and personal care, in the shop's own category or the product's name. */
const BEAUTY =
  /skin|face|facial|beauty|cosmetic|serum|cream|moistur|cleans|toner|essence|sun ?screen|spf|lip|eye|hair|shampoo|condition|scalp|body|bath|shower|deodor|fragrance|parfum|perfume|toothpaste|oral|mask|exfoli|peel|ampoule|balm|lotion|oil|makeup|make-up|foundation|mascara|nail|shav|beard|grooming/i;
/** Things a beauty shop sells that aren't a routine product. */
const NOT = /gift ?card|voucher|bundle of|tote bag|clothing|dress|shirt|jean|shoe|sneaker|jewel|furniture|phone case/i;

/** CSV text → rows of fields (quotes, doubled quotes, commas and line breaks inside quotes; any delimiter). */
export function parseCsv(text, delimiter = ',') {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += ch;
    } else if (ch === '"' && field === '') quoted = true;
    else if (ch === delimiter) {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      field = '';
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
    } else field += ch;
  }
  if (field !== '' || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();

/**
 * Feed rows → products: name, brand, barcode, studio photo (http or https: only our server fetches it),
 * buy link (https only) and shop.
 * Keeps beauty and personal care; drops rows without a name, photo or link.
 */
export function feedProducts(rows) {
  if (!rows.length) return [];
  const head = rows[0].map((h) => clean(h).toLowerCase().replace(/^﻿/, ''));
  const at = Object.fromEntries(Object.entries(COLS).map(([k, names]) => [k, names.map((n) => head.indexOf(n)).find((i) => i >= 0) ?? -1]));
  const get = (r, k) => (at[k] >= 0 ? clean(r[at[k]]) : '');
  // Each candidate column for a field, so an empty "large_image" falls back to the next one.
  const all = Object.fromEntries(Object.entries(COLS).map(([k, names]) => [k, names.map((n) => head.indexOf(n)).filter((i) => i >= 0)]));
  const first = (r, k) => all[k].map((i) => clean(r[i])).find(Boolean) ?? '';
  const out = [];
  for (const r of rows.slice(1)) {
    const name = get(r, 'name');
    // Photos may be http: our server fetches them (the phone never does), so that's fine.
    const image = first(r, 'image');
    const link = get(r, 'link');
    if (name.length < 3 || name.length > 160 || !/^https?:\/\//.test(image) || !link.startsWith('https://')) continue;
    const category = get(r, 'category');
    if (NOT.test(`${category} ${name}`) || !BEAUTY.test(`${category} ${name}`)) continue;
    const ean = first(r, 'ean').replace(/\D/g, '');
    out.push({
      id: get(r, 'id') || name,
      name,
      brand: get(r, 'brand').slice(0, 60),
      ean: /^\d{8,14}$/.test(ean) ? ean : '',
      image,
      link,
      shop: get(r, 'shop').slice(0, 40),
      size: get(r, 'size').slice(0, 30),
    });
  }
  return out;
}

/** The forms a barcode may be stored in: as given, padded to 13 digits, and without leading zeros. */
export const barcodeForms = (ean) => (ean ? [...new Set([ean, ean.padStart(13, '0'), ean.replace(/^0+/, '')])] : []);

/** Downloads one feed (gzip or plain, CSV with any delimiter) and returns its products. */
export async function loadFeed(url) {
  const { gunzipSync } = await import('node:zlib');
  const res = await fetch(url, { headers: { 'User-Agent': 'DailyRitual-catalog/1.0' } });
  if (!res.ok) throw new Error(`Feed download failed: ${res.status}`);
  let buf = Buffer.from(await res.arrayBuffer());
  if (buf[0] === 0x1f && buf[1] === 0x8b) buf = gunzipSync(buf);
  const text = buf.toString('utf8');
  const first = text.slice(0, text.indexOf('\n'));
  const delimiter = ['|', '\t', ';', ','].find((d) => first.split(d).length > 4) ?? ',';
  return feedProducts(parseCsv(text, delimiter));
}
