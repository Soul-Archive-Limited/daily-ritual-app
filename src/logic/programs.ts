// 28-day programs (Plus): four weeks with one aim a day, built on the routine you already have.
// A program never changes steps or products: it says what to aim for and counts the days you did.
import type { Day, Step } from '@/db/types';
import { isExtra } from '@/db/types';
import { tr } from '@/i18n';
import type { SFSymbol } from 'expo-symbols';

import { addDays, diffDays } from './dates';
import { isActive, slotPct, type DayInfo } from './scoring';
import { stepKind } from './stepKind';

export type ProgramId = 'spf' | 'calm' | 'barrier';
export type ProgramState = { id: ProgramId; start: string; ended?: string };

export const PROGRAM_DAYS = 28;

type Week = { title: string; tips: [string, string] };
export type Program = {
  id: ProgramId;
  name: string;
  blurb: string;
  /** What counts as a good day, in a few words */
  aim: (week: number) => string;
  icon: SFSymbol;
  color: 'morning' | 'night' | 'skin';
  weeks: [Week, Week, Week, Week];
  /** What the routine needs for the program to judge a day, when it's missing */
  needs: (steps: Step[]) => string | null;
  /** Did this day meet the aim? null when the day can't be judged (nothing on the list for it) */
  hit: (x: DayInfo, d: Day | undefined, week: number) => boolean | null;
};

const sunOf = (x: DayInfo) => x.exp.filter((s) => s.slot === 'am' && stepKind(s) === 'sun');
const MOIST = /moistur|cream|lotion|balm|emollient/i;
const creamOf = (x: DayInfo) =>
  x.exp.filter((s) => !isExtra(s.slot) && s.slot !== 'health' && s.type !== 'water' && MOIST.test(`${s.name} ${s.product ?? ''}`) && !isActive(s));

export const PROGRAMS: Program[] = [
  {
    id: 'spf',
    name: 'SPF habit',
    blurb: 'Sunscreen every morning until you stop thinking about it',
    aim: () => tr('Sunscreen on in the morning'),
    icon: 'sun.max.fill',
    color: 'morning',
    weeks: [
      { title: 'Same moment every morning', tips: ['Put it on right after your last cream, before anything else.', 'Keep the bottle next to your toothbrush, where you can’t miss it.'] },
      { title: 'Enough of it', tips: ['Two finger lengths covers face and neck.', 'Don’t forget ears, the back of the neck and the hairline.'] },
      { title: 'Reapply when you’re out', tips: ['Outside for a while? Tap Reapplied SPF after two hours.', 'After a swim or a sweaty walk, it’s time again.'] },
      { title: 'Make it automatic', tips: ['Cloudy days count too: most UV gets through clouds.', 'Inside by a window all day? A morning layer is still worth it.'] },
    ],
    needs: (steps) => (steps.some((s) => s.slot === 'am' && stepKind(s) === 'sun') ? null : tr('Add a sunscreen step to your morning routine first.')),
    hit: (x) => {
      const sun = sunOf(x);
      if (!sun.length) return null;
      return sun.some((s) => !!x.done[s.id]);
    },
  },
  {
    id: 'calm',
    name: 'Calm skin',
    blurb: 'Two weeks off acids, then back slowly, for red or stinging skin',
    aim: (w) => (w < 2 ? tr('Night routine done, no acids') : tr('Night routine done')),
    icon: 'leaf.fill',
    color: 'skin',
    weeks: [
      { title: 'Rest the actives', tips: ['Tap Skip actives on Night: the rest of the routine still counts.', 'Lukewarm water, not hot, and pat dry.'] },
      { title: 'Keep it plain', tips: ['Cleanse, cream, done. Calm skin likes boring.', 'A thicker cream on the driest spots tonight.'] },
      { title: 'One active night back', tips: ['Try one acid on one night this week, never two in a row.', 'Stings or turns red? Skip it again and give it another week.'] },
      { title: 'Back to your usual', tips: ['Back to your usual nights if your skin stayed calm.', 'Do a skin check-in this week to see the change.'] },
    ],
    needs: (steps) => (steps.some((s) => s.slot === 'pm') ? null : tr('Add a night routine first.')),
    hit: (x, d, w) => {
      const pm = x.slot.pm;
      if (!pm.n) return null;
      const usedAcid = w < 2 && x.exp.some((s) => s.slot === 'pm' && isActive(s) && !!d?.done?.[s.id]);
      return slotPct(pm) >= 0.8 && !usedAcid;
    },
  },
  {
    id: 'barrier',
    name: 'Barrier reset',
    blurb: 'Moisture morning and night, and enough water, for tight or flaky skin',
    aim: () => tr('Every cream step done, and most of your water'),
    icon: 'drop.fill',
    color: 'night',
    weeks: [
      { title: 'Seal in moisture', tips: ['Cream on slightly damp skin, within a minute of washing.', 'Cleanser only at night if your face feels tight in the morning.'] },
      { title: 'Less is more', tips: ['No scrubs this week; skip actives on Night if they sting.', 'Short showers, not too hot.'] },
      { title: 'Drink to it', tips: ['A glass of water with each routine makes the goal easy.', 'Dry air or a flight? Add an extra layer of cream.'] },
      { title: 'Keep what worked', tips: ['Notice which nights your skin felt best, and why.', 'Check in with photos to compare with day one.'] },
    ],
    needs: (steps) =>
      steps.some((s) => s.slot !== 'health' && MOIST.test(`${s.name} ${s.product ?? ''}`)) ? null : tr('Add a moisturiser step to your routine first.'),
    hit: (x, d) => {
      const creams = creamOf(x);
      if (!creams.length) return null;
      const water = x.exp.find((s) => s.type === 'water');
      const enough = !water || (d?.water ?? 0) >= 0.75 * (water.goal || 3000);
      return creams.every((s) => !!x.done[s.id]) && enough;
    },
  },
];

export const programOf = (id?: ProgramId) => PROGRAMS.find((p) => p.id === id) ?? null;

export type Cell = 'hit' | 'miss' | 'off' | 'today' | 'later';

export type ProgramProgress = {
  program: Program;
  /** 0-based day of the program today (can be ≥ 28 when finished) */
  day: number;
  week: number;
  finished: boolean;
  cells: Cell[];
  hits: number;
  /** Days that could be judged so far (not counting today unless it's already a hit) */
  judged: number;
  tip: string;
  weekTitle: string;
};

export function programProgress(state: ProgramState, info: (k: string) => DayInfo, days: Record<string, Day>, today: string): ProgramProgress | null {
  const program = programOf(state.id);
  if (!program) return null;
  const end = state.ended && state.ended < today ? state.ended : today;
  const day = Math.max(0, diffDays(state.start, end));
  const finished = day >= PROGRAM_DAYS || !!state.ended;
  const cells: Cell[] = [];
  let hits = 0;
  let judged = 0;
  for (let i = 0; i < PROGRAM_DAYS; i++) {
    const k = addDays(state.start, i);
    if (k > end) {
      cells.push('later');
      continue;
    }
    const r = program.hit(info(k), days[k], Math.floor(i / 7));
    if (k === today && !state.ended && r !== true) {
      cells.push('today');
      continue;
    }
    if (r == null) cells.push('off');
    else {
      judged++;
      if (r) hits++;
      cells.push(r ? 'hit' : 'miss');
    }
  }
  const week = Math.min(3, Math.floor(Math.min(day, PROGRAM_DAYS - 1) / 7));
  const w = program.weeks[week];
  return {
    program,
    day,
    week,
    finished,
    cells,
    hits,
    judged,
    tip: tr(w.tips[day % 2]),
    weekTitle: tr(w.title),
  };
}

/**
 * Which program fits best right now, and why in a few words: irritated skin first (Calm skin), then
 * dryness (Barrier reset), else the sunscreen habit, which helps every goal.
 */
export function suggestProgram(
  goals: string[] | undefined,
  latest: { irritation?: string; scores: Partial<Record<string, number>> } | undefined,
): { id: ProgramId; why: string } {
  const g = new Set(goals ?? []);
  if (latest && (latest.irritation === 'strong' || latest.irritation === 'mild' || (latest.scores.calm ?? 5) <= 2))
    return { id: 'calm', why: tr('Your last check-in says your skin is irritated.') };
  if ((latest?.scores.hydration ?? 5) <= 2) return { id: 'barrier', why: tr('Your last check-in says your skin feels dry.') };
  if (g.has('hydration')) return { id: 'barrier', why: tr('You want more hydrated skin.') };
  if (g.has('clear') || g.has('texture')) return { id: 'calm', why: tr('Calmer skin clears and smooths faster.') };
  return { id: 'spf', why: tr('Daily sunscreen helps every skin goal, from spots to glow.') };
}
