import { BRANDS, correctQuery } from '@/logic/fuzzy';

// Product search: the Daily Ritual product list (about 50,000 products from Open Beauty Facts plus the
// routine builder's regional picks, refreshed monthly on our server), merged with a live search of Open
// Beauty Facts (openbeautyfacts.org) so products added this month show up too. Only the typed words and
// the phone's country code are sent; nothing about the person. A product's photo is saved in the app
// (cut out onto a transparent background) only when the person picks that product.

export type FoundProduct = {
  code: string;
  /** "Brand Product name" as it should appear in the routine */
  name: string;
  brand: string;
  quantity: string;
  /** Small photo for the result list */
  image: string | null;
  /** Bigger photo to keep when the product is picked */
  imageLarge: string | null;
  /** A shop's studio photo and buy link, from an affiliate feed (the shop licenses the photo for this) */
  shop?: string;
  link?: string;
  /** Countries the shop delivers to ("GB,IE"), empty for anywhere */
  linkCountries?: string;
};

const URL = 'https://world.openbeautyfacts.org/cgi/search.pl';

type Raw = { code?: string; product_name?: string; brands?: string; quantity?: string; image_front_small_url?: string };

/** "CeraVe" + "Hydrating Cleanser" → "CeraVe Hydrating Cleanser" (no doubled brand). */
export function displayName(brand: string, product: string) {
  const b = brand.split(',')[0].trim();
  const p = product.trim();
  if (!b) return p;
  return p.toLowerCase().startsWith(b.toLowerCase()) ? p : `${b} ${p}`;
}

/** Up to 8 matches with a name, best first, without near-duplicates. */
export function cleanResults(raw: Raw[]): FoundProduct[] {
  const seen = new Set<string>();
  const out: FoundProduct[] = [];
  for (const r of raw) {
    if (!r.product_name?.trim()) continue;
    const name = displayName(r.brands ?? '', r.product_name);
    const key = `${name.toLowerCase()}|${(r.quantity ?? '').toLowerCase().replace(/\s/g, '')}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      code: r.code ?? key,
      name: name.slice(0, 80),
      brand: (r.brands ?? '').split(',')[0].trim(),
      quantity: (r.quantity ?? '').trim(),
      image: r.image_front_small_url?.startsWith('https://') ? r.image_front_small_url : null,
      // Open Beauty Facts serves the same photo at 100, 200, 400 px and full size.
      imageLarge: r.image_front_small_url?.startsWith('https://') ? r.image_front_small_url.replace(/\.200\.jpg$/, '.400.jpg') : null,
    });
    if (out.length >= 8) break;
  }
  return out;
}

/** The server that holds the monthly product list (same as sync). */
export const PRODUCTS_URL = 'https://daily-ritual.fragrant-base-6293.workers.dev/products/search';
const PHOTOS = 'https://images.openbeautyfacts.org/images/products/';

type ListRow = { code: string; name: string; brand: string; quantity: string; img: string; shop?: string; link?: string; link_countries?: string };

/** A shop's studio photo (full URL from an affiliate feed) rather than an Open Beauty Facts photo path. */
const isShopPhoto = (img: string) => img.startsWith('https://');

/** "Nivea Men Deodorant 250mL" with a size of "250 mL" → "Nivea Men Deodorant" (the size shows on its own). */
export function withoutSize(name: string, quantity: string) {
  if (!quantity.trim()) return name;
  const cut = name.replace(/[\s,·-]*\d+(?:[.,]\d+)?\s*(?:ml|g|oz|fl\.?\s?oz|l)\.?\s*$/i, '').trim();
  return cut.length >= 3 ? cut : name;
}

/** Rows from our list → results: a shop's studio photo as is, or Open Beauty Facts' own at 200 and 400 px. */
export function fromList(rows: ListRow[]): FoundProduct[] {
  return rows.map((r) => ({
    code: r.code,
    name: withoutSize(displayName(r.brand, r.name), r.quantity).slice(0, 80),
    brand: r.brand,
    quantity: r.quantity,
    image: !r.img ? null : isShopPhoto(r.img) ? r.img : `${PHOTOS}${r.img}.200.jpg`,
    imageLarge: !r.img ? null : isShopPhoto(r.img) ? r.img : `${PHOTOS}${r.img}.400.jpg`,
    ...(r.link?.startsWith('https://') ? { shop: r.shop || undefined, link: r.link, linkCountries: r.link_countries || undefined } : {}),
  }));
}

/** Our list first, then live results that aren't already there; at most 10, one per name and size. */
export function mergeResults(mine: FoundProduct[], live: FoundProduct[], max = 10): FoundProduct[] {
  const seen = new Set<string>();
  const out: FoundProduct[] = [];
  const k = (p: FoundProduct) => `${p.name.toLowerCase().replace(/[^a-z0-9]+/g, '')}|${p.quantity.toLowerCase().replace(/\s/g, '')}`;
  for (const p of [...mine, ...live]) {
    if (seen.has(p.code) || seen.has(k(p))) continue;
    seen.add(p.code);
    seen.add(k(p));
    out.push(p);
    if (out.length >= max) break;
  }
  return out;
}

/** Results, plus what our server actually searched when it fixed the spelling ("moistuising" → "moisturising"). */
export type Found = FoundProduct[] & { used?: string | null };

async function searchList(q: string, country: string, signal?: AbortSignal): Promise<Found> {
  const params = new URLSearchParams({ q: q.slice(0, 80), country, limit: '12' });
  const res = await fetch(`${PRODUCTS_URL}?${params}`, { signal });
  if (!res.ok) throw new Error(`list ${res.status}`);
  const json = (await res.json()) as { products?: ListRow[]; used?: string | null };
  const out: Found = fromList(json.products ?? []);
  out.used = json.used ?? null;
  return out;
}

/** Wait for a promise, or give up after `ms` with a fallback. */
const within = <T,>(p: Promise<T>, ms: number, fallback: T) =>
  Promise.race([p, new Promise<T>((done) => setTimeout(() => done(fallback), ms))]);

export async function searchProducts(query: string, signal?: AbortSignal, country = ''): Promise<Found> {
  const q = query.trim();
  if (q.length < 3) return [];
  const mine = searchList(q, country, signal).catch(() => null);
  const live = searchOpen(q, signal).catch(() => null);
  const first = await mine;
  // Plenty from our list: give the live search only a moment longer, so results appear fast.
  const second = first && first.length >= 5 ? await within(live, 1200, [] as FoundProduct[] | null) : await live;
  if (!first && !second) throw new Error('offline');
  const out: Found = rankResults(q, mergeResults(first ?? [], second ?? [], 24)).slice(0, 10) as Found;
  out.used = first?.used ?? null;
  return out;
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
const STOP = new Set(['the', 'and', 'for', 'with', 'de', 'la', 'le', 'by', 'ml', 'g']);
const GENERIC = new Set(['lip', 'lips', 'balm', 'cream', 'face', 'body', 'hair', 'serum', 'oil', 'mask', 'sun', 'skin', 'shampoo', 'gel', 'wash', 'lotion', 'soap', 'eye', 'hand', 'night', 'day']);

/** How many of the typed words a result has (exact, as a prefix, or one letter off for longer words). */
function coverage(words: string[], text: string) {
  const have = norm(text).split(' ');
  let hit = 0;
  for (const w of words) {
    if (have.some((h) => h === w || h.startsWith(w) || (w.length >= 5 && h.length >= 4 && Math.abs(h.length - w.length) <= 1 && lev1(h, w))))
      hit++;
  }
  return words.length ? hit / words.length : 0;
}
/** At most one letter added, removed or changed. */
function lev1(a: string, b: string) {
  if (a === b) return true;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i);
}

/**
 * Best match first: every typed word present, the brand you typed, then ones with a photo (a shop's studio one first). When some
 * results have the brand and all the words, loose matches from other brands are dropped.
 */
export function rankResults<P extends FoundProduct>(query: string, list: P[]): P[] {
  const words = norm(query)
    .split(' ')
    .filter((w) => w.length >= 2 && !STOP.has(w));
  const q = ` ${norm(query)} `;
  const scored = list.map((p, i) => {
    const brand = norm(p.brand || p.name.split(' ')[0] || '');
    const first = brand.split(' ')[0];
    // A "brand" that's really a product word (some entries say "Lip Balm") doesn't count.
    const brandHit = first.length >= 3 && !GENERIC.has(first) && q.includes(` ${first} `);
    const cov = coverage(words, `${p.brand} ${p.name}`);
    return { p, i, brandHit, cov, score: cov * 10 + (brandHit ? 4 : 0) + (p.image ? 1.5 : 0) + (p.link ? 1 : 0) };
  });
  const strong = scored.some((x) => x.brandHit && x.cov === 1);
  return scored
    .filter((x) => !strong || x.brandHit || x.cov >= 0.75)
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .map((x) => x.p);
}

type Images = Record<string, { imgid?: string | number; rev?: string | number; sizes?: Record<string, { w: number; h: number }> }>;

/** Folder of a product's photos on Open Beauty Facts ("8809643053273" → "880/964/305/3273"). */
export const photoPath = (code: string) => (code.length > 8 ? code.replace(/^(\d{3})(\d{3})(\d{3})(\d+)$/, '$1/$2/$3/$4') : code);

/**
 * The best photo of a product: its sharpest front photo at full size (at least 600 px on the short side),
 * or null when there's no good one. The phone then cuts it out onto a clean background.
 */
export async function bestPhoto(code: string, signal?: AbortSignal): Promise<string | null> {
  if (!/^\d{8,14}$/.test(code)) return null;
  try {
    const res = await fetch(`https://world.openbeautyfacts.org/api/v2/product/${code}.json?fields=images`, {
      signal,
      headers: { 'User-Agent': 'DailyRitual/1.0 (iOS app)' },
    });
    if (!res.ok) return null;
    const images = ((await res.json()) as { product?: { images?: Images } }).product?.images ?? {};
    let best: { url: string; area: number } | null = null;
    for (const [key, v] of Object.entries(images)) {
      if (!/^front(_[a-z]{2})?$/.test(key) || !v.rev) continue;
      const full = v.sizes?.full;
      if (!full || Math.min(full.w, full.h) < 600) continue;
      const area = full.w * full.h;
      if (!best || area > best.area) best = { url: `${PHOTOS}${photoPath(code)}/${key}.${v.rev}.full.jpg`, area };
    }
    return best?.url ?? null;
  } catch {
    return null;
  }
}

/**
 * A photo for a product already on the shelf, found by its name: the best-ranked match that has every
 * word and the brand, and a good front photo. Null when not sure, so nothing wrong is offered.
 */
export async function findPhotoFor(name: string, signal?: AbortSignal): Promise<{ url: string; match: FoundProduct } | null> {
  const list = await searchProducts(name, signal).catch(() => [] as FoundProduct[]);
  const words = norm(name)
    .split(' ')
    .filter((w) => w.length >= 2 && !STOP.has(w));
  const close = list.slice(0, 5).filter((p) => coverage(words, `${p.brand} ${p.name}`) >= 0.8);
  // A shop's studio photo first; else the sharpest open-data photo.
  const studio = close.find((p) => p.link && p.imageLarge);
  if (studio?.imageLarge) return { url: studio.imageLarge, match: studio };
  for (const p of close) {
    const url = await bestPhoto(p.code, signal);
    if (url) return { url, match: p };
  }
  return null;
}

async function searchOpen(q: string, signal?: AbortSignal): Promise<FoundProduct[]> {
  const params = new URLSearchParams({
    search_terms: q.slice(0, 80),
    search_simple: '1',
    action: 'process',
    json: '1',
    page_size: '12',
    fields: 'code,product_name,brands,quantity,image_front_small_url',
  });
  const res = await fetch(`${URL}?${params}`, { signal, headers: { 'User-Agent': 'DailyRitual/1.0 (iOS)' } });
  if (!res.ok) throw new Error(`search ${res.status}`);
  const json = (await res.json()) as { products?: Raw[] };
  return cleanResults(json.products ?? []);
}

/**
 * Search that forgives typos. Tries what was typed; then with spelling fixed against known brands and the
 * person's own products; then fewer words, for related products. Says which query found the results.
 */
export async function searchForgiving(
  query: string,
  known: string[],
  signal?: AbortSignal,
  search: (q: string, s?: AbortSignal) => Promise<Found> = searchProducts,
): Promise<{ list: FoundProduct[]; used: string; related: boolean }> {
  const q = query.trim();
  const tries: [string, boolean][] = [[q, false]];
  const fixed = correctQuery(q, [...BRANDS, ...known]);
  if (fixed) tries.push([fixed, false]);
  const base = (fixed ?? q).split(/\s+/);
  for (let n = base.length - 1; n >= 1; n--) {
    const shorter = base.slice(0, n).join(' ');
    if (shorter.length >= 3) tries.push([shorter, true]);
  }
  for (const [t, related] of tries) {
    const list = await search(t, signal);
    if (list.length) return { list, used: list.used ?? t, related };
  }
  return { list: [], used: q, related: false };
}
