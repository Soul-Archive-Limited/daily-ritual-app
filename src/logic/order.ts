// Where a new step goes in its routine. Leave-on face treatments (serums, eye cream, exfoliants,
// retinol) go before moisturiser and sunscreen, so nothing ends up on top of SPF. Anything else goes
// at the end of its routine.
import type { Step } from '@/db/types';

const TREATMENT = /serum|eye (cream|gel)|exfoliant|retinol|toner|essence|treatment|vitamin c/i;
const NOT_FACE = /scalp|hair|body|lip/i;
const SEALS = /moistur|sunscreen|\bspf\b|face cream|night cream/i;

export function insertInOrder(steps: Step[], step: Step): Step[] {
  const out = [...steps];
  const slot = out.map((s, i) => ({ s, i })).filter((x) => x.s.slot === step.slot);
  if (TREATMENT.test(step.name) && !NOT_FACE.test(step.name)) {
    const seal = slot.find((x) => SEALS.test(x.s.name) && !TREATMENT.test(x.s.name));
    if (seal) {
      out.splice(seal.i, 0, step);
      return out;
    }
  }
  const last = slot.length ? slot[slot.length - 1].i : -1;
  // A new slot's steps go after the ones before it (am, pm, health).
  // Extra routines come after the three daily ones.
  const order: Record<string, number> = { am: 0, pm: 1, health: 2 };
  const rank = (sl: string) => order[sl] ?? 3;
  const at = last >= 0 ? last + 1 : out.filter((s) => rank(s.slot) <= rank(step.slot)).length;
  out.splice(at, 0, step);
  return out;
}
