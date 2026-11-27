import { isExtra, type Config, type Day, type DayFlags, type ExtraRoutine, type Step, type StepRule } from '@/db/types';

import { addDays, diffDays, parseKey } from './dates';

/** Wash / exfoliate / travel flags for a day (ported from web flagsFor). */
export function flagsFor(k: string, config: Config, day?: Day): Required<DayFlags> {
  const wd = parseKey(k).getDay();
  const f = {
    shampoo: config.shampooDays.includes(wd),
    exfoliate: config.exfoliateDays.includes(wd),
    travel: false,
  };
  if (day?.flags) Object.assign(f, day.flags);
  if (!config.exfoliateMode) f.exfoliate = f.shampoo;
  f.travel = !!day?.flags?.travel;
  return f;
}

export function ruleOk(on: StepRule, f: DayFlags) {
  switch (on) {
    case 'shampoo':
      return !!f.shampoo;
    case 'noshampoo':
      return !f.shampoo;
    case 'exfoliate':
      return !!f.exfoliate;
    case 'noexfoliate':
      return !f.exfoliate;
    case 'optional':
      return false;
    default:
      return true;
  }
}

/** Steps that count today with the current routine (web liveExpected). */
export function liveExpected(k: string, config: Config, steps: Step[], day?: Day) {
  const f = flagsFor(k, config, day);
  const wd = parseKey(k).getDay();
  return steps.filter((s) => {
    if (s.paused || !ruleOk(s.on, f) || (f.travel && !s.essential)) return false;
    if (!isExtra(s.slot)) return true;
    // An extra routine's steps count only on its days, while it isn't paused (or deleted).
    const r = config.routines?.find((x) => x.id === s.slot);
    return !!r && routineOnDay(r, k, wd);
  });
}

/**
 * Whether an extra routine happens on a day: not paused, one of its weekdays, and, for one that
 * repeats every 2 or 4 weeks, in one of its weeks (counted Monday to Sunday from `since`).
 */
export function routineOnDay(r: ExtraRoutine, k: string, wd = parseKey(k).getDay()) {
  if (r.paused) return false;
  const every = r.every ?? 1;
  const days = r.days.length ? r.days : every > 1 && r.since ? [parseKey(r.since).getDay()] : [];
  if (days.length && !days.includes(wd)) return false;
  if (every <= 1 || !r.since) return true;
  const monday = (x: string) => addDays(x, -((parseKey(x).getDay() + 6) % 7));
  const weeks = Math.round(diffDays(monday(r.since), monday(k)) / 7);
  return ((weeks % every) + every) % every === 0;
}

/** The extra routines that happen on a day (makeup on weekdays, nails on Sunday…). */
export function routinesOn(k: string, config: Config) {
  return (config.routines ?? []).filter((r) => routineOnDay(r, k));
}

/**
 * Exfoliation days for a new routine: at most two of the wash days, as far apart as possible.
 * Washing hair and exfoliating skin are separate choices, and less often is the gentler start.
 */
export function gentleExfoliateDays(washDays: number[]): number[] {
  const w = [...new Set(washDays)].sort((a, b) => a - b);
  if (w.length <= 2) return w;
  const first = w[0];
  // The wash day closest to half a week after the first one.
  const gap = (d: number) => Math.abs(((d - first + 7) % 7) - 3.5);
  const second = w.slice(1).reduce((best, d) => (gap(d) < gap(best) ? d : best), w[1]);
  return [first, second].sort((a, b) => a - b);
}
