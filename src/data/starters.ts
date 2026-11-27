// Starter routines for first-run setup. Generic step names, no products: people add their own.
import { insertInOrder } from '@/logic/order';
import type { SkinType, Step, StepRule } from '@/db/types';
import { tr } from '@/i18n';

type Seed = Omit<Step, 'id' | 'product'> & { product?: string };

export type StarterId = 'tiny' | 'simple' | 'classic' | 'full';

export const STARTERS: { id: StarterId; name: string; blurb: string; steps: Seed[] }[] = [
  {
    id: 'tiny',
    name: 'Two steps',
    blurb: 'Just what you already do at night. Rename them to match, and add more only if you want to.',
    steps: [
      { slot: 'pm', name: 'Face wash', note: '', on: 'every', essential: true },
      { slot: 'pm', name: 'Moisturiser', note: '', on: 'every', essential: true },
    ],
  },
  {
    id: 'simple',
    name: 'Simple',
    blurb: 'The basics that make the biggest difference: cleanse, moisturise, sunscreen, water.',
    steps: [
      { slot: 'am', name: 'Brush teeth', note: tr('2 minutes'), on: 'every', essential: true },
      { slot: 'am', name: 'Face wash', note: tr('Lukewarm water, pat dry'), on: 'every', essential: true },
      { slot: 'am', name: 'Moisturiser', note: tr('Pea-sized amount'), on: 'every' },
      {
        slot: 'am',
        name: 'Sunscreen',
        note: tr('SPF 30+, two finger lengths for face and neck'),
        on: 'every',
        essential: true,
      },
      { slot: 'pm', name: 'Brush teeth', note: tr('2 minutes'), on: 'every', essential: true },
      { slot: 'pm', name: 'Face wash', note: tr('Take off sunscreen and the day'), on: 'every', essential: true },
      { slot: 'pm', name: 'Moisturiser', note: tr('A little more than the morning'), on: 'every' },
      {
        slot: 'health',
        name: 'Water',
        note: tr('Spread through the day'),
        on: 'every',
        type: 'water',
        goal: 2500,
        essential: true,
      },
    ],
  },
  {
    id: 'classic',
    name: 'Classic',
    blurb: 'A full morning and night, hair washing on wash days and gentle exfoliation after.',
    steps: [
      { slot: 'am', name: 'Brush teeth', note: tr('2 minutes'), on: 'every', essential: true },
      { slot: 'am', name: 'Face wash', note: tr('Lukewarm water, pat dry'), on: 'every', essential: true },
      { slot: 'am', name: 'Vitamin C serum', note: tr('A few drops before moisturiser'), on: 'every' },
      { slot: 'am', name: 'Moisturiser', note: tr('Pea-sized amount'), on: 'every' },
      {
        slot: 'am',
        name: 'Face sunscreen',
        note: tr('SPF 30+, last step, reapply outdoors every 2 h'),
        on: 'every',
        essential: true,
      },
      { slot: 'am', name: 'Deodorant', note: '', on: 'every', essential: true },
      { slot: 'pm', name: 'Brush teeth', note: tr('2 minutes'), on: 'every', essential: true },
      { slot: 'pm', name: 'Shower', note: '', on: 'every', essential: true },
      { slot: 'pm', name: 'Shampoo', note: tr('Massage the scalp, rinse well'), on: 'shampoo' },
      { slot: 'pm', name: 'Conditioner', note: tr('Mid-lengths to ends'), on: 'shampoo' },
      { slot: 'pm', name: 'Face wash', note: tr('Take off sunscreen and the day'), on: 'every', essential: true },
      { slot: 'pm', name: 'Face exfoliant', note: tr('AHA/BHA, skip if skin is irritated'), on: 'exfoliate' },
      { slot: 'pm', name: 'Moisturiser', note: tr('A little more than the morning'), on: 'every' },
      { slot: 'pm', name: 'Lip balm', note: '', on: 'every' },
      {
        slot: 'health',
        name: 'Water',
        note: tr('Spread through the day'),
        on: 'every',
        type: 'water',
        goal: 2500,
        essential: true,
      },
      { slot: 'health', name: 'Multivitamin', note: tr('With food'), on: 'every' },
    ],
  },
  {
    id: 'full',
    name: 'Full',
    blurb: 'Everything: face, body and hair care, plus sun protection for the body.',
    steps: [
      { slot: 'am', name: 'Brush teeth', note: tr('2 minutes'), on: 'every', essential: true },
      { slot: 'am', name: 'Face wash', note: tr('Lukewarm water, pat dry'), on: 'every', essential: true },
      { slot: 'am', name: 'Vitamin C serum', note: tr('A few drops before moisturiser'), on: 'every' },
      { slot: 'am', name: 'Eye cream', note: tr('Ring finger, gentle taps'), on: 'every' },
      { slot: 'am', name: 'Moisturiser', note: tr('Pea-sized amount'), on: 'every' },
      {
        slot: 'am',
        name: 'Face sunscreen',
        note: tr('SPF 30+, last step, reapply outdoors every 2 h'),
        on: 'every',
        essential: true,
      },
      { slot: 'am', name: 'Body sunscreen', note: tr('Arms, neck and anything the sun sees'), on: 'every' },
      { slot: 'am', name: 'Deodorant', note: '', on: 'every', essential: true },
      { slot: 'am', name: 'Hair styling', note: '', on: 'every' },
      { slot: 'pm', name: 'Brush teeth', note: tr('2 minutes'), on: 'every', essential: true },
      { slot: 'pm', name: 'Floss', note: '', on: 'every' },
      { slot: 'pm', name: 'Shower', note: '', on: 'every', essential: true },
      { slot: 'pm', name: 'Shampoo', note: tr('Massage the scalp, rinse well'), on: 'shampoo' },
      { slot: 'pm', name: 'Conditioner', note: tr('Mid-lengths to ends'), on: 'shampoo' },
      { slot: 'pm', name: 'Body exfoliant', note: tr('Elbows, knees and rough spots'), on: 'exfoliate' },
      { slot: 'pm', name: 'Face wash', note: tr('Take off sunscreen and the day'), on: 'every', essential: true },
      { slot: 'pm', name: 'Face exfoliant', note: tr('AHA/BHA, skip if skin is irritated'), on: 'exfoliate' },
      { slot: 'pm', name: 'Moisturiser', note: tr('A little more than the morning'), on: 'every' },
      { slot: 'pm', name: 'Body lotion', note: tr('Right after the shower'), on: 'every' },
      { slot: 'pm', name: 'Hair oil', note: tr('A few drops on the ends'), on: 'shampoo' },
      { slot: 'pm', name: 'Lip balm', note: '', on: 'every' },
      {
        slot: 'health',
        name: 'Water',
        note: tr('Spread through the day'),
        on: 'every',
        type: 'water',
        goal: 3000,
        essential: true,
      },
      { slot: 'health', name: 'Multivitamin', note: tr('With food'), on: 'every' },
      { slot: 'health', name: 'Vitamin D', note: tr('With your biggest meal'), on: 'every' },
    ],
  },
];

/** How-to notes tuned to the skin type picked in setup. */
const SKIN_NOTES: Record<SkinType, Partial<Record<string, string>>> = {
  dry: {
    Moisturiser: 'A richer cream, on slightly damp skin',
    'Face exfoliant': 'Once or twice a week at most; skip if tight',
  },
  oily: { Moisturiser: 'A light gel moisturiser, still every day' },
  sensitive: {
    Moisturiser: 'Fragrance-free; patch-test anything new',
    'Face exfoliant': 'Gentle (PHA or lactic); skip if it stings',
    'Vitamin C serum': 'Start every other day',
  },
  combination: {},
};

/** Fresh step list with new ids, notes tuned to the skin type. */
export const starterSteps = (id: StarterId, skin?: SkinType): Step[] =>
  STARTERS.find((x) => x.id === id)!.steps.map((x) => ({
    ...x,
    note: (skin && SKIN_NOTES[skin][x.name]) || x.note,
    product: x.product ?? '',
    id: 's' + Math.random().toString(36).slice(2, 9),
  }));

/** Rough minutes for a list of steps, for the plan reveal. */
export const minutesFor = (n: number) => Math.max(2, Math.round(n * 0.9));

/** A step in the setup catalogue, keyed `slot:name`. */
export type CatalogStep = Seed & { key: string };

const key = (s: Seed) => `${s.slot}:${s.name}`;
const EXTRAS: Seed[] = [
  { slot: 'am', name: 'Shave', note: '', on: 'every' },
  { slot: 'pm', name: 'Remove makeup', note: tr('Before the face wash'), on: 'every' },
];

/**
 * Everything setup offers to tick, in routine order: the Full starter plus a few common extras.
 * Water uses the gentler 2.5 L goal; it can be changed on the step.
 */
export const CATALOG: CatalogStep[] = (() => {
  const full = STARTERS.find((x) => x.id === 'full')!.steps;
  const list = [...full];
  // Shave after the morning face wash, makeup removal first thing at night.
  list.splice(list.findIndex((x) => x.slot === 'am' && x.name === 'Face wash') + 1, 0, EXTRAS[0]);
  list.splice(list.findIndex((x) => x.slot === 'pm' && x.name === 'Face wash'), 0, EXTRAS[1]);
  return list.map((x) => ({ ...(x.type === 'water' ? { ...x, goal: 2500 } : x), key: key(x) }));
})();

/** Quick starts on the setup screen: each just ticks a set of catalogue steps. */
export const PRESETS: { id: StarterId; name: string; keys: string[] }[] = STARTERS.map((st) => ({
  id: st.id,
  name: st.name,
  // "Sunscreen" in Simple is the catalogue's "Face sunscreen".
  keys: st.steps.map((x) => (x.name === 'Sunscreen' ? 'am:Face sunscreen' : key(x))),
}));

/** The routine from what was ticked in setup (catalogue order), plus their own steps, notes tuned to skin. */
export function buildSteps(
  keys: string[],
  own: { slot: Step['slot']; name: string; on?: StepRule; note?: string }[],
  skin?: SkinType,
  products: Record<string, string> = {},
): Step[] {
  const on = new Set(keys);
  const id = () => 's' + Math.random().toString(36).slice(2, 9);
  const picked = CATALOG.filter((x) => on.has(x.key)).map(({ key, ...x }) => ({
    ...x,
    note: (skin && SKIN_NOTES[skin][x.name]) || x.note,
    product: products[key]?.trim() || x.product || '',
    id: id(),
  }));
  const mine: Step[] = own.map((x) => ({
    slot: x.slot,
    name: x.name,
    note: x.note ?? '',
    product: products[`own:${x.slot}:${x.name}`]?.trim() ?? '',
    on: x.on ?? 'every',
    id: id(),
  }));
  // Their own steps go at the end of their routine (serums and eye cream before moisturiser and SPF).
  const order: Record<string, number> = { am: 0, pm: 1, health: 2 };
  return mine.reduce(insertInOrder, [...picked].sort((a, b) => (order[a.slot] ?? 3) - (order[b.slot] ?? 3)));
}
