// The monthly Glow report (Plus): one month of routine and skin, compared with the month before.
// Pure numbers here; the screen (src/app/report.tsx) lays them out.
import type { Day, Step } from '@/db/types';
import { isExtra } from '@/db/types';
import { METRICS, type Checkin, type Metric } from '@/skin/model';
import type { SkinRead } from '@/skin/read';
import type { SlotId } from '@/theme/tokens';

import { inRange, monthKeys, monthOf, monthStats, shiftMonth, touched, type InfoFn, type MonthStats } from './progress';
import { frac, slotPct } from './scoring';
import { stepKind } from './stepKind';

export type GlowReport = {
  mk: string;
  m: MonthStats;
  /** Average on logged days, last month (null when nothing was logged) */
  prevAvg: number | null;
  /** Per routine, average over the month's days that had it */
  slots: { id: SlotId; p: number | null }[];
  /** Days the sunscreen step was done, out of the days it was on the list */
  spf: { done: number; of: number } | null;
  /** Days with a run, workout or walk logged */
  active: number;
  /** Skin check-ins this month, oldest first */
  checkins: Checkin[];
  /** First and last front photo this month (same check-in when there was only one) */
  photos: { before: Checkin; after: Checkin } | null;
  /** Change per metric from the first to the last rated check-in this month */
  skin: { metric: Metric; from: number; to: number }[];
  /** The phone's skin read: first and last read this month (same one when there was only one) */
  reads: { first: SkinRead; last: SkinRead } | null;
  /** The month has enough in it to be worth a report */
  ready: boolean;
};

export function glowReport(
  mk: string,
  info: InfoFn,
  days: Record<string, Day>,
  steps: Step[],
  checkinsNewestFirst: Checkin[],
  startedAt: string,
  today: string,
): GlowReport {
  const m = monthStats(mk, info, days, startedAt, today);
  const prev = monthStats(shiftMonth(mk, -1), info, days, startedAt, today);

  const acc: Record<SlotId, { f: number; n: number }> = {
    am: { f: 0, n: 0 },
    pm: { f: 0, n: 0 },
    health: { f: 0, n: 0 },
  };
  let spfDone = 0;
  let spfOf = 0;
  let active = 0;
  const sunIds = new Set(steps.filter((s) => !isExtra(s.slot) && s.slot === 'am' && stepKind(s) === 'sun').map((s) => s.id));
  for (const k of monthKeys(mk)) {
    if (!inRange(k, startedAt, today)) continue;
    const x = info(k);
    const d = days[k];
    if ((d?.activity?.length ?? 0) > 0) active++;
    if (!x.total || !touched(d)) continue;
    for (const id of ['am', 'pm', 'health'] as SlotId[]) {
      if (!x.slot[id].n) continue;
      acc[id].f += slotPct(x.slot[id]);
      acc[id].n++;
    }
    // Any sunscreen step on the morning list that day (snapshots keep old ids too).
    const sun = x.exp.filter((s) => s.slot === 'am' && (sunIds.has(s.id) || stepKind(s) === 'sun'));
    if (sun.length) {
      spfOf++;
      if (sun.some((s) => frac(s, d) >= 1)) spfDone++;
    }
  }

  const cks = checkinsNewestFirst.filter((c) => monthOf(c.date) === mk).reverse();
  const front = cks.filter((c) => c.photos.front);
  const rated = cks.filter((c) => Object.keys(c.scores).length);
  const withRead = cks.filter((c) => c.read);
  const skin: GlowReport['skin'] = [];
  if (rated.length >= 2) {
    for (const [metric] of METRICS) {
      const first = rated.find((c) => c.scores[metric] != null)?.scores[metric];
      const last = [...rated].reverse().find((c) => c.scores[metric] != null)?.scores[metric];
      if (first != null && last != null) skin.push({ metric, from: first, to: last });
    }
  }

  return {
    mk,
    m,
    prevAvg: prev.avg,
    slots: (['am', 'pm', 'health'] as SlotId[]).map((id) => ({ id, p: acc[id].n ? acc[id].f / acc[id].n : null })),
    spf: spfOf ? { done: spfDone, of: spfOf } : null,
    active,
    checkins: cks,
    photos: front.length ? { before: front[0], after: front[front.length - 1] } : null,
    skin,
    reads: withRead.length ? { first: withRead[0].read!, last: withRead[withRead.length - 1].read! } : null,
    ready: m.cnt >= 3 || cks.length > 0,
  };
}

/** Months that have a report, newest first: from the month you started to this one. */
export function reportMonths(startedAt: string, today: string) {
  const out: string[] = [];
  for (let mk = monthOf(today); mk >= monthOf(startedAt) && out.length < 36; mk = shiftMonth(mk, -1)) out.push(mk);
  return out;
}
