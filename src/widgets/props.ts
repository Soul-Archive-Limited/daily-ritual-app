// What the widget shows, worked out from the log. Pure, so it can be tested.
import { tr } from '@/i18n';
import type { Config, Day, Step } from '@/db/types';
import { dayInfo, nextUp, slotPct, streakCalc } from '@/logic/scoring';
import { stepSeconds } from '@/logic/timer';
import { hmAt, uvWord, type SunDay } from '@/sun/sun';

import type { SunProps } from './SunWidget';
import type { TodayProps } from './TodayWidget';
import type { WaterProps } from './WaterWidget';

/** What the widget shows for one day (today as logged, or a fresh day yet to start). */
export function widgetProps(k: string, config: Config, steps: Step[], days: Record<string, Day>, rank: string): TodayProps {
  const x = dayInfo(k, config, steps, days[k], k);
  const up = nextUp(x);
  const water = steps.find((z) => z.type === 'water');
  const count = (id: 'am' | 'pm' | 'health') => `${x.slot[id].d}/${x.slot[id].n}`;
  // What's still to do, in the order of the day from the routine that's up next.
  const order = up ? [up.slot, ...(['am', 'pm', 'health'] as const).filter((z) => z !== up.slot)] : [];
  const left = order.flatMap((sl) => x.exp.filter((z) => z.slot === sl && !x.done[z.id]).map((z) => z.name));
  const slotName = up ? { am: 'Morning', pm: 'Night', health: 'Health' }[up.slot] : 'Health';
  const next = up ? tr(up.step.name) : tr('Every step done');
  const minutes = up
    ? Math.max(
        1,
        Math.round(
          x.exp.filter((z) => z.slot === up.slot && z.type !== 'water' && !x.done[z.id]).reduce((a, z) => a + (stepSeconds(z.note) ?? 60), 0) /
            60,
        ),
      )
    : 0;
  const names = { am: 'Morning', pm: 'Night', health: 'Health' } as const;
  const rows = (['am', 'pm', 'health'] as const)
    .filter((id) => x.slot[id].n > 0)
    .map((id) => ({
      name: tr(names[id]),
      count: count(id),
      done: x.slot[id].d === x.slot[id].n,
      next: up?.slot === id,
    }));
  return {
    p: x.p,
    next,
    nextSlot: slotName,
    am: slotPct(x.slot.am),
    pm: slotPct(x.slot.pm),
    health: slotPct(x.slot.health),
    amText: count('am'),
    pmText: count('pm'),
    healthText: count('health'),
    left: left.slice(0, 8).map((n) => tr(n)),
    leftCount: left.length,
    streak: streakCalc(config, steps, days, k).cur,
    rank,
    waterMl: x.water,
    waterGoal: water?.goal || 3000,
    done: x.total > 0 && x.n === x.total,
    day: k,
    nextId: up && up.step.type !== 'water' ? up.step.id : '',
    queue: '',
    minutes,
    rows,
    words: {
      nextLabel: tr('Next'),
      doneBtn: tr('Done'),
      nextLine2: up ? tr('{slot} · {m} min', { slot: tr(slotName), m: minutes }) : tr(slotName),
      today: tr('Today'),
      slots: [tr('Morning'), tr('Night'), tr('Health')],
      slot: tr(slotName),
      allDone: tr('All done'),
      perfectDay: tr('Perfect day'),
      everyDone: tr('Every step done'),
      everyDonePerfect: tr('Every step done. Perfect day.'),
      stillToDo: tr('Still to do'),
      nextLine: tr('Next: {next}', { next }),
      stepsLeft: tr('Steps left: {n}', { n: left.length }),
      streak: tr('Streak'),
      water: tr('Water'),
    },
  };
}


/** The Sun widget: today's peak UV, a word for it and when the sun is strong. */
export function sunWidgetProps(day: SunDay | null | undefined, place: string | undefined): SunProps {
  if (!day) return { uv: -1, line: '', advice: '', empty: tr('Open Daily Ritual') };
  const word = tr(uvWord(day.peak));
  return {
    uv: day.peak,
    line: place ? tr('{word} UV · {place}', { word, place: tr(place) }) : tr('{word} UV', { word }),
    advice:
      day.peak >= 3 && day.strongStart && day.strongEnd
        ? tr('Strong sun {from}–{to}', { from: hmAt(day.strongStart, day.tz), to: hmAt(day.strongEnd, day.tz) })
        : tr('Low UV today'),
    empty: tr('Open Daily Ritual'),
  };
}

/** The Water widget: today's water against the goal. */
export function waterWidgetProps(k: string, config: Config, steps: Step[], days: Record<string, Day>): WaterProps {
  const x = dayInfo(k, config, steps, days[k], k);
  const goal = steps.find((z) => z.type === 'water')?.goal || 3000;
  const left = Math.max(0, goal - x.water);
  return {
    ml: x.water,
    goal,
    day: k,
    queue: '',
    glass: tr('+250 ml'),
    title: tr('Water').toUpperCase(),
    of: tr('of {goal} L', { goal: (goal / 1000).toFixed(1) }),
    left: left ? tr('{l} L to go', { l: (left / 1000).toFixed(1) }) : tr('Goal reached'),
  };
}
