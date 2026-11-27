// Other products for the same job at three prices (budget, mid, premium), from the routine builder's
// picks for the person's region. Well-known examples to compare, not endorsements or live prices.
import { CARE, exampleFor, type CareStep } from '@/data/care';
import type { Region } from '@/data/regions';
import type { Step } from '@/db/types';

import { activesOf } from './clash';

export type Alternative = { name: string; tier: 1 | 2 | 3 };

/** Treatments are matched by what's in them; basics by the step they're used in. */
const BY_ACTIVE: [RegExp, keyof typeof CARE][] = [
  [/retinol|retinal|retinoid|retinyl|adapalene/i, 'retinol'],
  [/vitamin c|ascorb/i, 'vitC'],
  [/salicylic|\bbha\b/i, 'bha'],
  [/glycolic|lactic|mandelic|\baha\b/i, 'aha'],
  [/niacinamide|kojic|tranexamic|arbutin/i, 'spots'],
  [/hyaluron/i, 'hydrate'],
  [/caffeine|eye/i, 'eye'],
  [/dandruff|ketoconazole|piroctone|zinc pyrithione/i, 'dandruff'],
];

const same = (a: string, b: string) => {
  const n = (x: string) => x.toLowerCase().replace(/[^a-z0-9]/g, '');
  return n(a) === n(b) || n(a).includes(n(b)) || n(b).includes(n(a));
};

/** The care step a product does the job of, or null when there isn't one to compare with. */
export function careFor(name: string, ingredients: string, steps: Step[]): CareStep | null {
  const text = `${name} ${ingredients.slice(0, 600)}`;
  for (const [re, id] of BY_ACTIVE) if (CARE[id] && re.test(text)) return CARE[id];
  if (activesOf(name).length) return null;
  for (const st of steps) {
    const c = Object.values(CARE).find((x) => x.slot === st.slot && x.name.toLowerCase() === st.name.toLowerCase());
    if (c) return c;
  }
  // A bag product without a step: guess the job from its name.
  const byName = Object.values(CARE).find((x) => new RegExp(x.name.split(' ').pop()!, 'i').test(name));
  return byName ?? null;
}

/** Up to three picks at different prices, cheapest first, without the product itself. */
export function alternativesFor(name: string, ingredients: string, steps: Step[], region: Region = 'global'): Alternative[] {
  const c = careFor(name, ingredients, steps);
  if (!c) return [];
  const out: Alternative[] = [];
  for (const tier of [1, 2, 3] as const) {
    const pick = exampleFor(c, tier, region);
    if (!pick || same(pick, name) || out.some((x) => x.name === pick)) continue;
    out.push({ name: pick, tier });
  }
  return out;
}
