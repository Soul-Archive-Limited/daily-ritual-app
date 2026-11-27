// "What's in it": the ingredients that matter in plain words, a few things worth knowing, and how the
// product fits the routine it's going into. General care guidance from the printed list, not a rating
// of safety and not medical advice.
import type { Step } from '@/db/types';
import { tr } from '@/i18n';

import { activesOf, type Active } from './clash';
import { stepKind } from './stepKind';

type Known = { id: string; name: string; does: string; re: RegExp; active?: Active };

/** Ingredients people look for, in INCI spelling, with what they do. */
const KNOWN: Known[] = [
  { id: 'retinoid', name: 'Retinoid', does: 'Smooths texture and fine lines; use at night and go slowly.', re: /retinol|retinal\b|retinaldehyde|retinyl|hydroxypinacolone retinoate|tretinoin|adapalene/i, active: 'retinoid' },
  { id: 'aha', name: 'AHA (glycolic, lactic, mandelic)', does: 'Exfoliates the surface for smoother, brighter skin.', re: /glycolic acid|lactic acid|mandelic acid|ammonium lactate/i, active: 'aha' },
  { id: 'bha', name: 'BHA (salicylic acid)', does: 'Clears inside pores; good for blackheads and oily skin.', re: /salicylic acid|betaine salicylate|willow bark/i, active: 'bha' },
  { id: 'vitc', name: 'Vitamin C', does: 'Brightens and protects against daily sun damage, best in the morning.', re: /ascorbic acid|ascorbyl|ethyl ascorbic|ascorbyl glucoside/i, active: 'vitc' },
  { id: 'benzoyl', name: 'Benzoyl peroxide', does: 'Fights spots; can bleach fabric.', re: /benzoyl peroxide/i, active: 'benzoyl' },
  { id: 'niacinamide', name: 'Niacinamide', does: 'Calms redness, evens tone and helps the skin barrier.', re: /niacinamide/i },
  { id: 'azelaic', name: 'Azelaic acid', does: 'Calms redness and fades marks; gentle for most skin.', re: /azelaic acid|azeloyl/i },
  { id: 'hyaluronic', name: 'Hyaluronic acid', does: 'Holds water in the skin for a plumper feel.', re: /hyaluron|sodium hyaluronate/i },
  { id: 'ceramides', name: 'Ceramides', does: 'Rebuild the skin barrier; good for dry or irritated skin.', re: /ceramide/i },
  { id: 'peptides', name: 'Peptides', does: 'Support firmness over time.', re: /peptide|palmitoyl/i },
  { id: 'panthenol', name: 'Panthenol', does: 'Soothes and softens.', re: /panthenol/i },
  { id: 'urea', name: 'Urea', does: 'Softens rough, dry skin.', re: /\burea\b/i },
  { id: 'zinc', name: 'Zinc oxide (mineral filter)', does: 'Sun protection that sits on the skin.', re: /zinc oxide/i },
  { id: 'filters', name: 'UV filters', does: 'Protect against sun damage.', re: /avobenzone|octocrylene|homosalate|octisalate|titanium dioxide|bemotrizinol|bisoctrizole|tinosorb|uvinul|ethylhexyl triazone|diethylamino hydroxybenzoyl/i },
  { id: 'centella', name: 'Centella', does: 'Soothes stressed skin.', re: /centella|madecassoside|asiaticoside/i },
];

type Flag = { id: string; text: string; re: RegExp };

const FLAGS: Flag[] = [
  { id: 'fragrance', text: 'Has fragrance, which can bother sensitive skin.', re: /\bparfum\b|\bfragrance\b|\baroma\b/i },
  { id: 'alcohol', text: 'Has drying alcohol high in the list.', re: /alcohol denat|\bsd alcohol|ethanol/i },
  { id: 'oils', text: 'Has essential oils (often in the scent), which can irritate some skin.', re: /limonene|linalool|citral|geraniol|eugenol|lavandula|citrus .*peel oil/i },
  { id: 'sulfate', text: 'Has a strong cleansing agent (SLS), which can dry the skin.', re: /sodium lauryl sulfate/i },
];

export type IngredientRead = {
  found: { id: string; name: string; does: string }[];
  flags: string[];
  /** How the product fits the routine it's in or going into */
  fit: string[];
  count: number;
};

/** Split the printed list into ingredients (commas, with brackets kept together). */
export function splitIngredients(text: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = '';
  for (const ch of text.replace(/\s+/g, ' ')) {
    if (ch === '(' || ch === '[') depth++;
    if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
    if ((ch === ',' || ch === ';') && !depth) {
      if (cur.trim()) out.push(cur.trim());
      cur = '';
    } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim().replace(/\.$/, ''));
  return out;
}

/**
 * Read a product's ingredients against the routine. `self` is the step(s) the product is used in, so
 * clashes with itself are left out; `forName` helps when there's no list (actives in the name).
 */
export function readIngredients(text: string, routine: Step[], self: Step[] = [], forName = ''): IngredientRead {
  const list = splitIngredients(text);
  const found = KNOWN.filter((k) => k.re.test(text)).map(({ id, name, does }) => ({ id, name: tr(name), does: tr(does) }));
  const flags: string[] = [];
  for (const f of FLAGS) {
    if (!f.re.test(text)) continue;
    // Drying alcohol only matters when it's among the first few ingredients.
    if (f.id === 'alcohol' && !list.slice(0, 5).some((x) => f.re.test(x))) continue;
    flags.push(tr(f.text));
  }

  const mine = new Set<Active>([...KNOWN.filter((k) => k.active && k.re.test(text)).map((k) => k.active!), ...activesOf(forName)]);
  const selfIds = new Set(self.map((x) => x.id));
  const others = routine.filter((x) => !selfIds.has(x.id) && !x.paused);
  const fit: string[] = [];
  const has = (a: Active) => others.filter((x) => activesOf(`${x.name} ${x.product}`).includes(a));
  if (mine.has('retinoid') && (has('aha').length || has('bha').length))
    fit.push(tr('Your routine already has an exfoliating acid: use this on different nights.'));
  if ((mine.has('aha') || mine.has('bha')) && has('retinoid').length)
    fit.push(tr('Your routine has a retinoid: keep this on other nights.'));
  if ((mine.has('aha') || mine.has('bha')) && (has('aha').length || has('bha').length))
    fit.push(tr('That would make two exfoliating products. One is usually enough.'));
  if (mine.has('vitc') && has('benzoyl').length) fit.push(tr('Benzoyl peroxide in your routine can weaken vitamin C.'));
  if ((mine.has('retinoid') || mine.has('aha') || mine.has('bha') || mine.has('vitc')) && !routine.some((x) => x.slot === 'am' && stepKind(x) === 'sun'))
    fit.push(tr('This makes skin more sensitive to the sun, and your morning has no sunscreen yet.'));
  if (found.some((f) => f.id === 'niacinamide') && others.some((x) => /niacinamide/i.test(`${x.name} ${x.product}`)))
    fit.push(tr('You already use niacinamide; one product with it is plenty.'));
  if (!fit.length && list.length) fit.push(tr('Nothing in it clashes with your routine.'));
  return { found, flags, fit, count: list.length };
}
