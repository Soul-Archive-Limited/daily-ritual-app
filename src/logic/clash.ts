// Ingredient clashes: strong actives that irritate or cancel each other out when they're used on the
// same skin at the same time. Suggestions only, never a block. General care guidance, not medical advice.
import type { Step, StepRule, StepSlot } from '@/db/types';
import { tr } from '@/i18n';

export type Active = 'retinoid' | 'aha' | 'bha' | 'vitc' | 'benzoyl';

const FIND: [Active, RegExp][] = [
  ['retinoid', /\bretin(ol|al|oid|aldehyde|yl)?\b|tretinoin|adapalene|differin|granactive|retinoate/i],
  ['aha', /\baha\b|glycolic|lactic|mandelic|lacsoft|glow tonic|\bpeel(ing)?\b/i],
  ['bha', /\bbha\b|salicylic|blackhead power/i],
  ['vitc', /vitamin c\b|ascorb|\bc15\b|ferulic/i],
  ['benzoyl', /benzoyl/i],
];

/** Other areas (body, scalp, underarms, lips, teeth) don't clash with the face. */
const NOT_FACE = /\bbody\b|underarm|armpit|scalp|hair|shampoo|lip|teeth|tooth|foot|feet|hand/i;

export const activesOf = (text: string): Active[] => FIND.filter(([, re]) => re.test(text)).map(([a]) => a);

/**
 * Whether two schedules can fall on the same day. When exfoliation follows wash days, "exfoliate"
 * means a wash day and "noexfoliate" a no-wash day.
 */
export function sameDays(a: StepRule, b: StepRule, exfoliateFollowsWash = false): boolean {
  const norm = (r: StepRule): StepRule =>
    exfoliateFollowsWash ? (r === 'exfoliate' ? 'shampoo' : r === 'noexfoliate' ? 'noshampoo' : r) : r;
  const x = norm(a);
  const y = norm(b);
  const apart = new Set(['shampoo|noshampoo', 'noshampoo|shampoo', 'exfoliate|noexfoliate', 'noexfoliate|exfoliate']);
  return !apart.has(`${x}|${y}`);
}

const ACID = (a: Active) => a === 'aha' || a === 'bha';

/** The one sentence for a pair of actives, or null when they're fine together. */
function pairText(a: Active, b: Active): string | null {
  const has = (x: Active, y: Active) => (a === x && b === y) || (a === y && b === x);
  if (has('retinoid', 'aha') || has('retinoid', 'bha'))
    return tr('Retinol and exfoliating acids on the same night often irritate. Use them on different nights.');
  if (has('retinoid', 'benzoyl'))
    return tr('Benzoyl peroxide can irritate with retinol and make it work less. Use one in the morning, or alternate nights.');
  if (has('benzoyl', 'vitc')) return tr('Benzoyl peroxide can weaken vitamin C. Keep vitamin C for the morning.');
  if ((a === 'vitc' && ACID(b)) || (b === 'vitc' && ACID(a)))
    return tr('Vitamin C together with acids can sting. Vitamin C in the morning, acids at night works well.');
  if (ACID(a) && ACID(b) && a !== b) return tr('Two exfoliating acids at once is a lot for most skin. Alternate them.');
  if (ACID(a) && a === b) return tr('That makes two exfoliating steps at the same time. One is usually enough.');
  if (a === 'retinoid' && b === 'retinoid') return tr('That makes two retinol steps. One is enough; more irritates.');
  return null;
}

export type Clash = { with: Step; text: string };

/**
 * What a step or product would clash with in the routine: same routine (morning or night), on days
 * that can overlap, on the face. `skipId` leaves out the step being edited.
 */
export function clashesFor(
  candidate: { slot: StepSlot; on: StepRule; name: string; product: string },
  steps: Step[],
  opts: { skipId?: string; exfoliateFollowsWash?: boolean } = {},
): Clash[] {
  const text = `${candidate.name} ${candidate.product}`;
  if (NOT_FACE.test(candidate.name)) return [];
  const mine = activesOf(text);
  if (!mine.length) return [];
  const out: Clash[] = [];
  for (const s of steps) {
    if (s.id === opts.skipId || s.paused || s.slot !== candidate.slot || NOT_FACE.test(s.name)) continue;
    if (!sameDays(candidate.on, s.on, opts.exfoliateFollowsWash)) continue;
    const theirs = activesOf(`${s.name} ${s.product}`);
    let said: string | null = null;
    for (const a of mine) for (const b of theirs) said ??= pairText(a, b);
    if (said && !out.some((c) => c.text === said)) out.push({ with: s, text: said });
  }
  return out;
}

/** Every clash already in the routine, once per pair. */
export function routineClashes(steps: Step[], exfoliateFollowsWash = false): { a: Step; b: Step; text: string }[] {
  const out: { a: Step; b: Step; text: string }[] = [];
  steps.forEach((a, i) => {
    for (const c of clashesFor(a, steps.slice(i + 1), { exfoliateFollowsWash })) out.push({ a, b: c.with, text: c.text });
  });
  return out;
}
