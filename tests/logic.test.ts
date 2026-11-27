/// <reference types="node" />
// Logic checks for scoring, streaks, reminders and dates. Run with: npm test
// The runner repeats this file in two time zones (Warsaw and Los Angeles).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { buildSteps, CATALOG, PRESETS } from '@/data/starters';
import { pluralForm, setTranslations, tn } from '@/i18n';
import { photoTarget } from '@/db/photoPath';
import type { Config, Day, Step } from '@/db/types';
import { addDays, diffDays, keyOf, parseKey } from '@/logic/dates';
import { touched } from '@/logic/progress';
import { gentleExfoliateDays, routineOnDay } from '@/logic/schedule';
import { matchProducts, products, shelfState } from '@/logic/shelf';
import { describeRoutine } from '@/logic/describe';
import { stepSeconds } from '@/logic/timer';
import { photoIndex, stepKind } from '@/logic/stepKind';
import { setupAdvice } from '@/logic/setupAdvice';
import { guessPlacement } from '@/data/guess';
import { rankResults, photoPath } from '@/products/search';
import { cleanResults, displayName, fromList, mergeResults, searchForgiving, withoutSize } from '@/products/search';
import { barcodeForms, feedProducts, parseCsv } from '../scripts/products/feeds.mjs';
import { BRANDS, correctQuery, distance, fuzzyScore } from '@/logic/fuzzy';
import { dayInfo, streakCalc } from '@/logic/scoring';
import { buildPlan } from '@/notifications/plan';
import { buildForMe, GOAL_ORDER } from '@/data/care';
import { addGoalStep, goalViews, reachedChange } from '@/logic/goals';
import { tidySpeech } from '@/voice/words';
import { widgetProps } from '@/widgets/props';
import { clashesFor, routineClashes, sameDays } from '@/logic/clash';
import { regionOf, REGION_ORDER } from '@/data/regions';
import { routineCheck } from '@/logic/routineCheck';
import { buyLink, buyUrl, pickBuy, shoppingText } from '@/logic/shopping';
import { perMonth } from '@/logic/price';
import { seasonAt, seasonTips } from '@/logic/season';
import { glowReport } from '@/logic/report';
import { searchAll } from '@/logic/search';
import { readIngredients, splitIngredients } from '@/logic/ingredients';
import { alternativesFor } from '@/logic/alternatives';
import { setupTalk } from '@/logic/setupTalk';
import { compareReads, readSummary } from '@/skin/read';
import { PROGRAMS, programProgress } from '@/logic/programs';
import { infoCache } from '@/logic/progress';
import { beforeAfter, checkinDue, quickCheckDue, type Checkin } from '@/skin/model';

// A small made-up routine: two morning steps, two night steps, water. Wash days Mon/Wed/Fri.
const steps: Step[] = [
  { id: 'm1', slot: 'am', name: 'Brush teeth', product: '', note: '', on: 'every', essential: true },
  { id: 'm2', slot: 'am', name: 'Sunscreen', product: '', note: '', on: 'every' },
  { id: 'n1', slot: 'pm', name: 'Face wash', product: '', note: '', on: 'every', essential: true },
  { id: 'n2', slot: 'pm', name: 'Face exfoliant', product: 'AHA', note: '', on: 'shampoo' },
  { id: 'h1', slot: 'health', name: 'Water', product: '', note: '', on: 'every', type: 'water', goal: 2000 },
];
const config = (over: Partial<Config> = {}): Config => ({
  name: 'Test',
  startedAt: '2026-03-02',
  shampooDays: [1, 3, 5],
  exfoliateDays: [1, 3, 5],
  exfoliateMode: false,
  checkinEvery: 7,
  reminders: { am: '09:30', pm: '23:00' },
  notify: { on: true },
  ...over,
});
const at = (k: string, h: number, m = 0) => {
  const d = parseKey(k);
  d.setHours(h, m, 0, 0);
  return d.getTime();
};
const allDone = (k: string, ids: string[], water = 2000): Day => ({
  date: k,
  done: Object.fromEntries(ids.map((id) => [id, at(k, 10)])),
  water,
});

describe('dates', () => {
  it('steps over daylight-saving changes by whole days', () => {
    // Europe moves clocks forward on 29 March 2026 and back on 25 October; the US on 8 March and 1 November.
    assert.equal(addDays('2026-03-28', 1), '2026-03-29');
    assert.equal(addDays('2026-03-29', 1), '2026-03-30');
    assert.equal(addDays('2026-10-25', 1), '2026-10-26');
    assert.equal(addDays('2026-11-01', 1), '2026-11-02');
    assert.equal(diffDays('2026-03-01', '2026-04-01'), 31);
    assert.equal(diffDays('2026-10-20', '2026-11-03'), 14);
  });

  it('keeps the calendar day just before midnight', () => {
    const d = new Date(2026, 10, 20, 23, 59, 30);
    assert.equal(keyOf(d), '2026-11-20');
    assert.equal(keyOf(new Date(d.getTime() + 60e3)), '2026-11-21');
  });
});

describe('scoring', () => {
  const c = config();

  it('counts water in part', () => {
    // Tuesday 2026-11-17: not a wash day, so m1, m2, n1 and water are expected.
    const k = '2026-11-17';
    const x = dayInfo(k, c, steps, { date: k, done: { m1: at(k, 8) }, water: 1000 }, k);
    assert.equal(x.total, 4);
    assert.equal(x.p, 1.5 / 4);
  });

  it('takes a skipped step out of the day, so skipping never costs', () => {
    const k = '2026-11-16'; // Monday, a wash day
    const d: Day = { ...allDone(k, ['m1', 'm2', 'n1']), skip: { n2: at(k, 22) } };
    const x = dayInfo(k, c, steps, d, k);
    assert.equal(x.total, 4);
    assert.equal(x.p, 1);
  });

  it('counts only essentials on an essentials day', () => {
    const k = '2026-11-16';
    const d: Day = { date: k, flags: { travel: true }, done: { m1: at(k, 8), n1: at(k, 22) } };
    const x = dayInfo(k, c, steps, d, k);
    assert.deepEqual(
      x.exp.map((s) => s.id),
      ['m1', 'n1'],
    );
    assert.equal(x.p, 1);
  });

  it('a day with nothing logged is not "touched", so Progress never counts it as missed', () => {
    assert.equal(touched(undefined), false);
    assert.equal(touched({ date: '2026-11-16', done: {} }), false);
    assert.equal(touched({ date: '2026-11-16', done: {}, water: 200 }), true);
    assert.equal(touched({ date: '2026-11-16', done: {}, skip: { m1: 1 } }), true);
  });

  it('a shield saves the streak after 7 good days', () => {
    const cfg = config({ startedAt: '2026-11-02' });
    const days: Record<string, Day> = {};
    for (let i = 0; i < 7; i++) {
      const k = addDays('2026-11-02', i);
      days[k] = allDone(k, ['m1', 'm2', 'n1', 'n2']);
    }
    // 2026-11-09 missed; 2026-11-10 good again.
    days['2026-11-10'] = allDone('2026-11-10', ['m1', 'm2', 'n1']);
    const sk = streakCalc(cfg, steps, days, '2026-11-10');
    assert.equal(sk.cur, 8);
    assert.deepEqual(sk.saved, ['2026-11-09']);
  });
});

describe('reminders', () => {
  const k = '2026-11-17'; // Tuesday

  it('skips the morning reminder when the morning routine is already done', () => {
    const days = { [k]: { date: k, done: { m1: at(k, 7), m2: at(k, 7, 5) } } };
    const plan = buildPlan(config(), steps, days, { now: new Date(at(k, 8)) });
    assert.equal(
      plan.some((r) => r.id === `routine-am-${k}`),
      false,
    );
    assert.equal(
      plan.some((r) => r.id === `routine-pm-${k}`),
      true,
    );
  });

  it('nudges about a forgotten step about 40 minutes later, but only in the morning window', () => {
    const days = { [k]: { date: k, done: { m1: at(k, 8) } } };
    const plan = buildPlan(config(), steps, days, { now: new Date(at(k, 8, 5)) });
    const nudge = plan.find((r) => r.kind === 'missed');
    assert.ok(nudge);
    assert.equal(nudge.title, 'Forgot Sunscreen?');
    assert.equal(nudge.at, at(k, 8, 40));

    const late = { [k]: { date: k, done: { m1: at(k, 12, 45) } } };
    const none = buildPlan(config(), steps, late, { now: new Date(at(k, 12, 50)) });
    assert.equal(
      none.some((r) => r.kind === 'missed' && r.data.slot === 'am'),
      false,
    );
  });

  it('leaves out reminder kinds that were turned off', () => {
    const plan = buildPlan(config({ notify: { on: true, off: { routine: true, checkin: true } } }), steps, {}, {
      now: new Date(at(k, 6)),
    });
    assert.equal(
      plan.some((r) => r.kind === 'routine' || r.kind === 'checkin'),
      false,
    );
  });

  it('names no steps on the Lock Screen in discreet mode', () => {
    const days = { [k]: { date: k, done: { m1: at(k, 8) } } };
    const plan = buildPlan(config({ notify: { on: true, discreet: true } }), steps, days, {
      now: new Date(at(k, 8, 5)),
    });
    for (const r of plan) {
      assert.doesNotMatch(`${r.title} ${r.body}`, /Sunscreen|Face wash|Brush|exfoliant/i);
    }
  });

  it('plans whole days ahead across a daylight-saving change', () => {
    const before = '2026-10-24'; // Europe changes the next night
    const plan = buildPlan(config(), steps, {}, { now: new Date(at(before, 6)) });
    const nights = plan.filter((r) => r.kind === 'routine' && r.data.slot === 'pm').map((r) => r.date);
    assert.deepEqual(nights.slice(0, 3), ['2026-10-24', '2026-10-25', '2026-10-26']);
    assert.ok(plan.filter((r) => r.kind === 'routine').every((r) => r.hour === 9 || r.hour === 23));
  });
});

describe('exfoliation days for a new routine', () => {
  it('picks at most two wash days, spread out', () => {
    assert.deepEqual(gentleExfoliateDays([1, 3, 5]), [1, 5]);
    assert.deepEqual(gentleExfoliateDays([2, 6]), [2, 6]);
    assert.deepEqual(gentleExfoliateDays([0, 1, 2, 3, 4, 5, 6]), [0, 3]);
    assert.deepEqual(gentleExfoliateDays([]), []);
  });
});

describe('backup photos', () => {
  it('only restores into the two photo folders', () => {
    assert.deepEqual(photoTarget('checkins/2026-11-17-front-1.jpg'), ['checkins', '2026-11-17-front-1.jpg']);
    assert.deepEqual(photoTarget('products/p-n4.png'), ['products', 'p-n4.png']);
    assert.equal(photoTarget('../SQLite/app.db'), null);
    assert.equal(photoTarget('checkins/../../x.jpg'), null);
    assert.equal(photoTarget('checkins/.hidden'), null);
    assert.equal(photoTarget('other/a.jpg'), null);
  });
});

describe('setup', () => {
  it('every quick start only ticks steps that exist', () => {
    const keys = new Set(CATALOG.map((x) => x.key));
    for (const p of PRESETS) for (const k of p.keys) assert.ok(keys.has(k), `${p.id}: ${k}`);
    assert.deepEqual(PRESETS.find((p) => p.id === 'tiny')!.keys, ['pm:Face wash', 'pm:Moisturiser']);
  });

  it('builds the routine in order, with their own steps at the end of each routine', () => {
    const steps = buildSteps(['pm:Moisturiser', 'am:Brush teeth', 'pm:Face wash', 'health:Water'], [
      { slot: 'am', name: 'Shave head' },
    ]);
    assert.deepEqual(
      steps.map((s) => `${s.slot}:${s.name}`),
      ['am:Brush teeth', 'am:Shave head', 'pm:Face wash', 'pm:Moisturiser', 'health:Water'],
    );
    assert.equal(new Set(steps.map((s) => s.id)).size, steps.length);
    assert.equal(steps.find((s) => s.type === 'water')?.goal, 2500);
  });

  it('tunes notes to skin type', () => {
    const [m] = buildSteps(['pm:Moisturiser'], [], 'sensitive');
    assert.match(m.note, /Fragrance-free/);
  });
});

describe('finding products', () => {
  const items = ['L’Oréal Scalp Advanced', 'CeraVe Hydrating Cleanser', 'Bioderma Atoderm Crème'].map((name) => ({ p: { name } }));
  it('ignores accents and apostrophes, any word order', () => {
    assert.deepEqual(matchProducts(items, 'loreal').map((x) => x.p.name), ['L’Oréal Scalp Advanced']);
    assert.deepEqual(matchProducts(items, 'creme bio').map((x) => x.p.name), ['Bioderma Atoderm Crème']);
    assert.deepEqual(matchProducts(items, 'hydrating cerave').map((x) => x.p.name), ['CeraVe Hydrating Cleanser']);
  });
  it('waits for two letters and finds nothing for a new product', () => {
    assert.deepEqual(matchProducts(items, 'c'), []);
    assert.deepEqual(matchProducts(items, 'Nivea'), []);
  });
});

describe('describing a routine in words', () => {
  it('reads morning and night steps with brands', () => {
    const r = describeRoutine(
      'Mornings I brush my teeth, wash my face with CeraVe Hydrating Cleanser and put on Beauty of Joseon sunscreen. At night I shower, use Paula’s Choice exfoliant and moisturise.',
    );
    assert.deepEqual(r.keys, [
      'am:Brush teeth',
      'am:Face wash',
      'am:Face sunscreen',
      'pm:Shower',
      'pm:Face exfoliant',
      'pm:Moisturiser',
    ]);
    assert.equal(r.products['am:Face wash'], 'CeraVe Hydrating Cleanser');
    assert.equal(r.products['am:Face sunscreen'], 'Beauty of Joseon');
    assert.equal(r.products['pm:Face exfoliant'], 'Paula’s Choice');
  });

  it('handles the one-step person', () => {
    assert.deepEqual(describeRoutine('I just use sunscreen').keys, ['am:Face sunscreen']);
  });

  it('keeps steps it does not have as their own, and ignores filler', () => {
    const r = describeRoutine('Retinol at night. I drink 2 litres of water. Honestly not much else.');
    assert.deepEqual(r.own, [{ slot: 'pm', name: 'Retinol' }]);
    assert.deepEqual(r.keys, ['health:Water']);
  });

  it('a step for both times stays in both when no time is said', () => {
    assert.deepEqual(describeRoutine('I wash my face').keys, ['am:Face wash', 'pm:Face wash']);
  });
});

describe('product search and placement', () => {
  it('names products without doubling the brand and drops duplicates', () => {
    assert.equal(displayName('CeraVe', 'Hydrating Cleanser'), 'CeraVe Hydrating Cleanser');
    assert.equal(displayName('CeraVe,L’Oréal', 'CeraVe Moisturising Cream'), 'CeraVe Moisturising Cream');
    const r = cleanResults([
      { code: '1', brands: 'CeraVe', product_name: 'Hydrating Cleanser', quantity: '236ml', image_front_small_url: 'https://x/a.jpg' },
      { code: '2', brands: 'CeraVe', product_name: 'Hydrating Cleanser', quantity: '236 ml' },
      { code: '3', brands: 'CeraVe', product_name: '' },
      { code: '4', brands: 'Nivea', product_name: 'Men Deodorant', image_front_small_url: 'http://insecure/b.jpg' },
    ]);
    assert.deepEqual(r.map((x) => [x.name, x.image]), [
      ['CeraVe Hydrating Cleanser', 'https://x/a.jpg'],
      ['Nivea Men Deodorant', null],
    ]);
  });

  it('suggests a step and how much to use from the name alone', () => {
    assert.deepEqual(guessPlacement('Beauty of Joseon Relief Sun SPF 50'), {
      step: 'Face sunscreen',
      slot: 'am',
      when: 'every',
      tip: 'SPF 30+, last step, reapply outdoors every 2 h',
    });
    assert.equal(guessPlacement('L’Oréal Scalp Advanced Shampoo')?.when, 'shampoo');
    assert.equal(guessPlacement('The Ordinary Retinol 0.5%')?.step, 'Retinol');
    assert.equal(guessPlacement('Something unknown'), null);
  });
});

describe('routine check in setup', () => {
  it('praises the basics and suggests nothing more without a goal', () => {
    const a = setupAdvice([
      { slot: 'am', name: 'Face sunscreen' },
      { slot: 'pm', name: 'Face wash' },
      { slot: 'pm', name: 'Moisturiser' },
    ]);
    assert.match(a.good[0], /covers the basics/);
    assert.deepEqual(a.tips, []);
  });

  it('puts sunscreen first when there are night actives, then the goal idea', () => {
    const a = setupAdvice([{ slot: 'pm', name: 'Retinol' }, { slot: 'pm', name: 'Face wash' }, { slot: 'pm', name: 'Moisturiser' }], 'glow');
    assert.equal(a.tips[0].key, 'am:Face sunscreen');
    assert.match(a.tips[0].text, /sun-sensitive/);
    assert.equal(a.tips[1].key, 'am:Vitamin C serum');
  });

  it('warns gently about two actives on sensitive skin', () => {
    const a = setupAdvice([{ slot: 'pm', name: 'Retinol' }, { slot: 'pm', name: 'Face exfoliant' }], null, 'sensitive');
    assert.equal(a.careful.length, 2);
  });
});

describe('typo-tolerant search', () => {
  it('counts a swap as one mistake', () => {
    assert.equal(distance('cerave', 'cearve'), 1);
    assert.equal(distance('bioderma', 'bioderna'), 1);
  });

  it('matches with small mistakes and while typing', () => {
    assert.equal(fuzzyScore('cerave hydratng', 'CeraVe Hydrating Cleanser'), 1);
    assert.equal(fuzzyScore('bioderna', 'Bioderma Atoderm Crème Ultra'), 1);
    assert.equal(fuzzyScore('cerave hyd', 'CeraVe Hydrating Cleanser'), 0);
    assert.equal(fuzzyScore('nivea', 'CeraVe Hydrating Cleanser'), null);
    // Short words must be exact (as a prefix), so "spf" doesn't match "spa".
    assert.equal(fuzzyScore('spf', 'Spa Day Mask'), null);
  });

  it('fixes brand typos before searching online', () => {
    assert.equal(correctQuery('cervae hydrating', BRANDS), 'cerave hydrating');
    assert.equal(correctQuery('bioderna sensibio', BRANDS), 'bioderma sensibio');
    assert.equal(correctQuery('cerave', BRANDS), null);
  });

  it('falls back to the fixed spelling, then to related products', async () => {
    const db: Record<string, string[]> = { 'cerave hydrating': ['CeraVe Hydrating Cleanser'], cerave: ['CeraVe Moisturising Cream'] };
    const fake = async (q: string) =>
      (db[q] ?? []).map((name) => ({ code: name, name, brand: 'CeraVe', quantity: '', image: null, imageLarge: null }));
    const fixed = await searchForgiving('cervae hydrating', [], undefined, fake);
    assert.deepEqual([fixed.used, fixed.related, fixed.list[0].name], ['cerave hydrating', false, 'CeraVe Hydrating Cleanser']);
    const related = await searchForgiving('cerave unicorn glow', [], undefined, fake);
    assert.deepEqual([related.used, related.related], ['cerave', true]);
  });
});

describe('building a routine for someone new', () => {
  const catalogKeys = new Set(CATALOG.map((x) => x.key));

  it('always covers cleanse, moisturise and protect, even at 2 minutes', () => {
    const r = buildForMe([], 1, 2);
    for (const k of ['pm:Face wash', 'pm:Moisturiser', 'am:Face sunscreen']) assert.ok(r.keys.includes(k), k);
    assert.equal(r.own.length, 0);
    assert.ok(r.products['am:Face sunscreen']);
  });

  it('only uses keys that exist in the setup catalogue', () => {
    for (const minutes of [2, 5, 10] as const)
      for (const budget of [1, 2, 3] as const) {
        const r = buildForMe(GOAL_ORDER, budget, minutes, 'oily');
        for (const k of r.keys) assert.ok(catalogKeys.has(k), `${k} is not in the catalogue`);
        const built = buildSteps(r.keys, r.own, 'oily', r.products);
        assert.equal(new Set(built.map((s) => `${s.slot}:${s.name}`)).size, built.length, 'no duplicate steps');
      }
  });

  it('adds what helps each goal, more with more time', () => {
    const five = buildForMe(['dandruff', 'circles'], 2, 5);
    const ten = buildForMe(['dandruff', 'circles'], 2, 10);
    assert.ok(five.keys.includes('pm:Shampoo'));
    assert.match(five.products['pm:Shampoo'], /dandruff|nizoral|shoulders|dercos/i);
    assert.ok(five.keys.includes('am:Eye cream'));
    assert.ok(buildSteps(ten.keys, ten.own).length >= buildSteps(five.keys, five.own).length);
  });

  it('picks products for the budget', () => {
    const cheap = buildForMe(['glow'], 1, 5).products['am:Vitamin C serum'];
    const dear = buildForMe(['glow'], 3, 5).products['am:Vitamin C serum'];
    assert.ok(cheap && dear && cheap !== dear);
  });
});

describe('several goals in the routine check', () => {
  it('suggests a step for each goal that is missing one', () => {
    const basics = buildSteps(['am:Face sunscreen', 'pm:Face wash', 'pm:Moisturiser'], []);
    const a = setupAdvice(basics, ['circles', 'dandruff']);
    assert.ok(a.tips.some((t) => /dark circles/i.test(t.text) && t.care === 'eye'));
    assert.ok(a.tips.some((t) => /dandruff/i.test(t.text) && t.care === 'dandruff'));
  });
  it('still takes a single goal', () => {
    const basics = buildSteps(['am:Face sunscreen', 'pm:Face wash', 'pm:Moisturiser'], []);
    assert.equal(setupAdvice(basics, 'glow').tips.length, setupAdvice(basics, ['glow']).tips.length);
  });
});

describe('goals over time', () => {
  const mine: Step[] = [
    { id: 'a', slot: 'am', name: 'Eye cream', product: 'The Ordinary Caffeine Eye Serum', note: '', on: 'every' },
    { id: 'b', slot: 'pm', name: 'Shampoo', product: 'Nizoral Anti-Dandruff', note: '', on: 'shampoo' },
  ];
  const today = '2026-11-20';

  it('asks every four weeks, not before', () => {
    const v = goalViews(['circles'], { circles: { since: addDays(today, -27) } }, mine, today)[0];
    assert.equal(v.due, false);
    assert.equal(goalViews(['circles'], { circles: { since: addDays(today, -28) } }, mine, today)[0].due, true);
    assert.equal(v.step?.id, 'a');
    assert.equal(v.weeks, 3);
  });

  it('never asks about a reached goal', () => {
    const v = goalViews(['circles'], { circles: { since: '2026-01-01', reached: '2026-06-01' } }, mine, today)[0];
    assert.equal(v.due, false);
  });

  it('offers a gentle shampoo once dandruff is gone, changing only that step', () => {
    const c = reachedChange('dandruff', mine, 1)!;
    assert.match(c.label, /gentle shampoo/i);
    const next = c.apply(mine);
    assert.doesNotMatch(next[1].product, /dandruff|nizoral/i);
    assert.equal(next[0], mine[0]);
    assert.equal(reachedChange('dandruff', next, 1), null, 'nothing more to offer after the swap');
  });

  it('offers to pause the eye cream once dark circles are lighter', () => {
    const c = reachedChange('circles', mine)!;
    assert.match(c.label, /Pause Eye cream/);
    assert.equal(c.apply(mine)[0].paused, true);
  });

  it('adds a missing step after the others in its routine, once', () => {
    const v = goalViews(['clear'], {}, mine, today)[0];
    assert.ok(v.missing);
    const once = addGoalStep(mine, v.missing!, 2, 'x');
    const twice = addGoalStep(once, v.missing!, 2, 'y');
    assert.equal(once.length, mine.length + 1);
    assert.equal(twice.length, once.length);
  });
});

describe('speech fixes', () => {
  it('spells brand names the way they are written', () => {
    assert.equal(tidySpeech('I use sera ve and s p f'), 'I use CeraVe and SPF');
    assert.equal(tidySpeech('la roche posay cleanser'), 'La Roche-Posay cleanser');
  });
});

describe('which step works on a goal', () => {
  it('prefers the treatment over a cleanser from the same line', () => {
    const list: Step[] = [
      { id: 'w', slot: 'pm', name: 'Face wash', product: 'CeraVe SA Smoothing Cleanser (salicylic acid)', note: '', on: 'every' },
      { id: 'x', slot: 'pm', name: 'Face exfoliant', product: "Paula's Choice 2% BHA", note: '', on: 'exfoliate' },
    ];
    assert.equal(goalViews(['clear'], {}, list, '2026-11-20')[0].step?.id, 'x');
    assert.equal(goalViews(['clear'], {}, [list[0]], '2026-11-20')[0].step?.id, 'w');
  });
});

describe('ingredient clashes', () => {
  const st = (id: string, slot: Step['slot'], name: string, product: string, on: Step['on'] = 'every'): Step => ({ id, slot, name, product, note: '', on });
  it('warns about retinol and an acid on the same nights', () => {
    const list = [st('a', 'pm', 'Face exfoliant', "Paula's Choice 8% AHA", 'shampoo')];
    const c = clashesFor({ slot: 'pm', on: 'every', name: 'Retinol serum', product: 'The Ordinary Retinol 0.5%' }, list);
    assert.equal(c.length, 1);
    assert.match(c[0].text, /different nights/);
  });
  it('is fine when they never share a night, or are on different routines or areas', () => {
    const list = [st('a', 'pm', 'Face exfoliant', 'Glycolic toner', 'exfoliate'), st('b', 'pm', 'Body exfoliant', 'Lacsoft 12%', 'every')];
    const ret = { slot: 'pm' as const, on: 'noexfoliate' as const, name: 'Retinol', product: 'Retinol 0.2%' };
    assert.equal(clashesFor(ret, list).length, 0);
    assert.equal(clashesFor({ ...ret, slot: 'am', on: 'every' }, list).length, 0);
    assert.equal(clashesFor({ slot: 'pm', on: 'every', name: 'Underarm spray', product: 'Glycolic' }, list).length, 0);
  });
  it('knows exfoliation can follow wash days', () => {
    assert.equal(sameDays('exfoliate', 'noshampoo', true), false);
    assert.equal(sameDays('exfoliate', 'noshampoo', false), true);
  });
  it('the routine check offers to move retinol to the other nights', () => {
    const list = [st('a', 'pm', 'Face exfoliant', 'AHA 8%', 'shampoo'), st('b', 'pm', 'Retinol', 'Retinol 0.5%', 'every')];
    const sug = routineCheck(list).find((x) => x.id.startsWith('clash'));
    assert.ok(sug?.fix);
    assert.equal(sug!.fix!.apply(list).find((x) => x.id === 'b')!.on, 'noshampoo');
    assert.equal(routineCheck(sug!.fix!.apply(list)).filter((x) => x.id.startsWith('clash')).length, 0);
  });
});

describe('shopping list', () => {
  it('links to a shopping search and shares as text', () => {
    assert.equal(buyUrl(' CeraVe Cream '), 'https://www.google.com/search?tbm=shop&q=CeraVe%20Cream');
    const t = shoppingText([
      { name: 'Sunscreen', left: 5, finished: false },
      { name: 'Shampoo', left: 0, finished: true },
    ]);
    assert.match(t, /Sunscreen \(~5 days left\)/);
    assert.match(t, /Shampoo \(finished\)/);
  });
});

describe('skin before and after, and the quick check', () => {
  const ck = (date: string, front: boolean, overall?: number, quick?: boolean): Checkin => ({
    id: `ck-${date}`, date, photos: front ? { front: `${date}.jpg` } : {}, scores: overall ? { overall } : {}, irritation: 'none', note: '', at: 0, quick,
  });
  const today = '2026-11-20';
  it('pairs the oldest and newest front photo of the last 30 days, else the one before', () => {
    const list = [ck('2026-11-18', true), ck('2026-11-02', true), ck('2026-09-01', true)];
    assert.equal(beforeAfter(list, 'month', today)!.before.date, '2026-11-02');
    assert.equal(beforeAfter(list, 'all', today)!.before.date, '2026-09-01');
    assert.equal(beforeAfter([list[0], list[2]], 'month', today)!.before.date, '2026-09-01');
    assert.equal(beforeAfter([list[0]], 'all', today), null);
  });
  it('asks once a week, and quick checks do not push back the photo check-in', () => {
    assert.equal(quickCheckDue([ck('2026-11-15', false, 4, true)], today), false);
    assert.equal(quickCheckDue([ck('2026-11-13', false, 4, true)], today), true);
    assert.equal(quickCheckDue([], today, '2026-11-18'), false);
    const due = checkinDue([ck('2026-11-19', false, 4, true), ck('2026-11-01', true, 3)], 7, today);
    assert.equal(due.due, true);
    assert.equal(due.last?.date, '2026-11-01');
  });
});

describe('glow report', () => {
  it('sums up a month: routines, sunscreen days and skin from first to last check-in', () => {
    const cfg = config({ startedAt: '2026-10-01' });
    const days: Record<string, Day> = {};
    for (let k = '2026-11-01'; k <= '2026-11-10'; k = addDays(k, 1)) days[k] = allDone(k, ['m1', 'n1', 'n2', 'h1']);
    days['2026-11-03'] = { date: '2026-11-03', done: { m1: at('2026-11-03', 9) }, water: 0 }; // no sunscreen
    const today = '2026-11-10';
    const info = infoCache(cfg, steps, days, today);
    const ck = (date: string, overall: number, calm: number): Checkin => ({
      id: date, date, photos: { front: `${date}.jpg` }, scores: { overall, calm }, irritation: 'none', note: '', at: 0,
    });
    const r = glowReport('2026-11', info, days, steps, [ck('2026-11-09', 4, 4), ck('2026-11-02', 2, 3), ck('2026-10-20', 1, 1)], cfg.startedAt, today);
    assert.deepEqual(r.spf, { done: 0, of: 10 }); // m2 "Sunscreen" never ticked
    assert.equal(r.checkins.length, 2);
    assert.equal(r.photos!.before.date, '2026-11-02');
    assert.equal(r.photos!.after.date, '2026-11-09');
    assert.deepEqual(r.skin.find((x) => x.metric === 'overall'), { metric: 'overall', from: 2, to: 4 });
    assert.equal(r.prevAvg, null);
    assert.ok(r.ready);
    assert.ok(r.slots.find((x) => x.id === 'pm')!.p! > 0.85);
  });
});

describe('28-day programs', () => {
  const cfg = config({ startedAt: '2026-10-01' });
  it('SPF habit counts the mornings sunscreen was ticked, and today only once done', () => {
    const days: Record<string, Day> = {
      '2026-11-01': allDone('2026-11-01', ['m1', 'm2']),
      '2026-11-02': allDone('2026-11-02', ['m1']),
      '2026-11-03': allDone('2026-11-03', ['m1']),
    };
    const today = '2026-11-03';
    const p = programProgress({ id: 'spf', start: '2026-11-01' }, infoCache(cfg, steps, days, today), days, today)!;
    assert.deepEqual(p.cells.slice(0, 4), ['hit', 'miss', 'today', 'later']);
    assert.equal(p.hits, 1);
    assert.equal(p.judged, 2);
    assert.equal(p.day, 2);
    assert.equal(p.finished, false);
  });
  it('Calm skin misses a night with an acid in the first two weeks, not after', () => {
    // 2026-11-02 is a Monday, a wash day, so the AHA step n2 is on the list.
    const k = '2026-11-02';
    const days: Record<string, Day> = { [k]: allDone(k, ['n1', 'n2']) };
    const info = infoCache(cfg, steps, days, '2026-12-30');
    const calm = PROGRAMS.find((x) => x.id === 'calm')!;
    assert.equal(calm.hit(info(k), days[k], 0), false);
    assert.equal(calm.hit(info(k), days[k], 2), true);
  });
  it('finishes after 28 days and says what the routine is missing', () => {
    const today = '2026-12-01';
    const p = programProgress({ id: 'barrier', start: '2026-11-01' }, infoCache(cfg, steps, {}, today), {}, today)!;
    assert.equal(p.finished, true);
    assert.equal(p.cells.length, 28);
    assert.ok(p.cells.every((c) => c === 'off')); // no cream step in this routine
    assert.ok(PROGRAMS.find((x) => x.id === 'barrier')!.needs(steps));
    assert.equal(PROGRAMS.find((x) => x.id === 'spf')!.needs(steps), null);
  });
});

describe('routines every 2 or 4 weeks', () => {
  const r = (every: 1 | 2 | 4, days: number[] = [6]) =>
    ({ id: 'r_spa', kind: 'spa', name: 'Spa night', days, time: 'pm', every, since: '2026-11-25' }) as const;
  it('happens on its weekday in every second week, counted from the week it was set', () => {
    // 2026-11-28, 12-05, 12-12, 12-19 are Saturdays; 11-25 is the Wednesday of the first week.
    assert.equal(routineOnDay({ ...r(2), days: [6] }, '2026-11-28'), true);
    assert.equal(routineOnDay({ ...r(2), days: [6] }, '2026-12-05'), false);
    assert.equal(routineOnDay({ ...r(2), days: [6] }, '2026-12-12'), true);
    assert.equal(routineOnDay({ ...r(4), days: [6] }, '2026-12-12'), false);
    assert.equal(routineOnDay({ ...r(4), days: [6] }, '2026-12-26'), true);
    assert.equal(routineOnDay({ ...r(1), days: [6] }, '2026-12-05'), true);
    assert.equal(routineOnDay({ ...r(2), days: [6] }, '2026-11-27'), false); // a Friday
  });
  it('uses the start day when no weekday is picked, and never when paused', () => {
    assert.equal(routineOnDay(r(2, []), '2026-11-25'), true);
    assert.equal(routineOnDay(r(2, []), '2026-12-02'), false);
    assert.equal(routineOnDay(r(2, []), '2026-12-09'), true);
    assert.equal(routineOnDay({ ...r(2, []), paused: true }, '2026-12-09'), false);
  });
});

describe('ingredients and alternatives', () => {
  const list = 'Aqua, Glycerin, Niacinamide, Retinol, Ceramide NP, Sodium Hyaluronate, Parfum, Limonene, Carbomer (and) Polysorbate 20';
  it('splits the printed list, keeping brackets together', () => {
    const parts = splitIngredients(list);
    assert.equal(parts.length, 9);
    assert.equal(parts[8], 'Carbomer (and) Polysorbate 20');
  });
  it('names the actives, flags fragrance and checks the routine', () => {
    const r = readIngredients(list, steps); // the test routine has an AHA exfoliant and a sunscreen
    const ids = r.found.map((f) => f.id);
    for (const id of ['niacinamide', 'retinoid', 'ceramides', 'hyaluronic']) assert.ok(ids.includes(id), id);
    assert.equal(r.flags.length, 2); // fragrance and essential oils
    assert.ok(r.fit.some((f) => /exfoliating acid/.test(f)));
    assert.ok(!r.fit.some((f) => /no sunscreen/.test(f)));
  });
  it('says when nothing clashes', () => {
    assert.deepEqual(readIngredients('Aqua, Glycerin', steps).fit.length, 1);
  });
  it('suggests other picks for the same job, without the product itself', () => {
    const alts = alternativesFor('Minimalist 2% Salicylic Acid Serum', '', [], 'in');
    assert.ok(alts.length >= 1);
    assert.ok(alts.every((a) => !/Minimalist 2% Salicylic/.test(a.name)));
    assert.deepEqual(alternativesFor('Mystery Balm', '', []), []);
  });
});

describe('setup reactions and the skin read', () => {
  it('reacts to each answer with the name, skin type and goals', () => {
    const base = { name: 'Asha', skin: 'oily' as const, goals: ['clear' as const], steps: 4, washDays: [1, 3, 5] };
    assert.match(setupTalk('name', base)!.title, /Asha/);
    const skin = setupTalk('skin', base)!;
    assert.match(skin.lines[0], /Oily skin/);
    assert.equal(skin.lines.length, 3);
    assert.match(setupTalk('routine', base)!.title, /4 steps/);
    assert.match(setupTalk('wash', base)!.lines[0], /Wash nights/);
    assert.equal(setupTalk('skin', { ...base, skin: null, goals: [] })!.title, 'No problem.');
  });
  it('compares reads and ignores small changes', () => {
    const a = { redness: 50, evenness: 60, spots: 20, shine: 30, circles: 40, light: 60, at: 0 };
    const b = { ...a, redness: 40, evenness: 62, shine: 40 };
    const c = compareReads(a, b);
    assert.equal(c.find((x) => x.key === 'redness')!.better, true);
    assert.equal(c.find((x) => x.key === 'evenness')!.better, null);
    assert.equal(c.find((x) => x.key === 'shine')!.better, false);
    assert.match(readSummary(b, a), /Better since last time: redness/);
    assert.match(readSummary(a), /first skin read/);
  });
});

describe('program in the reminders', () => {
  it('adds the program day and aim to the morning reminder while it runs', () => {
    const now = new Date(2026, 10, 3, 6, 0);
    const cfg = config({ startedAt: '2026-10-01', program: { id: 'spf', start: '2026-11-01' } });
    const plan = buildPlan(cfg, steps, {}, { now });
    const am = plan.find((r) => r.id === 'routine-am-2026-11-03')!;
    assert.match(am.body, /Day 3 of SPF habit: sunscreen on in the morning\./);
    const pm = plan.find((r) => r.id === 'routine-pm-2026-11-03')!;
    assert.doesNotMatch(pm.body, /SPF habit/);
    const after = buildPlan(config({ startedAt: '2026-10-01', program: { id: 'spf', start: '2026-11-01', ended: '2026-11-02' } }), steps, {}, { now });
    assert.doesNotMatch(after.find((r) => r.id === 'routine-am-2026-11-03')!.body, /SPF habit/);
  });
});

describe('search', () => {
  it('finds steps, products and places, forgiving typos', () => {
    const st: Step[] = [...steps, { id: 'm9', slot: 'am', name: 'Moisturiser', product: 'CeraVe Moisturising Cream', note: '', on: 'every' }];
    const data = { config: config(), steps: st, shelf: {}, checkins: [] };
    const hits = searchAll('moistrizer', data);
    assert.ok(hits.some((h) => h.kind === 'step' && h.id === 'm9'));
    assert.ok(searchAll('cerave', data).some((h) => h.kind === 'product'));
    assert.ok(searchAll('remindr', data).some((h) => h.kind === 'place' && h.id === 'reminders'));
    assert.deepEqual(searchAll('m', data), []);
  });
});

describe('product search ranking', () => {
  const r = (name: string, brand: string, image = true) => ({ code: name, name, brand, quantity: '', image: image ? 'x' : null, imageLarge: null });
  it('puts the brand and all the words first and drops loose matches from other brands', () => {
    const list = [
      r('Lippenpflege Tinted Lip Balm LSF 30', 'Balea'),
      r('Laneige Lip Sleeping Mask', 'Laneige'),
      r('Apollo Lip Balm', 'Lip Balm'),
      r('Laneige Lip Glowy Balm', 'Laneige', false),
      r('Lip Glowy Balm Mango', 'Laneige'),
    ];
    const out = rankResults('laneige lip balm', list).map((x) => x.name);
    assert.deepEqual(out.slice(0, 2).sort(), ['Laneige Lip Glowy Balm', 'Lip Glowy Balm Mango']);
    assert.ok(!out.includes('Lippenpflege Tinted Lip Balm LSF 30'));
    assert.ok(!out.includes('Apollo Lip Balm'));
  });
  it('forgives one wrong letter and keeps the order when nothing is strong', () => {
    assert.equal(rankResults('cerave moisturizng', [r('Other cream', 'X'), r('CeraVe Moisturising Cream', 'CeraVe')])[0].name, 'CeraVe Moisturising Cream');
    assert.equal(photoPath('8809643053273'), '880/964/305/3273');
  });
});

describe('seasons', () => {
  it('knows the hemisphere and the tropics', () => {
    assert.equal(seasonAt(0, 49.8), 'winter'); // Lviv in January
    assert.equal(seasonAt(0, -33.9), 'summer'); // Sydney in January
    assert.equal(seasonAt(6, null, 'Australia/Sydney'), 'winter');
    assert.equal(seasonAt(6, 19.1), 'tropical'); // Mumbai
    assert.equal(seasonAt(10, 49.8), 'autumn');
  });
  it('offers a lighter morning cream in summer and a richer one in winter, never both', () => {
    const rich: Step = { id: 'm', slot: 'am', name: 'Moisturiser', product: 'CeraVe Moisturising Cream', note: '', on: 'every' };
    const gel: Step = { ...rich, product: 'Neutrogena Hydro Boost Water Gel' };
    assert.ok(seasonTips('summer', [rich])[0].swap);
    assert.equal(seasonTips('winter', [rich]).some((t) => t.swap), false);
    assert.ok(seasonTips('winter', [gel]).some((t) => t.swap));
    assert.ok(seasonTips('winter', [gel]).length <= 3);
  });
});

describe('where new steps go', () => {
  it('puts serums and eye cream before moisturiser and sunscreen', () => {
    for (const goals of [['spots', 'circles', 'hydration'], ['glow', 'texture', 'clear']] as const) {
      const r = buildForMe([...goals], 2, 10, 'combination');
      const built = buildSteps(r.keys, r.own, undefined, r.products);
      for (const slot of ['am', 'pm'] as const) {
        const names = built.filter((s) => s.slot === slot).map((s) => s.name);
        const seal = names.findIndex((n) => /Moisturiser|sunscreen/.test(n));
        names.forEach((n, i) => {
          if (/serum|Eye cream/.test(n) && !/Scalp/.test(n)) assert.ok(seal === -1 || i < seal, `${slot}: ${names.join(' > ')}`);
        });
      }
      assert.equal(routineCheck(built).some((x) => /after sunscreen/i.test(x.title)), false);
    }
  });
  it('adds a goal step in the same place', () => {
    const base = buildSteps(['am:Face wash', 'am:Moisturiser', 'am:Face sunscreen'], []);
    const next = addGoalStep(base, 'spots', 1, 'x');
    assert.deepEqual(
      next.filter((s) => s.slot === 'am').map((s) => s.name),
      ['Face wash', 'Brightening serum', 'Moisturiser', 'Face sunscreen'],
    );
  });
});

describe('routines by region', () => {
  it('maps countries to shopping regions', () => {
    assert.equal(regionOf('IN'), 'in');
    assert.equal(regionOf('ua'), 'eu');
    assert.equal(regionOf('AE'), 'eu');
    assert.equal(regionOf('TH'), 'asia');
    assert.equal(regionOf('BR'), 'latam');
    assert.equal(regionOf('ZZ'), 'global');
    assert.equal(regionOf(undefined), 'global');
  });
  it('uses local products, and every combination works together', () => {
    const india = buildForMe(['glow', 'spots'], 1, 5, 'oily', 'in');
    assert.match(india.products['am:Face sunscreen'], /Re'equil/);
    assert.match(Object.values(india.products).join(' '), /Minimalist/);
    for (const region of REGION_ORDER)
      for (const budget of [1, 2, 3] as const)
        for (const skin of ['dry', 'oily', 'combination', 'sensitive'] as const)
          for (const minutes of [2, 5, 10] as const) {
            const r = buildForMe(GOAL_ORDER, budget, minutes, skin, region);
            const built = buildSteps(r.keys, r.own, skin, r.products);
            const where = `${region}/${budget}/${skin}/${minutes}`;
            assert.ok(Object.values(r.products).every(Boolean), `empty product ${where}`);
            assert.equal(routineClashes(built).length, 0, `clash ${where}: ${JSON.stringify(routineClashes(built).map((c) => c.text))}`);
            assert.ok(r.why.length >= 1);
            if (skin === 'sensitive')
              assert.ok(built.filter((s) => /exfoliant|Retinol/i.test(s.name)).length <= 1, `too many actives ${where}`);
          }
  });
});

describe('shop feeds', () => {
  it('reads an Awin-style feed: quoted fields, studio photo, buy link, beauty only', () => {
    const csv = [
      'aw_product_id|product_name|brand_name|merchant_image_url|large_image|aw_deep_link|merchant_name|ean|merchant_category',
      '1|"Lip Sleeping Mask ""Berry"" 20g"|LANEIGE|https://img.shop/s.jpg|https://img.shop/l.jpg|https://www.awin1.com/x?p=1|YesStyle|08809643053273|Skin Care',
      '2|Cotton T-Shirt|Brand|https://img.shop/t.jpg||https://www.awin1.com/x?p=2|YesStyle||Clothing',
      '3|Toner|Brand|http://aff.shop/t.jpg||https://www.awin1.com/x?p=3|YesStyle||Skin Care',
      '4|Serum|Brand|||http://insecure-link|YesStyle||Skin Care',
    ].join('\n');
    const list = feedProducts(parseCsv(csv, '|'));
    // http photos are fine (our server fetches them); an empty large_image falls back; http buy links are not.
    assert.equal(list.length, 2);
    assert.equal(list[1].image, 'http://aff.shop/t.jpg');
    assert.equal(list[0].name, 'Lip Sleeping Mask "Berry" 20g');
    assert.equal(list[0].image, 'https://img.shop/l.jpg');
    assert.equal(list[0].shop, 'YesStyle');
    assert.ok(barcodeForms(list[0].ean).includes('8809643053273'));
  });
  it('shows a shop photo as is, with its buy link', () => {
    const [p] = fromList([{ code: 'x', name: 'Lip Sleeping Mask', brand: 'LANEIGE', quantity: '', img: 'https://img.shop/l.jpg', shop: 'YesStyle', link: 'https://www.awin1.com/x' }]);
    assert.equal(p.imageLarge, 'https://img.shop/l.jpg');
    assert.equal(p.link, 'https://www.awin1.com/x');
    assert.equal(buyLink('LANEIGE Lip Sleeping Mask', { buy: p.link }), 'https://www.awin1.com/x');
    assert.ok(buyLink('LANEIGE Lip Sleeping Mask').startsWith('https://www.google.com/'));
  });
});

describe('shelf levels without an open date', () => {
  const st: Step = { id: 'c1', slot: 'am', name: 'Face wash', product: 'Gentle Cleanser', note: '', on: 'every' };
  const [p] = products([st], {});
  const day = (date: string, ticked: boolean): Day => ({ date, done: ticked ? { c1: 1 } : {} });
  it('counts from the first tick, so the bottle and restock work straight away', () => {
    const days = { '2026-11-10': day('2026-11-10', true), '2026-11-11': day('2026-11-11', true), '2026-11-12': day('2026-11-12', false) };
    const s = shelfState(p, {}, config(), days, '2026-11-20');
    assert.equal(s.guessed, true);
    assert.equal(s.opened, '2026-11-10');
    assert.equal(s.uses, 2);
    assert.ok(s.frac! < 1 && s.status !== 'unset');
  });
  it('treats a product never used yet as a new bottle, and a real open date wins', () => {
    assert.equal(shelfState(p, {}, config(), {}, '2026-11-20').frac, 1);
    const s = shelfState(p, { openedAt: '2026-11-15' }, config(), {}, '2026-11-20');
    assert.equal(s.guessed, false);
    assert.equal(s.opened, '2026-11-15');
  });
});

describe('Plus prices', () => {
  it('shows the yearly plan per month in the same style as its price', () => {
    assert.equal(perMonth({ price: '$19.99', amount: 19.99 }), '$1.67');
    assert.equal(perMonth({ price: '19,99 €', amount: 19.99 }), '1,67 €');
    assert.equal(perMonth({ price: '¥3000', amount: 3000 }), '¥250');
    assert.equal(perMonth({ price: '', amount: 19.99 }), '');
  });
});

describe('where Buy goes', () => {
  const shops = [
    { id: 'amazon-in', name: 'Amazon (in)', countries: ['IN'], search: 'https://www.amazon.in/s?k={q}&tag=t-21' },
    { id: 'amazon-gb', name: 'Amazon (co.uk)', countries: ['GB', 'IE'], search: 'https://www.amazon.co.uk/s?k={q}&tag=t-21' },
  ];
  it('uses the chosen shop, then the product’s own shop if it delivers here, then the local shop, then a search', () => {
    const r = { buy: 'https://www.awin1.com/x', shop: 'YesStyle', buyCountries: 'GB,IE' };
    assert.equal(pickBuy('Lip Mask', r, { shops, country: 'IN', prefer: 'amazon-gb' }).shop, 'Amazon (co.uk)');
    assert.equal(pickBuy('Lip Mask', r, { shops, country: 'GB' }).url, 'https://www.awin1.com/x');
    assert.equal(pickBuy('Lip Mask', r, { shops, country: 'IN' }).url, 'https://www.amazon.in/s?k=Lip%20Mask&tag=t-21');
    const none = pickBuy('Lip Mask', undefined, { shops, country: 'BR' });
    assert.equal(none.affiliate, false);
    assert.ok(none.url.startsWith('https://www.google.com/'));
  });
});

describe('product list search', () => {
  it('builds photo links and merges our list with live results without repeats', () => {
    const mine = fromList([{ code: '1', name: 'Moisturising Cream', brand: 'CeraVe', quantity: '454 g', img: '300/000/000/1/front_en.3' }]);
    assert.equal(mine[0].name, 'CeraVe Moisturising Cream');
    assert.equal(mine[0].imageLarge, 'https://images.openbeautyfacts.org/images/products/300/000/000/1/front_en.3.400.jpg');
    const live = cleanResults([
      { code: '1', product_name: 'Moisturising Cream', brands: 'CeraVe', quantity: '454 g' },
      { code: '9', product_name: 'Moisturising Cream', brands: 'CeraVe', quantity: '454g' },
      { code: '8', product_name: 'Moisturising Lotion', brands: 'CeraVe', quantity: '236 ml' },
    ]);
    assert.deepEqual(mergeResults(mine, live).map((p) => p.code), ['1', '8']);
  });
});

describe('widget', () => {
  it('shows a fresh day at midnight, keeping the streak if today counted', () => {
    const t = '2026-11-18'; // a Wednesday (wash day)
    const days: Record<string, Day> = {};
    for (let i = 0; i < 3; i++) {
      const k = addDays(t, -i);
      days[k] = { done: Object.fromEntries(steps.map((s) => [s.id, 1])), water: 2000 } as Day;
    }
    const today = widgetProps(t, config({ startedAt: '2026-11-01' }), steps, days, 'Seed I');
    assert.equal(today.done, true);
    const tomorrow = widgetProps(addDays(t, 1), config({ startedAt: '2026-11-01' }), steps, days, 'Seed I');
    assert.equal(tomorrow.p, 0);
    assert.equal(tomorrow.done, false);
    assert.ok(tomorrow.leftCount > 0);
    assert.equal(tomorrow.streak, today.streak);
  });
});

describe('plural forms', () => {
  it('follows Arabic and Polish rules without Intl', () => {
    assert.deepEqual([0, 1, 2, 3, 10, 11, 99, 100, 103].map((n) => pluralForm('ar', n)), ['zero', 'one', 'two', 'few', 'few', 'many', 'many', 'other', 'few']);
    assert.deepEqual([1, 2, 4, 5, 12, 22, 25, 1.5].map((n) => pluralForm('pl', n)), ['one', 'few', 'few', 'many', 'many', 'few', 'many', 'other']);
  });
  it('picks the extra form from the table and falls back to the plural', () => {
    setTranslations('ar', { '{n} steps': '{n} خطوة', '{n} steps|few': '{n} خطوات', '{n} steps|two': 'خطوتان' });
    assert.equal(tn(7, '{n} step', '{n} steps'), '7 خطوات');
    assert.equal(tn(2, '{n} step', '{n} steps'), 'خطوتان');
    assert.equal(tn(100, '{n} step', '{n} steps'), '100 خطوة');
    setTranslations('en', {});
    assert.equal(tn(1, '{n} step', '{n} steps'), '1 step');
  });
});

describe('product names', () => {
  it('drops a size repeated at the end of the name', () => {
    assert.equal(withoutSize('Nivea Men Deep Antiperspirant Deodorant 250mL', '250 mL'), 'Nivea Men Deep Antiperspirant Deodorant');
    assert.equal(withoutSize('Effaclar Duo 40 ml', ''), 'Effaclar Duo 40 ml');
    assert.equal(withoutSize('Vitamin C 10%', '30 ml'), 'Vitamin C 10%');
  });
});

describe('step timer', () => {
  it('reads how long a step takes from its note', () => {
    assert.equal(stepSeconds('2 minutes'), 120);
    assert.equal(stepSeconds('Leave on 20–30 seconds'), 30);
    assert.equal(stepSeconds('1 min'), 60);
    assert.equal(stepSeconds('A pea-sized amount'), null);
    assert.equal(stepSeconds('SPF 50'), null);
  });
});

describe('step photos', () => {
  it('matches each of the routine steps to the right kind', () => {
    const k = (name: string, product = '', slot = 'am') => stepKind({ name, product, slot });
    assert.equal(k('Brush teeth', 'Colgate'), 'teeth');
    assert.equal(k('Face wash', 'CeraVe Hydrating Cleanser'), 'cleanse');
    assert.equal(k('De-tan serum', 'Fixderma Skarfix-TX'), 'serum');
    assert.equal(k('Face sunscreen', 'Beauty of Joseon SPF 50+'), 'sun');
    assert.equal(k('Body sunscreen', 'Brinton UV Doux SPF 50'), 'sun');
    assert.equal(k('Deodorant', 'Nivea men'), 'deo');
    assert.equal(k('Hair refresh', 'Schwarzkopf Fibre Gum'), 'hair');
    assert.equal(k('Fragrance', 'Eau de Parfum'), 'scent');
    assert.equal(k('Eye Serum', 'Ordinary Eye Serum'), 'cream');
    assert.equal(k('Shower', 'bar soap', 'pm'), 'shower');
    assert.equal(k('Conditioner', "L'Oréal Inforcer", 'pm'), 'shampoo');
    assert.equal(k('Underarm glycolic spray', '', 'pm'), 'deo');
    assert.equal(k('Face exfoliant', "Paula's Choice 8% AHA", 'pm'), 'toner');
    assert.equal(k('Lips & dry spots', 'Vaseline', 'pm'), 'lips');
    assert.equal(k('Vitamin C', 'chewable', 'health'), 'vitamin');
    assert.equal(k('Vitamin C serum'), 'serum');
    assert.equal(k('Remove makeup', '', 'pm'), 'cleanse');
    assert.equal(stepKind({ name: 'Water', type: 'water' }), 'water');
    assert.equal(k('Something new', '', 'health'), 'vitamin');
  });
  it('changes the photo every day', () => {
    const m1 = { id: 'm1', name: 'Brush teeth', slot: 'am' };
    const a = photoIndex(m1, '2026-11-21', 4);
    const b = photoIndex(m1, '2026-11-22', 4);
    assert.notEqual(a, b);
    assert.equal(photoIndex(m1, '2026-11-21', 4), a);
    assert.equal(photoIndex(m1, '2026-11-21', 1), 0);
  });
  it('never repeats a photo inside one routine', () => {
    const night = [
      { id: 'n7', name: 'Scalp serum', product: 'Serioxyl', slot: 'pm' },
      { id: 'n8', name: 'Hair oil', slot: 'pm' },
      { id: 'n9', name: 'Styling', product: 'Schwarzkopf Fibre Gum', slot: 'pm' },
      { id: 'n11', name: 'Face exfoliant', product: 'Paula’s Choice 8% AHA Gel', slot: 'pm' },
    ];
    assert.equal(stepKind(night[3]), 'toner');
    const hair = night.slice(0, 3).map((x) => photoIndex(x, '2026-11-25', 4, night));
    assert.equal(new Set(hair).size, 3);
  });
});

describe('extra routines', () => {
  const routine = { id: 'r_nails' as const, kind: 'nails' as const, name: 'Nails', days: [0], time: 'pm' as const };
  const steps: Step[] = [
    { id: 'm1', slot: 'am', name: 'Brush teeth', product: '', note: '', on: 'every' },
    { id: 'x1', slot: 'r_nails', name: 'Base coat', product: '', note: '', on: 'every' },
    { id: 'x2', slot: 'r_nails', name: 'Top coat', product: '', note: '', on: 'every' },
  ];
  const cfg = config({ routines: [routine] });
  // 2026-11-29 is a Sunday, 2026-11-30 a Monday.
  it('counts its steps only on its days', () => {
    const sun = dayInfo('2026-11-29', cfg, steps, undefined, '2026-11-29');
    const mon = dayInfo('2026-11-30', cfg, steps, undefined, '2026-11-30');
    assert.equal(sun.total, 3);
    assert.equal(mon.total, 1);
  });
  it('keeps them out of Morning, Night and Health', () => {
    const sun = dayInfo('2026-11-29', cfg, steps, { date: '2026-11-29', done: { x1: 1 } }, '2026-11-29');
    assert.equal(sun.slot.am.n, 1);
    assert.equal(sun.slot.pm.n, 0);
    assert.deepEqual(sun.extra.r_nails, { n: 2, d: 1, f: 1 });
    assert.equal(sun.n, 1);
  });
  it('drops out when paused or deleted', () => {
    assert.equal(dayInfo('2026-11-29', config({ routines: [{ ...routine, paused: true }] }), steps, undefined, '2026-11-29').total, 1);
    assert.equal(dayInfo('2026-11-29', config(), steps, undefined, '2026-11-29').total, 1);
  });
  it('matches photos for the new step names', () => {
    assert.equal(stepKind({ name: 'Top coat', slot: 'r_nails' }), 'nails');
    assert.equal(stepKind({ name: 'Lip colour', slot: 'r_x' }), 'makeup');
    assert.equal(stepKind({ name: 'Setting spray', slot: 'r_x' }), 'makeup');
    assert.equal(stepKind({ name: 'Aftershave balm', slot: 'r_x' }), 'shave');
    assert.equal(stepKind({ name: 'Foot soak', slot: 'r_x' }), 'body');
  });
});

describe('extra routine reminders', () => {
  const r = { id: 'r_mk' as const, kind: 'makeup' as const, name: 'Makeup', days: [1], time: 'am' as const, remind: '08:15' };
  const steps: Step[] = [{ id: 'x1', slot: 'r_mk', name: 'Mascara', product: '', note: '', on: 'every' }];
  // Sunday 29 Nov 2026, 07:00: the next Monday (30 Nov) gets one; no other day does.
  const now = new Date(2026, 10, 29, 7, 0);
  it('reminds on its days, at its time', () => {
    const plan = buildPlan(config({ routines: [r] }), steps, {}, { now }).filter((x) => x.data.slot === 'r_mk');
    assert.equal(plan.length, 1);
    assert.equal(plan[0].date, '2026-11-30');
    assert.equal(plan[0].hour, 8);
    assert.equal(plan[0].minute, 15);
  });
  it('stays quiet once it is done', () => {
    const days = { '2026-11-30': { date: '2026-11-30', done: { x1: 1 } } } as Record<string, Day>;
    const plan = buildPlan(config({ routines: [r] }), steps, days, { now }).filter((x) => x.data.slot === 'r_mk');
    assert.equal(plan.length, 0);
  });
});
