// Rewards: XP, daily goal, levels, daily quests, a league against your own past weeks, and badges.
// Everything is worked out from the log itself (no extra stored state), so it syncs and matches on the website.
import type { Config, Day, LuneOutfit, OrbTheme, Step } from '@/db/types';
import type { SlotId } from '@/theme/tokens';

import { addDays, parseKey } from './dates';
import { hourIn } from './progress';
import { dayInfo, type DayInfo } from './scoring';
import { tr } from '@/i18n';

export const XP = { step: 10, ritual: 20, perfect: 30, activity: 10, spf: 5, quest: 20, checkin: 25 } as const;

export type Quest = {
  id: string;
  title: string;
  /** 0..1 */
  p: number;
  done: boolean;
  xp: number;
  /** SF Symbol name */
  icon: string;
};

export type DayXP = {
  k: string;
  info: DayInfo;
  /** From ticked steps (water counts in part) */
  steps: number;
  /** Finished rituals, perfect day, activity, SPF, check-in, quests */
  bonus: number;
  total: number;
  /** XP for an 80% day: adapts to wash, no-wash and travel days */
  goal: number;
  quests: Quest[];
  /** Rituals (Morning / Night / Health) finished that day */
  rituals: SlotId[];
};

export type Level = { n: number; name: string; from: number; to: number; p: number };

export type LeagueRow = { week: string; label: string; xp: number; you: boolean; rank: number };

export type Badge = {
  id: string;
  name: string;
  desc: string;
  icon: string;
  /** Theme colour name for the medal */
  tone: 'aura' | 'morning' | 'night' | 'health' | 'skin' | 'sage' | 'gold';
  have: number;
  need: number;
  got: boolean;
};

export type Records = {
  bestStreak: number;
  perfectDays: number;
  /** Most XP earned in one Monday-to-Sunday week */
  bestWeek: number;
  /** Steps ticked, all time */
  steps: number;
  /** Litres of water logged, all time */
  litres: number;
  daysLogged: number;
};

export type Rewards = {
  records: Records;
  byDay: Record<string, DayXP>;
  today: DayXP;
  total: number;
  level: Level;
  league: LeagueRow[];
  badges: Badge[];
};

const SLOTS: SlotId[] = ['am', 'pm', 'health'];
const SPF_RE = /sunscreen|spf|uv doux/i;

/** Small stable hash so each day gets its own quests, the same on every device. */
function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

const round10 = (n: number) => Math.round(n / 10) * 10;

/** Today's three quests, picked from the ones that make sense for this day. */
/** `startedAt`: the setup day, which may start after 10:00, so no early-morning quest then. */
export function questsFor(k: string, info: DayInfo, d: Day | undefined, steps: Step[], startedAt?: string): Quest[] {
  const sl = info.slot;
  const water = info.exp.find((s) => s.type === 'water');
  const hasSpf = steps.some((s) => s.slot === 'am' && SPF_RE.test(`${s.name} ${s.product}`) && !s.paused);
  const amDoneBy10 = info.exp.filter(
    (s) => s.slot === 'am' && info.done[s.id] && hourIn(info.done[s.id], info.tz) < 10,
  ).length;
  const pool: (Omit<Quest, 'done' | 'xp'> | null)[] = [
    sl.am.n ? { id: 'am', title: tr('Finish your morning ritual'), p: sl.am.f / sl.am.n, icon: 'sun.max.fill' } : null,
    sl.pm.n ? { id: 'pm', title: tr('Finish your night ritual'), p: sl.pm.f / sl.pm.n, icon: 'moon.fill' } : null,
    water
      ? {
          id: 'water',
          title: tr('Drink {replace} L of water', { replace: ((water.goal || 3000) / 1000).toFixed(1).replace(/\.0$/, '') }),
          p: Math.min(1, info.water / (water.goal || 3000)),
          icon: 'drop.fill',
        }
      : null,
    info.total ? { id: 'glow', title: tr('Reach 80% today'), p: Math.min(1, info.p / 0.8), icon: 'sparkles' } : null,
    info.total >= 4 ? { id: 'perfect', title: tr('Do every step today'), p: info.p, icon: 'star.fill' } : null,
    sl.am.n >= 2 && k !== startedAt
      ? { id: 'early', title: tr('Morning ritual done before 10:00'), p: amDoneBy10 / sl.am.n, icon: 'sunrise.fill' }
      : null,
    { id: 'move', title: tr('Log a run, workout or walk'), p: d?.activity?.length ? 1 : 0, icon: 'figure.run' },
    hasSpf ? { id: 'spf', title: tr('Reapply sunscreen once'), p: d?.spf?.length ? 1 : 0, icon: 'sun.haze.fill' } : null,
  ];
  return (pool.filter(Boolean) as Omit<Quest, 'done' | 'xp'>[])
    .sort((a, b) => hash(k + a.id) - hash(k + b.id))
    .slice(0, 3)
    .map((q) => ({ ...q, done: q.p >= 1, xp: XP.quest }));
}

/** XP earned on one day. */
export function dayXP(
  k: string,
  info: DayInfo,
  d: Day | undefined,
  steps: Step[],
  checkin: boolean,
  startedAt?: string,
): DayXP {
  let fromSteps = 0;
  for (const s of info.exp) {
    fromSteps +=
      s.type === 'water' ? Math.min(1, info.water / (s.goal || 3000)) * XP.step : info.done[s.id] ? XP.step : 0;
  }
  fromSteps = Math.round(fromSteps);
  const rituals = SLOTS.filter((id) => info.slot[id].n > 0 && info.slot[id].d === info.slot[id].n);
  const quests = questsFor(k, info, d, steps, startedAt);
  const bonus =
    rituals.length * XP.ritual +
    (info.total && info.p >= 1 ? XP.perfect : 0) +
    Math.min(2, d?.activity?.length ?? 0) * XP.activity +
    Math.min(2, d?.spf?.length ?? 0) * XP.spf +
    (checkin ? XP.checkin : 0) +
    quests.filter((q) => q.done).length * XP.quest;
  const goal = Math.max(50, round10(info.total * XP.step * 0.8 + XP.ritual));
  return { k, info, steps: fromSteps, bonus, total: fromSteps + bonus, goal, quests, rituals };
}

/**
 * Ranks, read at a glance like a game's: seven tiers of three divisions (Seed I … Halo III), then
 * Celestial at the top, which keeps counting (Celestial 2, 3 …). Each tier has its own colours, frame
 * and emblem, so friends can tell your rank from your avatar alone.
 */
export type TierId = 'seed' | 'sprout' | 'bloom' | 'glow' | 'radiance' | 'aura' | 'halo' | 'celestial';

export type Tier = {
  id: TierId;
  name: string;
  /** Avatar background */
  bg: [string, string];
  /** Frame and emblem */
  ring: [string, string];
  /** Text in the tier's colour */
  ink: string;
  /** What Lune wears on this tier's avatar until you pick something else */
  outfit: LuneOutfit;
  stars?: boolean;
};

export const TIERS: Tier[] = [
  { id: 'seed', name: 'Seed', bg: ['#E6F7EC', '#BDE8CD'], ring: ['#A6E3BD', '#4FB37E'], ink: '#2E8A5A', outfit: 'none' },
  { id: 'sprout', name: 'Sprout', bg: ['#E0F6F0', '#A8E3D2'], ring: ['#86DCC4', '#1E9E7F'], ink: '#13806A', outfit: 'leaf' },
  { id: 'bloom', name: 'Bloom', bg: ['#FFE3EF', '#F8B8D3'], ring: ['#FFA3CB', '#E2508D'], ink: '#C23A77', outfit: 'flowers' },
  { id: 'glow', name: 'Glow', bg: ['#FFE8D6', '#FFBE95'], ring: ['#FFC79E', '#EE7F3F'], ink: '#C2602A', outfit: 'bow' },
  { id: 'radiance', name: 'Radiance', bg: ['#FFF4CC', '#FFD777'], ring: ['#FFE490', '#D4951A'], ink: '#A26F0A', outfit: 'sunnies' },
  { id: 'aura', name: 'Aura', bg: ['#FFC49A', '#B99BF5'], ring: ['#FFB27A', '#9B7BF2'], ink: '#B2477F', outfit: 'scarf' },
  { id: 'halo', name: 'Halo', bg: ['#ECEAFF', '#AEB0FF'], ring: ['#D2CFFF', '#5E5AE8'], ink: '#4B47CF', outfit: 'halo', stars: true },
  {
    id: 'celestial',
    name: 'Celestial',
    bg: ['#221B48', '#6E50D8'],
    ring: ['#FFEAB0', '#D9A12C'],
    ink: '#D9A12C',
    outfit: 'crown',
    stars: true,
  },
];

/** The first level of Celestial; every level after it is Celestial 2, 3 … */
export const TOP_LEVEL = 22;
const DIVISIONS = ['I', 'II', 'III'];

export type Rank = { n: number; tier: Tier; division: number | null; name: string };

export function rankOf(level: number): Rank {
  const n = Math.max(1, Math.floor(level || 1));
  if (n >= TOP_LEVEL) {
    const k = n - TOP_LEVEL + 1;
    return { n, tier: TIERS[TIERS.length - 1], division: null, name: k > 1 ? `${tr('Celestial')} ${k}` : tr('Celestial') };
  }
  const t = Math.floor((n - 1) / 3);
  const d = (n - 1) % 3;
  return { n, tier: TIERS[t], division: d + 1, name: `${tr(TIERS[t].name)} ${DIVISIONS[d]}` };
}

/** Every ranked level's name, Seed I to Celestial. */
export const LEVELS = Array.from({ length: TOP_LEVEL }, (_, i) => rankOf(i + 1).name);

/** What each level unlocks: something for Lune to wear, or new colours for the orb. */
export type Unlock =
  | { level: number; kind: 'outfit'; id: LuneOutfit; name: string }
  | { level: number; kind: 'orb'; id: OrbTheme; name: string };

export const UNLOCKS: Unlock[] = [
  { level: 2, kind: 'outfit', id: 'bow', name: 'Pink bow' },
  { level: 3, kind: 'orb', id: 'dawn', name: 'Dawn orb' },
  { level: 4, kind: 'outfit', id: 'leaf', name: 'Little sprout' },
  { level: 5, kind: 'outfit', id: 'headband', name: 'Spa headband' },
  { level: 6, kind: 'orb', id: 'ocean', name: 'Ocean orb' },
  { level: 7, kind: 'outfit', id: 'flowers', name: 'Flower crown' },
  { level: 9, kind: 'orb', id: 'night', name: 'Night orb' },
  { level: 10, kind: 'outfit', id: 'sunnies', name: 'Sunglasses' },
  { level: 12, kind: 'orb', id: 'gold', name: 'Gold orb' },
  { level: 13, kind: 'outfit', id: 'scarf', name: 'Aura scarf' },
  { level: 15, kind: 'orb', id: 'pearl', name: 'Pearl orb' },
  { level: 19, kind: 'outfit', id: 'halo', name: 'Golden halo' },
  { level: 22, kind: 'outfit', id: 'crown', name: 'Celestial crown' },
];

/**
 * Avatars before ranks were picked by name ("bloom", "halo" …). Friends on older versions still send
 * those, so they map to what Lune wore and the level they stood for.
 */
const LEGACY: Record<string, [LuneOutfit, number]> = {
  seed: ['none', 1],
  sprout: ['bow', 4],
  dew: ['none', 5],
  petal: ['headband', 6],
  bloom: ['flowers', 7],
  glow: ['flowers', 10],
  radiance: ['sunnies', 13],
  luster: ['sunnies', 14],
  aura: ['scarf', 16],
  halo: ['scarf', 19],
  luminous: ['flowers', 20],
  celestial: ['crown', 22],
};

const OUTFITS: LuneOutfit[] = ['none', 'bow', 'leaf', 'headband', 'flowers', 'sunnies', 'scarf', 'halo', 'crown'];

/** The outfit an avatar id stands for: an outfit name, or an avatar name from before ranks. */
export function outfitOf(id?: string): LuneOutfit | undefined {
  if (!id) return undefined;
  if ((OUTFITS as string[]).includes(id)) return id as LuneOutfit;
  return LEGACY[id]?.[0];
}

/** The level an old avatar name stood for (used only when a friend's level isn't known). */
export const legacyLevel = (id?: string) => (id ? LEGACY[id]?.[1] : undefined);

/** XP needed to reach a level: 200 more each time (Sprout in about a week, Celestial in about a year of good days). */
export const levelStart = (n: number) => (200 * (n - 1) * n) / 2;

export function levelOf(xp: number): Level {
  let n = 1;
  while (levelStart(n + 1) <= xp) n++;
  const from = levelStart(n);
  const to = levelStart(n + 1);
  return { n, name: rankOf(n).name, from, to, p: (xp - from) / (to - from) };
}

/** Monday of the week a day falls in. */
const mondayOf = (k: string) => addDays(k, -((parseKey(k).getDay() + 6) % 7));

const WEEK_LABELS = ['This week', 'Last week', '2 weeks ago', '3 weeks ago', '4 weeks ago'];

/** All rewards from the whole log. */
export function rewardsFor(
  config: Config,
  steps: Step[],
  days: Record<string, Day>,
  checkinDates: string[],
  today: string,
): Rewards {
  const checkins = new Set(checkinDates);
  const byDay: Record<string, DayXP> = {};
  let total = 0;

  // Streak walk (same rules as streakCalc) for streak badges, shields and comebacks.
  let run = 0;
  let best = 0;
  let shields = 0;
  let saved = 0;
  let hadLoss = false;
  let comeback = false;
  let perfect = 0;
  let waterDays = 0;
  let early = 0;
  let moon = 0;
  let travelGood = 0;
  let spf = 0;
  let moves = 0;
  let ticks = 0;
  let water = 0;
  let logged = 0;
  const good = new Set<string>();

  for (let k = config.startedAt; k <= today; k = addDays(k, 1)) {
    const d = days[k];
    const info = dayInfo(k, config, steps, d, today);
    const x = dayXP(k, info, d, steps, checkins.has(k), config.startedAt);
    byDay[k] = x;
    total += x.total;
    spf += d?.spf?.length ?? 0;
    moves += d?.activity?.length ?? 0;
    ticks += Object.keys(d?.done ?? {}).length;
    water += d?.water ?? 0;
    if (d && (Object.keys(d.done ?? {}).length || d.water)) logged++;
    if (!info.total) continue;
    if (info.p >= 1) perfect++;
    const w = info.exp.find((s) => s.type === 'water');
    if (w && info.water >= (w.goal || 3000)) waterDays++;
    if (x.rituals.includes('pm')) moon++;
    if (x.rituals.includes('am')) {
      const last = Math.max(...info.exp.filter((s) => s.slot === 'am').map((s) => info.done[s.id] ?? 0));
      if (last && hourIn(last, info.tz) < 9) early++;
    }
    if (info.p >= 0.8) {
      good.add(k);
      if (info.flags.travel) travelGood++;
      run++;
      if (run % 7 === 0 && shields < 2) shields++;
      if (run > best) best = run;
      if (hadLoss && run >= 3) comeback = true;
    } else if (k < today) {
      if (run > 0 && shields > 0) {
        shields--;
        saved++;
      } else {
        if (run > 0) hadLoss = true;
        run = 0;
      }
    }
  }

  // A full Monday-to-Sunday week where every day counted.
  let fullWeek = false;
  for (const k of good) {
    if (parseKey(k).getDay() !== 1) continue;
    if (Array.from({ length: 7 }, (_, i) => addDays(k, i)).every((x) => good.has(x))) fullWeek = true;
  }

  const level = levelOf(total);
  const todayXP =
    byDay[today] ?? dayXP(today, dayInfo(today, config, steps, days[today], today), days[today], steps, false, config.startedAt);

  // League: this week against your last four.
  const thisMon = mondayOf(today);
  const weeks = WEEK_LABELS.map((label, i) => {
    const mon = addDays(thisMon, -7 * i);
    let xp = 0;
    for (let j = 0; j < 7; j++) xp += byDay[addDays(mon, j)]?.total ?? 0;
    return { week: mon, label, xp, you: i === 0 };
  }).filter((w, i) => i === 0 || addDays(w.week, 6) >= config.startedAt);
  const league = [...weeks].sort((a, b) => b.xp - a.xp || (a.you ? -1 : 1)).map((w, i) => ({ ...w, rank: i + 1 }));

  const checkCount = checkinDates.length;
  const b = (
    id: string,
    name: string,
    desc: string,
    icon: string,
    tone: Badge['tone'],
    have: number,
    need: number,
  ): Badge => ({ id, name, desc, icon, tone, have: Math.min(have, need), need, got: have >= need });

  const badges: Badge[] = [
    b('s3', 'Spark', 'A 3-day streak', 'flame.fill', 'aura', best, 3),
    b('s7', 'One week', 'A 7-day streak', 'flame.fill', 'aura', best, 7),
    b('s14', 'Two weeks', 'A 14-day streak', 'flame.fill', 'aura', best, 14),
    b('s30', 'Month of glow', 'A 30-day streak', 'flame.fill', 'aura', best, 30),
    b('s60', 'Unstoppable', 'A 60-day streak', 'flame.fill', 'aura', best, 60),
    b('s100', 'Hundred', 'A 100-day streak', 'crown.fill', 'gold', best, 100),
    b('s365', 'Full orbit', 'A 365-day streak', 'globe.europe.africa.fill', 'gold', best, 365),
    b('p1', 'Flawless', 'Your first perfect day', 'star.fill', 'skin', perfect, 1),
    b('p10', 'Ten perfect', '10 perfect days', 'star.fill', 'skin', perfect, 10),
    b('p50', 'Perfectionist', '50 perfect days', 'star.circle.fill', 'gold', perfect, 50),
    b('w7', 'Hydrated', 'Water goal on 7 days', 'drop.fill', 'health', waterDays, 7),
    b('w30', 'Ocean', 'Water goal on 30 days', 'water.waves', 'health', waterDays, 30),
    b('early', 'Early bird', 'Morning ritual done before 9:00 on 5 days', 'sunrise.fill', 'morning', early, 5),
    b('moon', 'Moonlit', 'Night ritual finished 14 times', 'moon.stars.fill', 'night', moon, 14),
    b('c1', 'First look', 'Your first skin check-in', 'camera.fill', 'skin', checkCount, 1),
    b('c10', 'Skin story', '10 skin check-ins', 'photo.stack.fill', 'skin', checkCount, 10),
    b('shield', 'Saved', 'A shield kept your streak alive', 'shield.fill', 'night', saved, 1),
    b('comeback', 'Comeback', 'Started again and reached 3 days', 'arrow.uturn.up', 'sage', comeback ? 1 : 0, 1),
    b('week', 'Full week', 'Every day of a Monday-to-Sunday week counted', 'calendar', 'sage', fullWeek ? 1 : 0, 1),
    b('travel', 'Still glowing', 'An essentials day that still counted', 'airplane', 'health', travelGood, 1),
    b('sun', 'Sun-safe', 'Reapplied sunscreen 10 times', 'sun.max.fill', 'morning', spf, 10),
    b('move', 'On the move', '10 runs, workouts or walks', 'figure.run', 'sage', moves, 10),
    b('bloom', 'In bloom', 'Reach the Bloom rank', 'camera.macro', 'aura', level.n, 7),
    b('aura', 'Full aura', 'Reach the Aura rank', 'sparkles', 'aura', level.n, 16),
  ];

  // Best week ever, from every Monday since the start.
  let bestWeek = 0;
  for (let mon = mondayOf(config.startedAt); mon <= today; mon = addDays(mon, 7)) {
    let xp = 0;
    for (let j = 0; j < 7; j++) xp += byDay[addDays(mon, j)]?.total ?? 0;
    bestWeek = Math.max(bestWeek, xp);
  }
  const records: Records = {
    bestStreak: best,
    perfectDays: perfect,
    bestWeek,
    steps: ticks,
    litres: Math.round(water / 100) / 10,
    daysLogged: logged,
  };

  return { records, byDay, today: todayXP, total, level, league, badges };
}
