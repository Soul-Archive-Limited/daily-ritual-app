// Typo-tolerant matching for product search: "cerave hydratng", "loreal", "bioderna" still find
// the right product. Pure, so it can be tested.
import { searchable } from './text';

/** Edit distance with swaps counted as one (Damerau–Levenshtein, restricted). */
export function distance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (!m) return n;
  if (!n) return m;
  const d: number[][] = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++)
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  return d[m][n];
}

/** How many mistakes a word of this length may have. */
const allowance = (len: number) => (len <= 3 ? 0 : len <= 6 ? 1 : 2);

const words = (s: string) => searchable(s).split(/[^a-z0-9%]+/).filter(Boolean);

/**
 * How well `query` matches `name`: 0 is exact, higher is looser, null is no match. Every typed word
 * has to match a word in the name (as a prefix while typing, or with a small typo).
 */
export function fuzzyScore(query: string, name: string): number | null {
  const q = words(query);
  const n = words(name);
  if (!q.length) return null;
  let score = 0;
  for (const w of q) {
    let best = Infinity;
    for (const x of n) {
      if (x.startsWith(w)) {
        best = 0;
        break;
      }
      // Compare with the start of the word too, so "hydratng" matches "hydrating".
      const dd = Math.min(distance(w, x), distance(w, x.slice(0, w.length)));
      if (dd <= allowance(w.length)) best = Math.min(best, dd);
    }
    if (best === Infinity) return null;
    score += best;
  }
  return score;
}

/** Best fuzzy matches first; exact ones lead. */
export function fuzzyMatch<X>(items: X[], query: string, nameOf: (x: X) => string, limit = 4): X[] {
  return items
    .map((x) => ({ x, s: fuzzyScore(query, nameOf(x)) }))
    .filter((r): r is { x: X; s: number } => r.s != null)
    .sort((a, b) => a.s - b.s)
    .slice(0, limit)
    .map((r) => r.x);
}

/**
 * Fix likely typos against known words (brands and the person's own products): each typed word that
 * isn't known is swapped for the closest known word within its allowance. Returns null if nothing changed.
 */
export function correctQuery(query: string, known: string[]): string | null {
  const dict = [...new Set(known.flatMap(words))];
  let changed = false;
  const out = words(query).map((w) => {
    if (w.length < 4 || dict.includes(w) || dict.some((d) => d.startsWith(w))) return w;
    let best: { d: string; s: number } | null = null;
    for (const d of dict) {
      const s = distance(w, d);
      if (s <= allowance(w.length) && (!best || s < best.s)) best = { d, s };
    }
    if (best) {
      changed = true;
      return best.d;
    }
    return w;
  });
  return changed ? out.join(' ') : null;
}

/** Common skin, hair and body care brands, to correct typos before searching. */
export const BRANDS = [
  'aveeno', 'avene', 'bioderma', 'biore', 'beauty of joseon', 'cerave', 'cetaphil', 'clinique', 'cosrx', 'dove',
  'drunk elephant', 'elf', 'eucerin', 'garnier', 'glossier', 'la roche posay', 'laneige', 'loreal', 'lancome',
  'minimalist', 'mise en scene', 'neutrogena', 'nivea', 'olay', 'paulas choice', 'simple', 'skin1004', 'the ordinary',
  'the inkey list', 'vaseline', 'vichy', 'kiehls', 'innisfree', 'isntree', 'anua', 'round lab', 'some by mi',
  'torriden', 'medicube', 'purito', 'missha', 'etude', 'klairs', 'banila co', 'heimish', 'skinfood', 'tatcha',
  'fresh', 'origins', 'murad', 'dermalogica', 'skinceuticals', 'peter thomas roth', 'sunday riley', 'ole henriksen',
  'first aid beauty', 'kosas', 'supergoop', 'altruist', 'ultra violette', 'isdin', 'heliocare', 'uriage', 'nuxe',
  'caudalie', 'filorga', 'embryolisse', 'sebamed', 'eau thermale', 'ducray', 'klorane', 'kerastase', 'redken',
  'olaplex', 'moroccanoil', 'pantene', 'head shoulders', 'tresemme', 'schwarzkopf', 'wella', 'matrix', 'aussie',
  'herbal essences', 'ogx', 'briogeo', 'shea moisture', 'cantu', 'colgate', 'sensodyne', 'oral b', 'crest', 'marvis',
  'listerine', 'old spice', 'axe', 'rexona', 'gillette', 'bulldog', 'jack black', 'clinique for men', 'lab series',
  'fixderma', 'brinton', 'dr reddys', 'lacsoft', 'himalaya', 'mamaearth', 'plum', 'dot key', 'wow', 'biotique',
  'lotus', 'lakme', 'nykaa', 'deconstruct', 'derma co', 'foxtale', 'pilgrim', 'aqualogica', 'cetaphil baby',
  'johnsons', 'palmers', 'bio oil', 'burts bees', 'carmex', 'blistex', 'labello', 'eos', 'aquaphor',
];
