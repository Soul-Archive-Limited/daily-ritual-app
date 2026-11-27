// Builds the world product list from Open Beauty Facts (the largest open cosmetics database, updated
// daily) plus every product the routine builder suggests, as SQL files for the server's D1 database.
// Run monthly by .github/workflows/products.yml, or by hand: node scripts/products/build.mjs [export.jsonl.gz]
// Output: build/products/*.sql (load into products_next, then 99-swap.sql switches it live).
import { createReadStream, createWriteStream, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createGunzip } from 'node:zlib';

import { barcodeForms, loadFeed } from './feeds.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const out = join(root, 'build/products');
const EXPORT_URL = 'https://static.openbeautyfacts.org/data/openbeautyfacts-products.jsonl.gz';

// The curated list lives in the app (src/data/regions.ts and care.ts); bundle it with the server's esbuild.
const esbuild = createRequire(join(root, 'server/package.json'))('esbuild');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const entry = join(out, 'curated.ts');
writeFileSync(entry, `import { CARE } from '../../src/data/care';\nimport { curatedProducts } from '../../src/data/regions';\nexport default curatedProducts(CARE);\n`);
await esbuild.build({ entryPoints: [entry], outfile: join(out, 'curated.mjs'), bundle: true, platform: 'node', format: 'esm', logLevel: 'warning' });
const curated = (await import(pathToFileURL(join(out, 'curated.mjs')).href)).default;
rmSync(entry);

// Get the export (a local file if given, else download it).
let file = process.argv[2];
if (!file) {
  file = join(out, 'obf.jsonl.gz');
  console.log('Downloading Open Beauty Facts export…');
  const res = await fetch(EXPORT_URL, { headers: { 'User-Agent': 'DailyRitual-catalog/1.0' } });
  if (!res.ok) throw new Error(`Download failed: ${res.status}`);
  await pipeline(Readable.fromWeb(res.body), createWriteStream(file));
}
if (!existsSync(file)) throw new Error(`No export at ${file}`);

const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const key = (s) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
/** OBF stores images under the barcode split into folders of three digits. */
const folder = (code) => (code.length > 8 ? code.replace(/^(...)(...)(...)(.*)$/, '$1/$2/$3/$4') : code);

const best = new Map();
let read = 0;
const rl = createInterface({ input: createReadStream(file).pipe(createGunzip()), crlfDelay: Infinity });
for await (const line of rl) {
  read++;
  let p;
  try {
    p = JSON.parse(line);
  } catch {
    continue;
  }
  const code = clean(p.code);
  const name = clean(p.product_name || p.product_name_en || p.generic_name || p.generic_name_en);
  if (!code || !/^\d{6,14}$/.test(code) || name.length < 3 || name.length > 140) continue;
  const brand = clean(String(p.brands ?? '').split(',')[0]).slice(0, 60);
  const quantity = clean(p.quantity).slice(0, 30);
  const imgs = p.images ?? {};
  const frontKey = [`front_${p.lang}`, 'front_en', ...Object.keys(imgs).filter((k) => k.startsWith('front_'))].find((k) => imgs[k]?.rev);
  const img = frontKey ? `${folder(code)}/${frontKey}.${imgs[frontKey].rev}` : '';
  const countries = (p.countries_tags ?? []).map((c) => String(c).replace(/^\w\w:/, '')).slice(0, 12).join(',');
  const row = { code, name, brand, quantity, img, countries, curated: 0, at: Number(p.last_modified_t) || 0 };
  // Same product listed twice (different barcodes): keep the one with a photo, then the newest.
  const k = key(`${brand} ${name} ${quantity}`);
  const prev = best.get(k);
  if (!prev || (!!img && !prev.img) || (!!img === !!prev.img && row.at > prev.at)) best.set(k, row);
}

/** "CeraVe" + "CeraVe Moisturising Cream" → "cerave moisturising cream" (brand once). */
const full = (r) => {
  const b = key(r.brand);
  const n = key(r.name);
  return n.startsWith(b) ? n : `${b} ${n}`.trim();
};

// The same product in another size or country lends its photo to the ones without.
const photoOf = new Map();
for (const r of best.values()) if (r.img && !photoOf.has(full(r))) photoOf.set(full(r), r.img);
let lent = 0;
for (const r of best.values()) {
  if (!r.img && photoOf.has(full(r))) {
    r.img = photoOf.get(full(r));
    lent++;
  }
}

// For a routine pick, the photo of the closest product in the list: the brand's first word and every
// number (SPF 50, 10%) must be there, plus most other words; UK and US spellings count as the same.
const norm = (w) => w.replace(/^moisturis/, 'moisturiz').replace(/^hydratant/, 'hydrating').replace(/^colour/, 'color');
const toks = (s) => [...new Set(s.replace(/([a-z])(\d)/g, '$1 $2').split(' ').filter((w) => w.length >= 2).map(norm))];
const byWord = new Map();
for (const r of best.values()) {
  if (!r.img) continue;
  for (const w of toks(full(r))) {
    if (!byWord.has(w)) byWord.set(w, []);
    byWord.get(w).push(r);
  }
}
function closestPhoto(name) {
  const ws = toks(key(name));
  if (!ws.length || !byWord.has(ws[0])) return '';
  const nums = ws.filter((w) => /\d/.test(w));
  const rest = ws.filter((w, i) => i > 0 && !/\d/.test(w));
  let pick = null;
  for (const r of byWord.get(ws[0])) {
    const have = new Set(toks(full(r)));
    if (!nums.every((w) => have.has(w))) continue;
    const hit = rest.filter((w) => have.has(w)).length;
    const share = rest.length ? hit / rest.length : 1;
    if (share < 0.7) continue;
    const extra = have.size - (1 + nums.length + hit);
    if (!pick || share > pick.share || (share === pick.share && extra < pick.extra)) pick = { r, share, extra };
  }
  return pick?.r.img ?? '';
}

// The routine builder's own suggestions, so regional favourites are always findable.
const have = new Set([...best.values()].map((r) => full(r)));
let matched = 0;
for (const { name, region } of curated) {
  if (have.has(key(name))) continue;
  const img = closestPhoto(name);
  if (img) matched++;
  best.set(`cur:${key(name)}`, { code: `cur-${key(name).replace(/ /g, '-').slice(0, 60)}`, name, brand: '', quantity: '', img, countries: region, curated: 1, at: 0 });
}
console.log(`Photos lent to ${lent} other sizes; ${matched} routine picks matched to a photo.`);

// Shop feeds from affiliate programmes: the shop's own studio photo and a link to buy. SHOP_FEEDS holds one
// feed URL per line (a GitHub secret, since Awin's URLs carry the API key), optionally after the countries
// the shop delivers to: "GB,IE https://…". A product already in the list
// (same barcode, or same brand and name) gets the shop's photo and link; others are added, up to MAX_SHOP
// new rows so a monthly load stays inside D1's free daily writes. A feed that fails is skipped.
const MAX_SHOP = 25000;
const feeds = String(process.env.SHOP_FEEDS ?? '')
  .split('\n')
  .map((line) => line.trim().split(/\s+/))
  .map((parts) => ({ url: parts.find((p) => p.startsWith('https://')) ?? '', countries: /^[A-Z]{2}(,[A-Z]{2})*$/.test(parts[0]) ? parts[0] : '' }))
  .filter((f) => f.url);
if (feeds.length) {
  const byCode = new Map();
  const byName = new Map();
  for (const r of best.values()) {
    byCode.set(r.code, r);
    if (!byName.has(full(r))) byName.set(full(r), r);
  }
  let upgraded = 0;
  let added = 0;
  for (const [i, { url, countries: where }] of feeds.entries()) {
    let list = [];
    try {
      list = await loadFeed(url);
    } catch (e) {
      console.log(`Shop feed ${i + 1} skipped: ${e.message}`);
      continue;
    }
    for (const f of list) {
      const asRow = { brand: f.brand, name: f.name };
      const target = barcodeForms(f.ean).map((c) => byCode.get(c)).find(Boolean) ?? byName.get(full(asRow));
      if (target) {
        if (target.link) continue;
        Object.assign(target, { img: f.image, shop: f.shop, link: f.link, linkCountries: where });
        upgraded++;
      } else if (added < MAX_SHOP) {
        const code = f.ean || `shop-${key(f.shop).replace(/ /g, '-').slice(0, 20)}-${key(f.id).replace(/ /g, '-').slice(0, 40)}`;
        const row = { code, name: f.name, brand: f.brand, quantity: f.size, img: f.image, countries: '', curated: 0, at: 0, shop: f.shop, link: f.link, linkCountries: where };
        best.set(`shop:${code}`, row);
        byCode.set(code, row);
        byName.set(full(row), row);
        added++;
      }
    }
    console.log(`Shop feed ${i + 1}: ${list.length} beauty products.`);
  }
  console.log(`Shop photos and links on ${upgraded} listed products, ${added} shop products added.`);
}

// SQL in files of ~2,000 rows so each upload stays small.
const rows = [...best.values()];
const q = (s) => `'${String(s).replace(/'/g, "''")}'`;
const schema = `DROP TABLE IF EXISTS products_next;
CREATE TABLE products_next (code TEXT PRIMARY KEY, name TEXT NOT NULL, brand TEXT NOT NULL DEFAULT '', quantity TEXT NOT NULL DEFAULT '', img TEXT NOT NULL DEFAULT '', countries TEXT NOT NULL DEFAULT '', curated INTEGER NOT NULL DEFAULT 0, shop TEXT NOT NULL DEFAULT '', link TEXT NOT NULL DEFAULT '', link_countries TEXT NOT NULL DEFAULT '');
`;
writeFileSync(join(out, '00-next.sql'), schema);
let n = 0;
for (let i = 0; i < rows.length; i += 2000) {
  const part = rows.slice(i, i + 2000);
  const lines = [];
  for (let j = 0; j < part.length; j += 200) {
    const vals = part
      .slice(j, j + 200)
      .map((r) => `(${q(r.code)},${q(r.name)},${q(r.brand)},${q(r.quantity)},${q(r.img)},${q(r.countries)},${r.curated},${q(r.shop ?? '')},${q(r.link ?? '')},${q(r.linkCountries ?? '')})`)
      .join(',\n');
    lines.push(`INSERT OR REPLACE INTO products_next (code,name,brand,quantity,img,countries,curated,shop,link,link_countries) VALUES\n${vals};`);
  }
  writeFileSync(join(out, `${String(++n).padStart(2, '0')}-rows.sql`), lines.join('\n') + '\n');
}
const stamp = new Date().toISOString();
writeFileSync(
  join(out, '99-swap.sql'),
  `DROP TABLE IF EXISTS products_old;
ALTER TABLE products RENAME TO products_old;
ALTER TABLE products_next RENAME TO products;
DROP TABLE products_old;
INSERT INTO products_fts(products_fts) VALUES('rebuild');
INSERT OR REPLACE INTO catalog_meta (k, v) VALUES ('updated', ${q(stamp)}), ('count', ${q(rows.length)});
`,
);
console.log(`Read ${read} products, kept ${rows.length} (${rows.filter((r) => r.img).length} with photos, ${rows.filter((r) => r.curated).length} curated). SQL in ${n + 2} files.`);
