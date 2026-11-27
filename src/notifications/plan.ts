// What to remind about, worked out from the routine and log. Pure so it can be tested.
import type { Config, Day, Step } from '@/db/types';
import { addDays, diffDays, keyOf, parseKey } from '@/logic/dates';
import { programOf, PROGRAM_DAYS, type ProgramId } from '@/logic/programs';
import { dayInfo } from '@/logic/scoring';
import { products, shelfState, type ShelfRecord } from '@/logic/shelf';
import { sunAdvice, type SunDay } from '@/sun/sun';
import { kindInfo } from '@/data/routineKinds';
import { tn, tr } from '@/i18n';

export type Reminder = {
  /** Stable id so re-planning replaces instead of duplicating */
  id: string;
  kind: 'routine' | 'missed' | 'streak' | 'checkin' | 'spf' | 'restock';
  /** Day key and local time it fires at, in whatever time zone the phone is in */
  date: string;
  hour: number;
  minute: number;
  title: string;
  body: string;
  data: {
    kind: 'routine' | 'missed' | 'streak' | 'checkin' | 'spf' | 'restock';
    /** Morning, night, or an extra routine's id */
    slot?: string;
    date: string;
    id?: string;
  };
  /** Exact moment (epoch ms) for one-off nudges like SPF; otherwise date + hour:minute. */
  at?: number;
};

/** How many days ahead to keep reminders queued. iOS allows 64 pending; this uses at most ~30. */
export const DAYS_AHEAD = 14;

/** Check-in due reminder, at the morning reminder time on the day it's due. */
export const CHECKIN_REMINDERS_LIVE = true;

const NAMES = { am: 'Morning', pm: 'Night' } as const;
/** Which reminder carries a running program's aim. */
const PROGRAM_SLOTS: Record<ProgramId, ('am' | 'pm')[]> = { spf: ['am'], calm: ['pm'], barrier: ['am', 'pm'] };

/** A half-done routine gets one gentle nudge this long after its last tick… */
export const MISSED_AFTER_MIN = 40;
/** …but only while it's still that routine's time: morning until 13:00, night until 02:00. */
const WINDOW_END = { am: 13, pm: 26 } as const;
/** Evening nudge when a streak is at risk, unless the night reminder is close by. */
const STREAK_HOUR = 21;

/** "Deodorant", "Deodorant and Fragrance", "Deodorant, Fragrance and 2 more". */
function listSteps(names: string[]) {
  if (names.length <= 1) return names[0] ?? '';
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  if (names.length === 3) return tr('{v}, {v2} and {v3}', { v: names[0], v2: names[1], v3: names[2] });
  return tr('{v}, {v2} and {v3} more', { v: names[0], v2: names[1], v3: names.length - 2 });
}

export const parseTime = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return { hour: Number.isFinite(h) ? h : 9, minute: Number.isFinite(m) ? m : 0 };
};

const plural = (n: number) => tn(n, '{n} step', '{n} steps');

export function buildPlan(
  config: Config,
  steps: Step[],
  days: Record<string, Day>,
  opts: {
    now?: Date;
    lastCheckin?: string | null;
    sun?: SunDay | null;
    /** Products that just ran low, with when to mention it (planned once per bottle). */
    restock?: RestockItem[];
    /** Current streak, for the evening "keep your streak" nudge. */
    streak?: number;
  } = {},
): Reminder[] {
  const now = opts.now ?? new Date();
  // "Today" is the day of `now`, so a plan made just before midnight (or in a test) uses the right day.
  const today = keyOf(now);
  const out: Reminder[] = [];

  for (let i = 0; i < DAYS_AHEAD; i++) {
    const k = addDays(today, i);
    const info = dayInfo(k, config, steps, days[k], today);

    for (const slot of ['am', 'pm'] as const) {
      const { hour, minute } = parseTime(config.reminders[slot]);
      const at = parseKey(k);
      at.setHours(hour, minute, 0, 0);

      const z = info.slot[slot];
      if (!z.n) continue;
      if (z.d >= z.n) continue; // already finished: no nudge

      const left = z.n - z.d;
      const next = info.exp.find((s) => s.slot === slot && s.type !== 'water' && !info.done[s.id]);

      // Started but not finished: a gentle nudge about the steps left, a little after the last
      // tick, while it's still that routine's time of day. Replaces the main reminder if that
      // would come within the hour after it anyway.
      if (i === 0 && z.d > 0) {
        const ticks = info.exp.filter((s) => s.slot === slot && info.done[s.id]).map((s) => info.done[s.id]);
        const nudge = Math.max(...ticks) + MISSED_AFTER_MIN * 60e3;
        const end = parseKey(k);
        end.setHours(WINDOW_END[slot], 0, 0, 0);
        if (nudge > now.getTime() && nudge < end.getTime()) {
          const missed = info.exp
            .filter((s) => s.slot === slot && s.type !== 'water' && !info.done[s.id])
            .map((s) => s.name);
          const when = new Date(nudge);
          out.push({
            id: `missed-${slot}-${k}`,
            kind: 'missed',
            date: k,
            hour: when.getHours(),
            minute: when.getMinutes(),
            at: nudge,
            title: missed.length === 1 ? tr('Forgot {v}?', { v: missed[0] }) : tr('{plural} left in your {v} routine', { plural: plural(left), v: tr(NAMES[slot]).toLowerCase() }),
            body:
              missed.length === 1
                ? tr('Everything else in your {v} routine is done. Tap to tick it off.', { v: tr(NAMES[slot]).toLowerCase() })
                : tr('Still to do: {listSteps}.', { listSteps: listSteps(missed) }),
            data: { kind: 'missed', slot, date: k },
          });
          if (at.getTime() - nudge < 60 * 60e3) continue;
        }
      }
      if (at <= now) continue;
      let body =
        i === 0 && z.d > 0
          ? next
            ? tr('{plural} left. Next: {next}.', { plural: plural(left), next: tr(next.name) })
            : tr('{plural} left.', { plural: plural(left) })
          : next
            ? tr('{plural} on your list. Start with {next}.', { plural: plural(z.n), next: tr(next.name) })
            : tr('{plural} on your list.', { plural: plural(z.n) });
      // A 28-day program running: the day and its aim, in the routine it's about.
      const pr = config.program;
      const prog = pr && !pr.ended ? programOf(pr.id) : null;
      const pd = pr ? diffDays(pr.start, k) : -1;
      if (prog && pd >= 0 && pd < PROGRAM_DAYS && PROGRAM_SLOTS[prog.id].includes(slot))
        body += ` ${tr('Day {n} of {name}: {aim}.', { n: pd + 1, name: tr(prog.name), aim: prog.aim(Math.floor(pd / 7)).toLowerCase() })}`;

      out.push({
        id: `routine-${slot}-${k}`,
        kind: 'routine',
        date: k,
        hour,
        minute,
        title: slot === 'am' ? tr('Morning routine') : tr('Night routine'),
        body: info.flags.travel ? tr('Essentials day: {body}', { body }) : body,
        data: { kind: 'routine', slot, date: k },
      });
    }
  }

  // Extra routines with a reminder time (makeup on weekdays at 8:00, nails on Sunday…): on their days,
  // over the next week only so iOS's limit of 64 pending reminders is never reached.
  for (let i = 0; i < 7; i++) {
    const k = addDays(today, i);
    const info = dayInfo(k, config, steps, days[k], today);
    for (const r of config.routines ?? []) {
      if (!r.remind || r.paused) continue;
      const z = info.extra[r.id];
      if (!z?.n || z.d >= z.n) continue; // not that day, or already done
      const { hour, minute } = parseTime(r.remind);
      const at = parseKey(k);
      at.setHours(hour, minute, 0, 0);
      if (at <= now) continue;
      const left = z.n - z.d;
      const next = info.exp.find((s) => s.slot === r.id && !info.done[s.id]);
      const name = r.name === kindInfo(r.kind).name ? tr(r.name) : r.name;
      out.push({
        id: `routine-${r.id}-${k}`,
        kind: 'routine',
        date: k,
        hour,
        minute,
        title: name,
        body: next
          ? tr('{plural} on your list. Start with {next}.', { plural: plural(left), next: tr(next.name) })
          : plural(left),
        data: { kind: 'routine', slot: r.id, date: k },
      });
    }
  }

  // Streak at risk: in the evening, if today doesn't count yet and the night reminder isn't close.
  if (opts.streak && opts.streak > 0) {
    const info = dayInfo(today, config, steps, days[today], today);
    const at = parseKey(today);
    at.setHours(STREAK_HOUR, 0, 0, 0);
    const pm = parseTime(config.reminders.pm);
    const pmAt = parseKey(today);
    pmAt.setHours(pm.hour, pm.minute, 0, 0);
    const nearNight = Math.abs(pmAt.getTime() - at.getTime()) < 90 * 60e3;
    if (info.total && info.p < 0.8 && at > now && !nearNight) {
      const need = Math.max(1, Math.ceil(info.total * 0.8 - info.n));
      out.push({
        id: `streak-${today}`,
        kind: 'streak',
        date: today,
        hour: STREAK_HOUR,
        minute: 0,
        title: tr('Keep your {streak}-day streak', { streak: opts.streak }),
        body: tr('{plural} more and today counts. Lune is rooting for you.', { plural: plural(need) }),
        data: { kind: 'streak', slot: 'pm', date: today },
      });
    }
  }

  // One SPF reapply nudge during today's strong sun, only after sunscreen was ticked.
  const sun = opts.sun;
  if (config.spfNudge && sun && sun.date === today) {
    const ss = steps.find((s) => s.slot === 'am' && /sunscreen|spf/i.test(`${s.name} ${s.product}`));
    const spfAt = ss ? days[today]?.done?.[ss.id] : undefined;
    if (spfAt) {
      const { reapplyAt } = sunAdvice(sun, spfAt, days[today]?.spf ?? [], now.getTime());
      if (reapplyAt && reapplyAt > now.getTime())
        out.push({
          id: `spf-${today}-${reapplyAt}`,
          kind: 'spf',
          date: today,
          hour: new Date(reapplyAt).getHours(),
          minute: new Date(reapplyAt).getMinutes(),
          at: reapplyAt,
          title: tr('Time to reapply SPF'),
          body: tr('UV is {Math} today. If you’re outside, reapply face and body, then tap “Reapplied SPF”.', { Math: Math.round(sun.peak) }),
          data: { kind: 'spf', date: today },
        });
    }
  }

  for (const r of opts.restock ?? []) {
    if (r.at <= now.getTime()) continue;
    const d = new Date(r.at);
    out.push({
      id: `restock-${r.id}`,
      kind: 'restock',
      date: today,
      hour: d.getHours(),
      minute: d.getMinutes(),
      at: r.at,
      title: r.empty ? tr('{name} is probably finished', { name: r.name }) : tr('Restock soon: {name}', { name: r.name }),
      body: r.empty
        ? tr('Tap to check how full it really is, or mark a new one opened.')
        : tr('About {left} days left at your pace. Add it to your list.', { left: r.left }),
      data: { kind: 'restock', date: today, id: r.id },
    });
  }

  if (CHECKIN_REMINDERS_LIVE) {
    const every = config.checkinEvery || 3;
    let due = opts.lastCheckin ? addDays(opts.lastCheckin, every) : today;
    if (due < today) due = today; // overdue: remind today
    const { hour, minute } = parseTime(config.reminders.am);
    const at = parseKey(due);
    at.setHours(hour, minute, 0, 0);
    if (at <= now) due = addDays(due, 1);
    if (diffDays(today, due) < DAYS_AHEAD) {
      out.push({
        id: `checkin-${due}`,
        kind: 'checkin',
        date: due,
        hour,
        minute,
        title: tr('Skin check-in due'),
        body: tr('Three quick photos and five sliders. Same light as last time if you can.'),
        data: { kind: 'checkin', date: due },
      });
    }
  }

  // Kinds turned off in Profile, then the discreet version for a shared or visible Lock Screen.
  const off = config.notify?.off ?? {};
  const kept = out.filter((r) => r.kind === 'spf' || !off[r.kind]);
  return config.notify?.discreet ? kept.map(discreet) : kept;
}

/** The same reminder without step or product names, for the Lock Screen. */
function discreet(r: Reminder): Reminder {
  const generic: Record<Reminder['kind'], [string, string]> = {
    routine: [r.title, 'Your routine is ready when you are.'],
    missed: ['A step is still open', 'Tap to see what’s left.'],
    streak: ['Daily Ritual', 'A few steps more and today counts.'],
    checkin: ['Daily Ritual', 'A check-in is due.'],
    spf: ['Daily Ritual', 'Time to reapply if you’re outside.'],
    restock: ['Daily Ritual', 'Something on your shelf is running low.'],
  };
  const [title, body] = generic[r.kind];
  return { ...r, title, body };
}

export type RestockItem = { id: string; name: string; at: number; left: number | null; empty: boolean };

/**
 * Products that are low get one reminder per bottle, at the next morning reminder time.
 * Returns what to schedule plus the marks to save on each product (so it's only planned once).
 */
export function restockPlan(
  config: Config,
  steps: Step[],
  days: Record<string, Day>,
  shelf: Record<string, ShelfRecord>,
  now = Date.now(),
) {
  const items: RestockItem[] = [];
  const marks: { id: string; patch: Partial<ShelfRecord> }[] = [];
  for (const p of products(steps, shelf)) {
    const x = shelfState(p, shelf[p.id], config, days);
    if (!x.opened || (x.status !== 'low' && x.status !== 'empty')) continue;
    let at = x.r.warnedFor === x.opened ? (x.r.warnAt ?? 0) : 0;
    if (x.r.warnedFor !== x.opened) {
      const { hour, minute } = parseTime(config.reminders.am);
      const next = new Date(now);
      next.setHours(hour, minute, 0, 0);
      if (next.getTime() <= now + 60e3) next.setDate(next.getDate() + 1);
      at = next.getTime();
      marks.push({ id: p.id, patch: { warnedFor: x.opened, warnAt: at } });
    }
    if (at > now) items.push({ id: p.id, name: p.name, at, left: x.left, empty: x.status === 'empty' });
  }
  return { items, marks };
}
