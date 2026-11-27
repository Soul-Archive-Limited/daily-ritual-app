// Goals that move with you: a check-in every four weeks, and once a goal is reached, one change to offer
// (pause the step that worked on it, or swap to a gentler product). Nothing changes without a tap.
// General care guidance, not medical advice.
import { CARE, exampleFor, GOALS, goalStep } from '@/data/care';
import type { Region } from '@/data/regions';
import type { Budget, Goal, GoalState, Step } from '@/db/types';
import { addDays, diffDays } from '@/logic/dates';
import { insertInOrder } from '@/logic/order';
import { tr } from '@/i18n';

/** How often to ask how a goal is going. */
export const CHECK_EVERY = 28;

export type GoalView = {
  goal: Goal;
  label: string;
  /** Whole weeks since the goal was set */
  weeks: number;
  state: GoalState;
  /** The step working on it, if any */
  step: Step | null;
  /** Time to ask how it's going */
  due: boolean;
  /** The CARE id worth adding when no step works on it yet */
  missing: string | null;
};

/** The person's goals, with their progress, in the order they picked them. */
export function goalViews(goals: Goal[], log: Partial<Record<Goal, GoalState>>, steps: Step[], today: string): GoalView[] {
  return goals.map((goal) => {
    const state = log[goal] ?? { since: today };
    const step = goalStep(goal, steps);
    const last = state.checked ?? state.since;
    const missing =
      step || goal === 'habit'
        ? null
        : (GOALS[goal].steps.find((id) => !steps.some((s) => !s.paused && s.slot === CARE[id].slot && s.name === CARE[id].name)) ??
          null);
    return {
      goal,
      label: GOALS[goal].label,
      weeks: Math.max(0, Math.floor(diffDays(state.since, today) / 7)),
      state,
      step,
      due: !state.reached && diffDays(last, today) >= CHECK_EVERY,
      missing,
    };
  });
}

/** When the next check-in is due, as a day key. */
export const nextCheck = (s: GoalState) => addDays(s.checked ?? s.since, CHECK_EVERY);

/** What to say after an answer. */
export function goalReply(trend: 'better' | 'same' | 'worse', weeks: number) {
  if (trend === 'better') return tr('Good. Keep it steady; Lune asks again in four weeks.');
  if (trend === 'same')
    return weeks < 8
      ? tr('Most skin and hair goals take 8–12 weeks to show. Keep going.')
      : tr('No change after two months. Try the step more regularly, or ask a dermatologist what would suit you.');
  return tr('If it’s getting worse, pause any new actives for a week. If it doesn’t settle, see a dermatologist.');
}

export type GoalChange = { label: string; done: string; apply: (steps: Step[]) => Step[] };

/**
 * Once a goal is reached, the one change worth offering: pause the step that worked on it, or swap to
 * a gentler product (e.g. anti-dandruff → a gentle shampoo). Null when there's nothing to change.
 */
export function reachedChange(goal: Goal, steps: Step[], budget: Budget = 1, region: Region = 'global'): GoalChange | null {
  const change = GOALS[goal].reached.change;
  const step = goalStep(goal, steps);
  if (!change || !step) return null;
  if (change.to) {
    const c = CARE[change.to];
    const product = exampleFor(c, budget, region);
    return {
      label: tr('Switch to a {v}', { v: c.name === 'Shampoo' ? 'gentle shampoo' : c.name.toLowerCase() }),
      done: tr('{name} now uses {product}. Change the product any time.', { name: step.name, product }),
      apply: (list) => list.map((s) => (s.id === step.id ? { ...s, product, note: c.note } : s)),
    };
  }
  if (change.pause)
    return {
      label: tr('Pause {name}', { name: step.name }),
      done: tr('{name} paused. Resume it on Routine any time.', { name: step.name }),
      apply: (list) => list.map((s) => (s.id === step.id ? { ...s, paused: true } : s)),
    };
  return null;
}

/**
 * Add the step that helps a goal in the right place in its routine, with an example product at
 * their budget. Returns the same list if it's already there.
 */
export function addGoalStep(
  steps: Step[],
  careId: string,
  budget: Budget = 1,
  id = 's' + Math.random().toString(36).slice(2, 9),
  region: Region = 'global',
): Step[] {
  const c = CARE[careId];
  if (!c || steps.some((s) => s.slot === c.slot && s.name === c.name && !s.paused)) return steps;
  const paused = steps.find((s) => s.slot === c.slot && s.name === c.name && s.paused);
  if (paused) return steps.map((s) => (s === paused ? { ...s, paused: false } : s));
  const step: Step = { id, slot: c.slot, name: c.name, note: c.note, on: c.on, product: exampleFor(c, budget, region) };
  return insertInOrder(steps, step);
}
