// Skin check-ins: model, wording and when the next one is due (ported from the web app).
import { addDays, diffDays, todayKey } from '@/logic/dates';
import { tr } from '@/i18n';

export type Angle = 'front' | 'left' | 'right';
export const ANGLES: [Angle, string][] = [
  ['front', tr('Front')],
  ['left', tr('Left')],
  ['right', tr('Right')],
];

export type Metric = 'overall' | 'hydration' | 'clarity' | 'calm' | 'texture';
export const METRICS: [Metric, string][] = [
  ['overall', tr('Overall')],
  ['hydration', tr('Hydration')],
  ['clarity', tr('Clarity')],
  ['calm', tr('Calm')],
  ['texture', tr('Texture')],
];
export const METRIC_HINT: Record<Metric, string> = {
  overall: tr('How your skin feels overall'),
  hydration: tr('How tight or comfortable it feels'),
  clarity: tr('Breakouts and clogged pores'),
  calm: tr('Redness, stinging, itch'),
  texture: tr('Bumps and rough patches'),
};
export const ANCHORS: Record<Metric, [string, string]> = {
  overall: [tr('Rough'), tr('Great')],
  hydration: [tr('Very dry, tight'), tr('Comfortable')],
  clarity: [tr('Many breakouts'), tr('Clear')],
  calm: [tr('Red, irritated'), tr('Calm')],
  texture: [tr('Rough, bumpy'), tr('Smooth')],
};
export const WORD = ['', tr('Rough'), tr('Meh'), tr('Okay'), tr('Good'), tr('Great')];

export type Irritation = 'none' | 'mild' | 'strong';

export type Checkin = {
  id: string;
  /** YYYY-MM-DD, one per day */
  date: string;
  /** File names in Documents/checkins */
  photos: Partial<Record<Angle, string>>;
  /** 1–5 per metric; a metric left unrated is missing (never a made-up 3) */
  scores: Partial<Record<Metric, number>>;
  irritation: Irritation;
  note: string;
  /** ms epoch */
  at: number;
  analysis?: unknown;
  /** What the phone measured in the front photo (on the device) */
  read?: import('./read').SkinRead;
  /** A 10-second "how does it feel" from Today: overall score only, no photos */
  quick?: boolean;
};

/** New check-ins start unrated, so nothing is recorded that wasn't chosen. */
export const DEFAULT_SCORES: Partial<Record<Metric, number>> = {};

/** Next check-in: due today if never done or the interval has passed. */
export function checkinDue(list: Checkin[], every: number, today = todayKey()) {
  // A quick check from Today doesn't count: the photo check-in still comes round.
  const last = list.find((c) => !c.quick) ?? null;
  if (!last) return { due: true, inDays: 0, last, every };
  const d = diffDays(today, addDays(last.date, every || 3));
  return { due: d <= 0, inDays: d, last, every };
}

/**
 * Before and after for the share card, from front photos: "month" is the last 30 days (or, with only
 * one photo in that time, the one before it); "all" goes back to the very first. Newest first in `list`.
 */
export function beforeAfter(list: Checkin[], mode: 'month' | 'all', today = todayKey()) {
  const withFront = list.filter((c) => c.photos.front);
  const after = withFront[0];
  if (!after) return null;
  let before: Checkin | undefined;
  if (mode === 'all') before = withFront[withFront.length - 1];
  else {
    const since = addDays(today, -30);
    const inMonth = withFront.filter((c) => c.date >= since);
    before = inMonth.length > 1 ? inMonth[inMonth.length - 1] : withFront.find((c) => c.date < since);
  }
  if (!before || before.id === after.id) return null;
  return { before, after, days: diffDays(before.date, after.date) };
}

/** Once a week, a one-tap "how does your skin feel" on Today, when nothing was rated in the last 7 days. */
export function quickCheckDue(list: Checkin[], today = todayKey(), skipped?: string) {
  if (skipped && diffDays(skipped, today) < 7) return false;
  const rated = list.find((c) => c.scores.overall != null);
  return !rated || diffDays(rated.date, today) >= 7;
}

/** How a quick answer compares with the last rating before it. */
export function quickReply(list: Checkin[], score: number, today = todayKey()) {
  const prev = list.find((c) => c.date < today && c.scores.overall != null)?.scores.overall;
  if (prev == null) return tr('Logged. Next week you’ll see how it’s changing.');
  if (score > prev) return tr('Better than last time ({v} → {v2}). Whatever you’re doing, keep it up.', { v: WORD[prev].toLowerCase(), v2: WORD[score].toLowerCase() });
  if (score < prev)
    return tr('A bit rougher than last time. If it stings or turns red, skip actives for a few nights.');
  return tr('About the same as last time. Steady is good.');
}
