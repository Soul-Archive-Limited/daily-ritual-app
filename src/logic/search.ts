// Search across the whole app: steps, products, routines, skin check-ins and places in the app.
// Forgiving of typos (same matching as product search). Everything is searched on the phone.
import type { Config, Step } from '@/db/types';
import { isExtra } from '@/db/types';
import { tr } from '@/i18n';
import type { Checkin } from '@/skin/model';

import { fuzzyScore } from './fuzzy';
import { products, type ShelfRecord } from './shelf';

export type Hit =
  | { kind: 'step'; id: string; title: string; sub: string; slot: string; score: number }
  | { kind: 'product'; id: string; title: string; sub: string; score: number }
  | { kind: 'routine'; id: string; title: string; sub: string; score: number }
  | { kind: 'checkin'; id: string; date: string; title: string; sub: string; score: number }
  | { kind: 'place'; id: string; title: string; sub: string; href: string; score: number };

/** Screens and settings people look for by name. Titles are English keys, shown translated. */
export const PLACES: { id: string; title: string; words: string; href: string }[] = [
  { id: 'reminders', title: 'Reminders', words: 'notifications alarm time remind', href: '/profile' },
  { id: 'themes', title: 'Themes and app icon', words: 'theme colour color dark light icon look', href: '/themes' },
  { id: 'plus', title: 'Daily Ritual Plus', words: 'plus subscription premium buy restore purchase', href: '/plus' },
  { id: 'profile', title: 'Profile and settings', words: 'settings profile name height language backup export account privacy', href: '/profile' },
  { id: 'checkin', title: 'Skin check-in', words: 'skin photo check camera scan face', href: '/checkin' },
  { id: 'skin', title: 'Skin history', words: 'skin scores before after timelapse read story', href: '/skin' },
  { id: 'programs', title: '28-day programs', words: 'program calm barrier spf habit challenge', href: '/program' },
  { id: 'report', title: 'Glow report', words: 'report month monthly glow summary', href: '/report' },
  { id: 'barcode', title: 'Scan a barcode', words: 'barcode scan product add ingredients', href: '/product/scan' },
  { id: 'add', title: 'Add a product', words: 'add product new bottle', href: '/product/new' },
  { id: 'routine', title: 'New routine', words: 'routine makeup nails spa shave beard hair body massage new', href: '/routine-new' },
  { id: 'friends', title: 'Friends', words: 'friends leaderboard share code', href: '/friends' },
  { id: 'place', title: 'Location', words: 'location city place uv sun weather', href: '/place' },
  { id: 'ask', title: 'Ask Lune', words: 'ask question ai coach lune help', href: '/ask' },
  { id: 'progress', title: 'Progress', words: 'progress streak stats glow month rewards body weight', href: '/progress' },
  { id: 'shelf', title: 'Shelf', words: 'shelf products bag restock running low', href: '/shelf' },
];

/** Best score of the query against any of the texts (lower is better). */
const best = (q: string, ...texts: (string | undefined)[]) => {
  let s: number | null = null;
  for (const t of texts) {
    if (!t) continue;
    const v = fuzzyScore(q, t);
    if (v != null && (s == null || v < s)) s = v;
  }
  return s;
};

/** Up to `limit` hits per kind, best first; nothing for fewer than 2 characters. */
export function searchAll(
  query: string,
  data: { config: Config; steps: Step[]; shelf: Record<string, ShelfRecord>; checkins: Checkin[] },
  limit = 5,
): Hit[] {
  const q = query.trim();
  if (q.length < 2) return [];
  const out: Hit[] = [];
  const routines = data.config.routines ?? [];
  const slotName = (slot: string) =>
    isExtra(slot as Step['slot'])
      ? (routines.find((r) => r.id === slot)?.name ?? tr('Routine'))
      : tr(slot === 'am' ? 'Morning' : slot === 'pm' ? 'Night' : 'Health');

  const steps = data.steps
    .map((s) => ({ s, score: best(q, tr(s.name), s.name, s.product, s.note) }))
    .filter((x): x is { s: Step; score: number } => x.score != null)
    .sort((a, b) => a.score - b.score)
    .slice(0, limit);
  for (const { s, score } of steps)
    out.push({ kind: 'step', id: s.id, title: tr(s.name), sub: [slotName(s.slot), s.product].filter(Boolean).join(' · '), slot: s.slot, score });

  const prods = products(data.steps, data.shelf)
    .map((p) => ({ p, score: best(q, p.name, data.shelf[p.id]?.ingredients?.slice(0, 400)) }))
    .filter((x): x is { p: ReturnType<typeof products>[number]; score: number } => x.score != null)
    .sort((a, b) => a.score - b.score)
    .slice(0, limit);
  for (const { p, score } of prods)
    out.push({
      kind: 'product',
      id: p.id,
      title: p.name,
      sub: p.steps.length ? [...new Set(p.steps.map((x) => tr(x.name)))].join(', ') : tr('In your bag'),
      score,
    });

  for (const r of routines) {
    const score = best(q, r.name, tr(r.name));
    if (score != null) out.push({ kind: 'routine', id: r.id, title: r.name === tr(r.name) ? r.name : tr(r.name), sub: tr('Routine'), score });
  }

  const cks = data.checkins
    .map((c) => ({ c, score: best(q, c.note, c.date) }))
    .filter((x): x is { c: Checkin; score: number } => x.score != null)
    .slice(0, limit);
  for (const { c, score } of cks)
    out.push({ kind: 'checkin', id: c.id, date: c.date, title: tr('Skin check-in'), sub: c.note || c.date, score });

  for (const p of PLACES) {
    const score = best(q, tr(p.title), p.title, p.words);
    if (score != null) out.push({ kind: 'place', id: p.id, title: tr(p.title), sub: '', href: p.href, score });
  }
  return out;
}
