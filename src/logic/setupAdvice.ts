// A short, friendly look at a new routine: what it covers, and up to three things worth adding for the
// person's goal. Suggestions are product types (not brands) and are only added if they tap Add.
// General care guidance, not medical advice.
import { CARE, careKey, GOALS } from '@/data/care';
import type { Goal, SkinType } from '@/db/types';
import { tr } from '@/i18n';

export type AdviceStep = { slot: string; name: string; note?: string; product?: string };
export type Advice = {
  /** What's already good, in one line each */
  good: string[];
  /** Ideas to add; `key` (`slot:name`) and `care` (a CARE id) let it be added with one tap */
  tips: { text: string; key?: string; care?: string }[];
  /** Gentle cautions (nothing to add) */
  careful: string[];
};

const has = (steps: AdviceStep[], slot: string, re: RegExp) =>
  steps.some((s) => s.slot === slot && re.test(`${s.name} ${s.product ?? ''}`));

const SPF = /sunscreen|spf/i;
const CLEANSE = /face wash|cleans/i;
const MOIST = /moistur|cream|lotion/i;
const ACTIVE = /retin|exfoli|aha|bha|glycolic|salicylic|lactic|acid/i;

export function setupAdvice(steps: AdviceStep[], goalOrGoals?: Goal | Goal[] | null, skin?: SkinType | null): Advice {
  const goals: Goal[] = Array.isArray(goalOrGoals) ? goalOrGoals : goalOrGoals ? [goalOrGoals] : [];
  const out: Advice = { good: [], tips: [], careful: [] };
  const spf = has(steps, 'am', SPF);
  const cleanseAm = has(steps, 'am', CLEANSE);
  const cleansePm = has(steps, 'pm', CLEANSE);
  const moist = has(steps, 'am', MOIST) || has(steps, 'pm', MOIST);
  const actives = steps.filter((s) => s.slot === 'pm' && ACTIVE.test(`${s.name} ${s.product ?? ''}`));

  if (spf) out.good.push(tr('Morning sunscreen: the step that does the most to prevent sun damage and dark spots.'));
  if (cleansePm) out.good.push(tr('A night face wash takes off sunscreen and the day.'));
  if (moist) out.good.push(tr('A moisturiser keeps your skin barrier comfortable.'));
  if (spf && cleansePm && moist) out.good.unshift(tr('It covers the basics: cleanse, moisturise, protect.'));

  // The basics first, in order of how much they matter.
  if (!spf)
    out.tips.push({
      text: actives.length
        ? tr('Add a morning sunscreen. With retinol or acids at night it matters even more, as they make skin more sun-sensitive.')
        : tr('Add a morning sunscreen (SPF 30+). It does more for your skin than any other single step.'),
      key: 'am:Face sunscreen',
    });
  if (!cleansePm) out.tips.push({ text: tr('Add a gentle face wash at night to take off sunscreen and the day.'), key: 'pm:Face wash' });
  if (!moist) out.tips.push({ text: tr('Add a moisturiser, at least at night.'), key: 'pm:Moisturiser' });

  // Then, for each goal, the most useful step that's missing.
  const has2 = (key: string) => steps.some((x) => `${x.slot}:${x.name}` === key);
  for (const g of goals) {
    const info = GOALS[g];
    if (steps.some((x) => info.match.test(`${x.name} ${x.product ?? ''}`))) continue;
    const id = info.steps.find((c) => !has2(careKey(CARE[c])));
    if (!id) continue;
    const c = CARE[id];
    const key = careKey(c);
    if (out.tips.some((t) => t.key === key)) continue;
    out.tips.push({ text: tr('For {label}: {name}. {note}.', { label: info.label.toLowerCase(), name: c.name.toLowerCase(), note: c.note }), key, care: id });
  }
  if (goals.includes('habit') && steps.length > 8)
    out.careful.push(tr('For a new habit, fewer steps stick better. You can pause any step and add it back later.'));
  if (!cleanseAm && cleansePm && skin === 'oily') out.tips.push({ text: tr('Oily skin often likes a quick morning wash too.'), key: 'am:Face wash' });

  if (actives.length >= 2)
    out.careful.push(tr('{names} on the same nights can irritate. Alternate nights, and use “Skip actives” when skin stings.', { names: actives.map((a) => tr(a.name)).join(', ') }));
  if (skin === 'sensitive' && actives.length)
    out.careful.push(tr('Sensitive skin: start actives two nights a week and patch-test anything new.'));

  out.tips = out.tips.slice(0, 3);
  return out;
}
