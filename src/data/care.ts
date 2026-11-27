// What helps each goal, example products at three budgets, and what changes once a goal is reached.
// General care guidance, not medical advice. Products are well-known examples, not endorsements:
// people should check local prices and ingredients (patch-test anything new).
import type { Budget, Goal, SkinType, Step, StepRule } from '@/db/types';
import type { SlotId } from '@/theme/tokens';

import { coreFor, REGION_LABEL, REGIONAL, type Region } from './regions';
import { tr } from '@/i18n';

export type CareStep = {
  slot: SlotId;
  name: string;
  on: StepRule;
  note: string;
  /** Example products for budget 1, 2, 3 (a missing tier uses the nearest one) */
  examples: string[];
};

/** Steps the app can suggest. Keys match the setup catalogue (`slot:Name`) where one exists. */
export const CARE: Record<string, CareStep> = {
  cleanseAm: {
    slot: 'am',
    name: 'Face wash',
    on: 'every',
    note: tr('Lukewarm water, pat dry'),
    examples: ['CeraVe Hydrating Cleanser', 'La Roche-Posay Toleriane Hydrating Gentle Cleanser', "Kiehl's Ultra Facial Cleanser"],
  },
  cleansePm: {
    slot: 'pm',
    name: 'Face wash',
    on: 'every',
    note: tr('Take off sunscreen and the day'),
    examples: ['CeraVe Hydrating Cleanser', 'La Roche-Posay Toleriane Hydrating Gentle Cleanser', "Kiehl's Ultra Facial Cleanser"],
  },
  moistAm: {
    slot: 'am',
    name: 'Moisturiser',
    on: 'every',
    note: tr('Pea-sized amount'),
    examples: ['CeraVe Moisturising Cream', 'La Roche-Posay Toleriane Double Repair Moisturizer', "Kiehl's Ultra Facial Cream"],
  },
  moistPm: {
    slot: 'pm',
    name: 'Moisturiser',
    on: 'every',
    note: tr('A little more than the morning'),
    examples: ['CeraVe Moisturising Cream', 'La Roche-Posay Toleriane Double Repair Moisturizer', "Kiehl's Ultra Facial Cream"],
  },
  spf: {
    slot: 'am',
    name: 'Face sunscreen',
    on: 'every',
    note: tr('SPF 30+, last step, reapply outdoors every 2 h'),
    examples: [
      'Beauty of Joseon Relief Sun SPF 50+',
      'La Roche-Posay Anthelios UVMune 400 Invisible Fluid SPF 50+',
      'Supergoop! Unseen Sunscreen SPF 40',
    ],
  },
  vitC: {
    slot: 'am',
    name: 'Vitamin C serum',
    on: 'every',
    note: tr('A few drops before moisturiser'),
    examples: ['The Ordinary Ascorbyl Glucoside Solution 12%', "Paula's Choice C15 Super Booster", 'SkinCeuticals C E Ferulic'],
  },
  spots: {
    slot: 'am',
    name: 'Brightening serum',
    on: 'every',
    note: tr('For dark spots; sunscreen every day matters most'),
    examples: ['The Ordinary Niacinamide 10% + Zinc 1%', 'La Roche-Posay Mela B3 Serum', 'SkinCeuticals Discoloration Defense'],
  },
  hydrate: {
    slot: 'am',
    name: 'Hydrating serum',
    on: 'every',
    note: tr('On damp skin, before moisturiser'),
    examples: ['The Ordinary Hyaluronic Acid 2% + B5', 'La Roche-Posay Hyalu B5 Serum', 'SkinCeuticals Hydrating B5 Gel'],
  },
  bha: {
    slot: 'pm',
    name: 'Face exfoliant',
    on: 'exfoliate',
    note: tr('Salicylic acid (BHA), 2–3 nights a week; skip if it stings'),
    examples: ['COSRX BHA Blackhead Power Liquid', "Paula's Choice Skin Perfecting 2% BHA Liquid Exfoliant"],
  },
  aha: {
    slot: 'pm',
    name: 'Face exfoliant',
    on: 'exfoliate',
    note: tr('Glycolic acid (AHA), 2 nights a week; skip if it stings'),
    examples: [
      'The Ordinary Glycolic Acid 7% Exfoliating Toner',
      "Paula's Choice Skin Perfecting 8% AHA Gel Exfoliant",
      'Drunk Elephant T.L.C. Framboos Glycolic Night Serum',
    ],
  },
  retinol: {
    slot: 'pm',
    name: 'Retinol',
    on: 'noexfoliate',
    note: tr('Pea-sized, 2–3 nights a week to start, never on exfoliation nights'),
    examples: ['The Ordinary Retinol 0.2% in Squalane', 'La Roche-Posay Retinol B3 Serum', "Paula's Choice 1% Retinol Treatment"],
  },
  eye: {
    slot: 'am',
    name: 'Eye cream',
    on: 'every',
    note: tr('Ring finger, gentle taps'),
    examples: ['The Ordinary Caffeine Solution 5% + EGCG', 'CeraVe Eye Repair Cream', "Kiehl's Creamy Eye Treatment with Avocado"],
  },
  dandruff: {
    slot: 'pm',
    name: 'Shampoo',
    on: 'shampoo',
    note: tr('Anti-dandruff: lather on the scalp, leave 3–5 min, rinse'),
    examples: ['Head & Shoulders Classic Clean', 'Nizoral Anti-Dandruff Shampoo', 'Vichy Dercos Anti-Dandruff Shampoo'],
  },
  shampoo: {
    slot: 'pm',
    name: 'Shampoo',
    on: 'shampoo',
    note: tr('Massage the scalp, rinse well'),
    examples: ['Dove Daily Moisture Shampoo', 'Klorane Shampoo with Oat Milk'],
  },
  conditioner: {
    slot: 'pm',
    name: 'Conditioner',
    on: 'shampoo',
    note: tr('Mid-lengths to ends'),
    examples: ['Dove Daily Moisture Conditioner', 'Klorane Conditioning Balm with Oat Milk'],
  },
  scalp: {
    slot: 'pm',
    name: 'Scalp serum',
    on: 'every',
    note: tr('A few drops on the scalp, massage in. Ongoing hair fall: see a dermatologist'),
    examples: ['The Ordinary Multi-Peptide Serum for Hair Density', 'Vichy Dercos Aminexil Clinical 5'],
  },
};

export const careKey = (c: CareStep) => `${c.slot}:${c.name}`;

/** The example product for a budget, falling back to the nearest tier that exists. */
export const exampleFor = (c: CareStep, budget: Budget = 1, region: Region = 'global') => {
  const id = Object.keys(CARE).find((k) => CARE[k] === c);
  const list = (id && REGIONAL[region]?.[id]) || c.examples;
  return list[Math.min(budget, list.length) - 1] ?? '';
};

type GoalInfo = {
  label: string;
  /** Steps that help, most useful first */
  steps: string[];
  /** Finds the step working on this goal in an existing routine */
  match: RegExp;
  /** Once it's reached: what to say, and one change to offer (applied only with a tap) */
  reached: { text: string; change?: { pause?: boolean; to?: keyof typeof CARE } };
};

export const GOALS: Record<Goal, GoalInfo> = {
  glow: {
    label: tr('Glow and even tone'),
    steps: ['vitC', 'spf', 'aha'],
    match: /vitamin c|ascorb|\bc15\b|ferulic/i,
    reached: { text: tr('Keep vitamin C and sunscreen: they hold the glow. Exfoliating once a week is enough now.') },
  },
  clear: {
    label: tr('Clearer skin'),
    steps: ['bha', 'cleansePm', 'moistPm'],
    match: /salicylic|\bbha\b|blackhead|benzoyl|adapalene|differin|azelaic/i,
    reached: { text: tr('Keep the BHA on 1–2 nights a week so breakouts stay away, or pause it.'), change: { pause: true } },
  },
  spots: {
    label: tr('Fade dark spots'),
    steps: ['spf', 'spots'],
    match: /niacinamide|arbutin|tranex|brighten|mela b3|discoloration/i,
    reached: { text: tr('Sunscreen every day keeps spots from coming back. The brightening serum can pause.'), change: { pause: true } },
  },
  hydration: {
    label: tr('Hydration'),
    steps: ['hydrate', 'moistAm', 'moistPm'],
    match: /hyalur|hydrating serum|\bb5\b/i,
    reached: { text: tr('Keep moisturising morning and night; the serum is optional now.') },
  },
  texture: {
    label: tr('Smoother texture'),
    steps: ['retinol', 'aha'],
    match: /retin|glycolic|\baha\b/i,
    reached: { text: tr('Keep retinol 2–3 nights a week to hold it. No need to go stronger.') },
  },
  circles: {
    label: tr('Lighter dark circles'),
    steps: ['eye', 'spf'],
    match: /eye (cream|serum|gel)|caffeine/i,
    reached: { text: tr('Keep the eye cream if you like it, or pause it. Sleep and sunscreen matter most.'), change: { pause: true } },
  },
  dandruff: {
    label: tr('No more dandruff'),
    steps: ['dandruff', 'conditioner'],
    match: /dandruff|nizoral|ketoconazole|head (&|and) shoulders|dercos anti/i,
    reached: {
      text: tr('Switch to a gentle shampoo, and use the anti-dandruff one once a week only if flakes come back.'),
      change: { to: 'shampoo' },
    },
  },
  hairfall: {
    label: tr('Less hair fall'),
    steps: ['scalp', 'shampoo', 'conditioner'],
    match: /scalp serum|hair density|aminexil|peptide/i,
    reached: { text: tr('Keep the scalp serum a few more weeks, then pause it if hair fall stays low.'), change: { pause: true } },
  },
  hair: {
    label: tr('Healthy hair and scalp'),
    steps: ['shampoo', 'conditioner'],
    match: /conditioner|hair oil/i,
    reached: { text: tr('Keep wash days steady; that’s most of it.') },
  },
  habit: {
    label: tr('Just be consistent'),
    steps: [],
    match: /$^/,
    reached: { text: tr('A habit that stuck. Add one new step you’ve been meaning to try, if you like.') },
  },
};

/** Goals in the order shown in setup and on Routine. */
export const GOAL_ORDER: Goal[] = ['glow', 'clear', 'spots', 'hydration', 'texture', 'circles', 'dandruff', 'hairfall', 'hair', 'habit'];

/** The step in a routine that works on a goal, if there is one. */
export const goalStep = (goal: Goal, steps: Step[]) => {
  const found = steps.filter((s) => !s.paused && GOALS[goal].match.test(`${s.name} ${s.product} ${s.note}`));
  // A cleanser or moisturiser from a treatment line (e.g. a salicylic face wash) helps, but the treatment
  // step itself is the one working on the goal.
  return found.find((s) => !SUPPORT.test(s.name)) ?? found[0] ?? null;
};
const SUPPORT = /face wash|cleans|moistur|face cream|body lotion/i;

export type Built = {
  keys: string[];
  own: { slot: SlotId; name: string; on: StepRule; note: string }[];
  products: Record<string, string>;
  /** Why these go together, in a line each */
  why: string[];
};

/**
 * Build a routine for someone new: the basics, then what helps their goals, as much as their time allows.
 * minutes: 2 (just the basics), 5 (basics plus the top step per goal), 10 (everything that helps).
 */
export function buildForMe(
  goals: Goal[],
  budget: Budget,
  minutes: 2 | 5 | 10,
  skin?: SkinType | null,
  region: Region = 'global',
): Built {
  const out: Built = { keys: [], own: [], products: {}, why: [] };
  // The basics come as a matching set for the region, budget and skin type.
  const core = coreFor(region, budget, skin);
  const CORE_ID: Record<string, string> = {
    cleanseAm: core.cleanser,
    cleansePm: core.cleanser,
    moistAm: core.moisturiser,
    moistPm: core.moisturiser,
    spf: core.spf,
  };
  const catalogue = new Set([
    'am:Face wash', 'am:Moisturiser', 'am:Face sunscreen', 'am:Vitamin C serum', 'am:Eye cream',
    'pm:Face wash', 'pm:Moisturiser', 'pm:Face exfoliant', 'pm:Shampoo', 'pm:Conditioner',
  ]);
  const add = (id: string) => {
    const c = CARE[id];
    const key = careKey(c);
    const product = CORE_ID[id] ?? exampleFor(c, budget, region);
    if (catalogue.has(key)) {
      if (!out.keys.includes(key)) out.keys.push(key);
      if (!out.products[key]) out.products[key] = product;
    } else if (!out.own.some((o) => o.slot === c.slot && o.name === c.name)) {
      out.own.push({ slot: c.slot, name: c.name, on: c.on, note: c.note });
      out.products[`own:${c.slot}:${c.name}`] = product;
    }
  };

  // The basics everyone gets: cleanse, moisturise, protect, plus teeth and water when there's time.
  if (minutes >= 5) out.keys.push('am:Brush teeth', 'pm:Brush teeth');
  ['cleansePm', 'moistPm', 'spf'].forEach(add);
  if (minutes >= 5) ['cleanseAm', 'moistAm'].forEach(add);
  if (minutes >= 5) out.keys.push('health:Water');

  // Then what helps each goal: the most useful step at 5 minutes, all of them at 10.
  const per = minutes === 2 ? 0 : minutes === 5 ? 1 : 3;
  // Exfoliant and retinol both work at night: only one exfoliant, chosen by the first goal that wants one.
  // Sensitive skin gets one strong active at most, so nothing stacks up while it gets used to it.
  const STRONG = ['bha', 'aha', 'retinol'];
  const used: string[] = [];
  for (const g of goals) {
    let taken = 0;
    for (const id of GOALS[g].steps) {
      if (taken >= per) break;
      const c = CARE[id];
      if (out.keys.includes(careKey(c)) || out.own.some((o) => o.slot === c.slot && o.name === c.name)) continue;
      if (skin === 'sensitive' && STRONG.includes(id) && used.some((u) => STRONG.includes(u))) continue;
      add(id);
      used.push(id);
      taken++;
    }
  }

  // Why it fits together, so the person can trust it (and change it knowingly).
  const light = skin === 'oily' || skin === 'combination';
  const where = region === 'global' ? tr('Basics that are easy to find') : tr('Basics sold in {region}', { region: REGION_LABEL[region] });
  out.why.push(
    light
      ? tr('{where}: a gentle cleanser that won’t strip, a light gel moisturiser and a sunscreen that sits well on top.', { where })
      : tr('{where}: a gentle cleanser that won’t strip, a barrier-repair moisturiser and a sunscreen that sits well on top.', { where }),
  );
  const acid = used.find((u) => u === 'aha' || u === 'bha');
  if (acid && used.includes('retinol'))
    out.why.push(tr('Retinol and the exfoliant never share a night: one on exfoliation nights, the other on the rest.'));
  else if (acid || used.includes('retinol')) out.why.push(tr('One active at night, two or three times a week to start.'));
  if (used.includes('vitC') && (acid || used.includes('retinol')))
    out.why.push(tr('Vitamin C in the morning, actives at night, so they don’t sting together.'));
  if (skin === 'sensitive') out.why.push(tr('Sensitive skin: one strong active at most, and patch-test anything new.'));
  return out;
}
