// Product search over the world list in D1 (see migrations/0004_products.sql and scripts/products).
// Public and read-only: no account needed, nothing about the person is stored.

/** Country (ISO code) → how Open Beauty Facts names it, to rank products sold there first. */
const COUNTRY: Record<string, string> = {
  IN: 'india', US: 'united-states', GB: 'united-kingdom', CA: 'canada', AU: 'australia', NZ: 'new-zealand',
  FR: 'france', DE: 'germany', ES: 'spain', IT: 'italy', PT: 'portugal', NL: 'netherlands', BE: 'belgium',
  CH: 'switzerland', AT: 'austria', PL: 'poland', UA: 'ukraine', RO: 'romania', GR: 'greece', SE: 'sweden',
  NO: 'norway', DK: 'denmark', FI: 'finland', IE: 'ireland', CZ: 'czech-republic', HU: 'hungary', TR: 'turkey',
  RU: 'russia', MA: 'morocco', DZ: 'algeria', TN: 'tunisia', EG: 'egypt', SA: 'saudi-arabia', AE: 'united-arab-emirates',
  IL: 'israel', ZA: 'south-africa', NG: 'nigeria', KE: 'kenya', MX: 'mexico', BR: 'brazil', AR: 'argentina',
  CL: 'chile', CO: 'colombia', PE: 'peru', JP: 'japan', KR: 'south-korea', CN: 'china', TW: 'taiwan', HK: 'hong-kong',
  SG: 'singapore', MY: 'malaysia', TH: 'thailand', ID: 'indonesia', PH: 'philippines', VN: 'vietnam', PK: 'pakistan',
  BD: 'bangladesh', LK: 'sri-lanka',
};
/** Region of the routine builder that curated products are tagged with. */
const REGION: Record<string, string> = {
  IN: 'in', US: 'us', CA: 'us', KR: 'kr', JP: 'jp', AU: 'au', NZ: 'au',
  SG: 'asia', MY: 'asia', TH: 'asia', ID: 'asia', PH: 'asia', VN: 'asia', TW: 'asia', HK: 'asia',
  MX: 'latam', BR: 'latam', AR: 'latam', CL: 'latam', CO: 'latam', PE: 'latam',
};

/** `img` is an Open Beauty Facts photo path, or a shop's studio photo (a full https URL) with its `shop` and buy `link`. */
export type FoundRow = { code: string; name: string; brand: string; quantity: string; img: string; curated: number; shop: string; link: string; link_countries: string };

/** Lower case, no accents, split into words (Latin, Cyrillic, kana, CJK, Hangul). */
export function words(q: string) {
  return q
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .split(/[^a-z0-9Ѐ-ӿ぀-ヿ一-鿿가-힯]+/)
    .filter(Boolean)
    .slice(0, 10);
}

/** Small words people type that product names rarely contain. */
const STOP = new Set(['with', 'and', 'for', 'the', 'of', 'an', 'avec', 'pour', 'mit', 'und', 'fur', 'con', 'para', 'del', 'my', 'to', 'in']);

/**
 * Words that mean the same thing on a label, matched by any of these prefixes. "sunscreen" finds "SPF 50",
 * "cream" finds "Crème", "moisturiser" finds "Moisturizing".
 */
const SAME: string[][] = [
  ['sun', 'spf', 'solar', 'solair', 'fps', 'lsf', 'uv', 'anthelios', 'sonnen'],
  ['moistur', 'hydratant', 'feuchtigkeit'],
  ['cream', 'creme', 'crema', 'krem'],
  ['cleans', 'wash', 'nettoyant', 'reinig', 'limpi', 'foam'],
  ['face', 'facial', 'visage', 'gesicht', 'rostro'],
  ['shampo', 'champu', 'szampon'],
  ['condition', 'apres', 'acondicion'],
  ['deo', 'antiperspir'],
  ['toothpaste', 'dentifric', 'zahnpast'],
  ['eye', 'yeux', 'augen', 'ojos'],
  ['lip', 'levre', 'lippen', 'labio'],
  ['serum', 'ampoule', 'essence'],
  ['toner', 'tonic', 'toniq'],
  ['exfoli', 'peel', 'gommage', 'scrub'],
];

/** Words that say little about which product it is. */
const PLAIN = new Set(['lotion', 'gel', 'care', 'skin', 'daily', 'cream', 'face']);
const weight = (w: string) => (PLAIN.has(w) || PLAIN.has(groupOf(w)?.[0] ?? '') ? 0.5 : 1);

/** The group a typed word belongs to, if any. */
const groupOf = (w: string) => (w.length >= 3 ? SAME.find((g) => g.some((x) => w.startsWith(x) || (w.length >= 4 && x.startsWith(w)))) : undefined);

/** Edit distance with a swap counted as one. */
export function distance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const d: number[][] = Array.from({ length: m + 1 }, (_, i) => [i, ...Array<number>(n).fill(0)]);
  for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++)
    for (let j = 1; j <= n; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  return d[m][n];
}
const allowance = (len: number) => (len <= 4 ? 1 : len <= 8 ? 2 : 3);

type Vocab = { exact(w: string): Promise<number>; hasPrefix(w: string): Promise<boolean>; near(w: string): Promise<{ term: string; doc: number }[]> };

export function productVocab(db: D1Database): Vocab {
  // Before migration 0005 (or if the list is being reloaded) there's no word list: search as typed.
  const safe = async <T,>(f: () => Promise<T>, fallback: T) => {
    try {
      return await f();
    } catch {
      return fallback;
    }
  };
  return {
    exact: (w) =>
      safe(async () => (await db.prepare('SELECT doc FROM products_vocab WHERE term = ?1').bind(w).first<{ doc: number }>())?.doc ?? 0, 0),
    hasPrefix: (w) =>
      safe(async () => !!(await db.prepare('SELECT 1 FROM products_vocab WHERE term >= ?1 AND term < ?2 LIMIT 1').bind(w, `${w}\uffff`).first()), true),
    near: (w) =>
      safe(
        async () =>
          (
            await db
              .prepare('SELECT term, doc FROM products_vocab WHERE term >= ?1 AND term < ?2 AND length(term) BETWEEN ?3 AND ?4 AND doc >= 2')
              .bind(w[0], `${w[0]}\uffff`, w.length - 2, w.length + 2)
              .all<{ term: string; doc: number }>()
          ).results,
        [],
      ),
  };
}

/**
 * What was typed → the words to search for: filler words dropped, split brand names joined ("cera ve"),
 * typos fixed against words that really appear in the list. `changed` says whether it differs.
 */
export async function understand(q: string, vocab: Vocab) {
  const typed = words(q);
  let ws = typed.filter((w) => !STOP.has(w));
  if (!ws.length) ws = typed;
  // Join a word with the next when together they're a known word that's more common: "cera ve" → "cerave".
  const joined: string[] = [];
  for (let i = 0; i < ws.length; i++) {
    const a = ws[i];
    const b = ws[i + 1];
    if (b && a.length + b.length >= 5) {
      const both = await vocab.exact(a + b);
      if (both >= 2 && both > Math.min(await vocab.exact(a), await vocab.exact(b))) {
        joined.push(a + b);
        i++;
        continue;
      }
    }
    joined.push(a);
  }
  const fixed: string[] = [];
  let quiet = [...joined];
  for (const [i, w] of joined.entries()) {
    if (w.length < 4 || /\d/.test(w) || groupOf(w) || (await vocab.hasPrefix(w))) {
      fixed.push(w);
      continue;
    }
    // "paulas" → "paula" (labels say "Paula's", which splits into "paula" + "s"): not worth mentioning.
    if (w.endsWith('s') && (await vocab.exact(w.slice(0, -1))) >= 2) {
      fixed.push(w.slice(0, -1));
      quiet[i] = w.slice(0, -1);
      continue;
    }
    let best: { term: string; d: number; doc: number } | null = null;
    for (const c of await vocab.near(w)) {
      // Compare with the whole word and with its start, so a half-typed word with a typo still counts.
      const d = Math.min(distance(w, c.term), c.term.length > w.length ? distance(w, c.term.slice(0, w.length)) + 0.5 : 99);
      if (d <= allowance(w.length) && (!best || d < best.d || (d === best.d && c.doc > best.doc))) best = { term: c.term, d, doc: c.doc };
    }
    fixed.push(best?.term ?? w);
  }
  // Only a real change counts (a fixed typo or joined words), not dropped filler words.
  quiet = quiet.filter(Boolean);
  return { words: fixed, changed: fixed.join(' ') !== quiet.join(' ') };
}

/** One FTS5 term per word: a prefix, or any of its same-meaning prefixes. Quoted, so nothing typed is syntax. */
const term = (w: string) => {
  const g = groupOf(w);
  const alts = g ? [...new Set([...g, w])] : [w];
  return alts.length > 1 ? `(${alts.map((x) => `"${x}"*`).join(' OR ')})` : `"${w}"*`;
};

/** Words to FTS5 prefix terms: "cera mois" → "cera"* "mois"* (quoted, so nothing in the text is syntax). */
export function ftsQuery(q: string) {
  const ws = words(q).slice(0, 8);
  return ws.length ? ws.map((w) => `"${w}"*`).join(' ') : null;
}

/** Whether a product's text has a word starting with this word (or one of its same-meaning prefixes). */
function matches(text: string[], w: string) {
  const alts = groupOf(w) ?? [w];
  return text.some((t) => t.startsWith(w) || alts.some((a) => t.startsWith(a)));
}

const RANKED = `SELECT p.code, p.name, p.brand, p.quantity, p.img, p.curated, p.shop, p.link, p.link_countries
  FROM products_fts f JOIN products p ON p.rowid = f.rowid
  WHERE products_fts MATCH ?1
  ORDER BY bm25(products_fts, 4.0, 2.0)
    - (CASE WHEN ?2 <> '' AND instr(',' || p.countries || ',', ',' || ?2 || ',') > 0 THEN 3 ELSE 0 END)
    - (CASE WHEN p.curated = 1 AND (p.countries = ?3 OR p.countries = 'global') THEN 3 ELSE 0 END)
    - (CASE WHEN p.img <> '' THEN 2 ELSE 0 END)
    - (CASE WHEN p.link <> '' THEN 1 ELSE 0 END)
  LIMIT ?4`;

/** The same product in another size or country counts once; it borrows a photo (a shop's studio one first) and buy link. */
function dedupe(rows: FoundRow[]) {
  const by = new Map<string, FoundRow>();
  for (const r of rows) {
    const b = words(r.brand).join(' ');
    const n = words(r.name).join(' ');
    // A name that already says the brand is the key on its own, so a misspelt brand field doesn't split it.
    const first = b.split(' ')[0];
    const k = n.startsWith(b) || (first && n.split(' ').length >= 3 && n.split(' ').includes(first)) ? n : `${b} ${n}`;
    const prev = by.get(k);
    if (!prev) by.set(k, { ...r });
    else if (!prev.link && r.link) Object.assign(prev, { img: r.img, shop: r.shop, link: r.link, link_countries: r.link_countries });
    else if (!prev.img && r.img) prev.img = r.img;
  }
  return [...by.values()];
}

export async function searchProducts(db: D1Database, q: string, country?: string | null, limit = 20) {
  const { words: ws } = await understand(q, productVocab(db));
  return (await findProducts(db, ws, country, limit)).rows;
}

/** Search with typo fixing; `used` is what was searched when it differs from what was typed. */
export async function findProducts(db: D1Database, ws: string[], country?: string | null, limit = 20) {
  if (!ws.length) return { rows: [] as FoundRow[] };
  const c = (country ?? '').toUpperCase();
  const slug = COUNTRY[c] ?? '';
  const region = REGION[c] ?? (slug ? 'eu' : 'global');
  const max = Math.min(Math.max(limit, 1), 40);
  const run = async (match: string, n: number) =>
    (await db.prepare(RANKED).bind(match, slug, region, n).all<FoundRow>()).results;

  // Every word first. Best text match first, nudged up when sold in your country, a routine pick, or with a photo.
  let rows = dedupe(await run(ws.map(term).join(' AND '), 80));
  // Too few: also show products that match all but one word ("cream" when the label says "lotion").
  // Plain words like "cream" or "face" weigh half, so "sunscreen" decides more than "cream" does.
  if (rows.length < 6 && ws.length >= 3) {
    const loose = await run(ws.map(term).join(' OR '), 200);
    const total = ws.reduce((t, w) => t + weight(w), 0);
    const need = total - Math.max(...ws.map(weight));
    const extra = loose
      .map((r, i) => {
        const text = words(`${r.brand} ${r.name}`);
        return { r, i, score: ws.reduce((t, w) => t + (matches(text, w) ? weight(w) : 0), 0) };
      })
      .filter((x) => x.score >= need)
      .sort((a, b) => b.score - a.score || a.i - b.i)
      .map((x) => x.r);
    rows = dedupe([...rows, ...extra]);
  }
  return { rows: rows.slice(0, max) };
}
