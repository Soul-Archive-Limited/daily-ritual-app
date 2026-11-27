// Reads each SHOP_FEEDS link and reports what's in it, without loading anything into the database.
// Prints only column names, counts and URL prefixes, never the feed link (it carries the Awin key).
import { gunzipSync } from 'node:zlib';

import { feedProducts, parseCsv } from './feeds.mjs';

const lines = String(process.env.SHOP_FEEDS ?? '').split('\n').map((l) => l.trim()).filter(Boolean);
console.log(`${lines.length} feed line(s).`);
for (const [i, line] of lines.entries()) {
  const url = line.split(/\s+/).find((p) => p.startsWith('https://'));
  if (!url) {
    console.log(`Feed ${i + 1}: no https link on the line (starts with "${line.slice(0, 12)}…").`);
    continue;
  }
  const res = await fetch(url, { headers: { 'User-Agent': 'DailyRitual-catalog/1.0' } });
  let buf = Buffer.from(await res.arrayBuffer());
  console.log(`Feed ${i + 1}: HTTP ${res.status}, ${res.headers.get('content-type')}, ${buf.length} bytes, gzip=${buf[0] === 0x1f && buf[1] === 0x8b}`);
  if (buf[0] === 0x1f && buf[1] === 0x8b) buf = gunzipSync(buf);
  const text = buf.toString('utf8');
  const first = text.slice(0, text.indexOf('\n'));
  const delimiter = ['|', '\t', ';', ','].find((d) => first.split(d).length > 4) ?? ',';
  const rows = parseCsv(text, delimiter);
  console.log(`  delimiter "${delimiter}", ${rows.length} rows`);
  console.log(`  header: ${rows[0]?.slice(0, 40).join(' | ')}`);
  const head = rows[0].map((h) => h.trim().toLowerCase());
  const col = (n) => head.indexOf(n);
  for (const r of rows.slice(1, 3)) {
    const show = (n) => (col(n) >= 0 ? String(r[col(n)]).slice(0, 40) : '(none)');
    console.log(`  sample: name="${show('product_name')}" brand="${show('brand_name')}" cat="${show('merchant_category')}" catname="${show('category_name')}" img="${show('merchant_image_url').slice(0, 24)}" large="${show('large_image').slice(0, 24)}" link="${show('aw_deep_link').slice(0, 24)}" ean="${show('ean')}"`);
  }
  console.log(`  kept by the reader: ${feedProducts(rows).length}`);
}
