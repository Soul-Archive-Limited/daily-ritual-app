// Seasonal tweaks: what to change as the weather turns, from where you are and the month. A lighter
// moisturiser when it's hot, a richer one when it's cold, and the sun advice that goes with it.
// Product swaps are offered only on a tap. General care guidance, not medical advice.
import { coreFor, type Region } from '@/data/regions';
import type { Budget, SkinType, Step } from '@/db/types';
import { tr } from '@/i18n';

export type Season = 'summer' | 'winter' | 'spring' | 'autumn' | 'tropical';

/** Time zones in the southern hemisphere, for when there's no location yet. */
const SOUTH_TZ = /^(Australia|Antarctica)\/|^Pacific\/(Auckland|Chatham|Fiji|Tongatapu|Apia)|^America\/(Argentina|Sao_Paulo|Santiago|Montevideo|Asuncion|La_Paz|Lima)|^Africa\/(Johannesburg|Maputo|Harare|Lusaka|Windhoek|Gaborone|Maseru|Mbabane)|^Indian\/(Mauritius|Reunion|Antananarivo)/;

/**
 * The season where you are. Within about 23° of the equator it's "tropical" all year. `month` is
 * 0–11. Without a latitude, the time zone decides the hemisphere.
 */
export function seasonAt(month: number, lat?: number | null, tz?: string | null): Season {
  if (lat != null && Math.abs(lat) < 23.5) return 'tropical';
  const south = lat != null ? lat < 0 : !!tz && SOUTH_TZ.test(tz);
  const m = south ? (month + 6) % 12 : month;
  return m <= 1 || m === 11 ? 'winter' : m <= 4 ? 'spring' : m <= 7 ? 'summer' : 'autumn';
}

export const SEASON_LABEL: Record<Season, string> = {
  summer: 'Summer',
  winter: 'Winter',
  spring: 'Spring',
  autumn: 'Autumn',
  tropical: 'Hot and humid',
};

const IS_RICH = /\bcream\b|cr[eè]me|balm|baume|butter|rich|ultra|atoderm|cicaplast|cold cream/i;
const IS_LIGHT = /\bgel\b|water|hydro boost|fluid|lotion|emulsion|surge/i;
const MOIST = /moistur|face cream|\bcream\b/i;

export type SeasonTip = {
  text: string;
  /** A one-tap product swap on one step (with Undo) */
  swap?: { stepId: string; product: string; label: string; done: string };
};


/** Up to three tips for this season and routine. */
export function seasonTips(
  season: Season,
  steps: Step[],
  opts: { budget?: Budget; skin?: SkinType; uv?: number | null; region?: Region } = {},
): SeasonTip[] {
  const budget = opts.budget ?? 1;
  const live = steps.filter((s) => !s.paused);
  const face = (s: Step) => !/body|lip|hand|foot|eye/i.test(s.name);
  const moist = live.filter((s) => (s.slot === 'am' || s.slot === 'pm') && face(s) && MOIST.test(`${s.name} ${s.product}`));
  const am = moist.find((s) => s.slot === 'am');
  const pm = moist.find((s) => s.slot === 'pm');
  const spf = live.some((s) => s.slot === 'am' && /sunscreen|spf/i.test(`${s.name} ${s.product}`));
  const lips = live.some((s) => /lip|vaseline|balm/i.test(`${s.name} ${s.product}`));
  const acids = live.filter((s) => /exfoli|aha|bha|glycolic|lactic|salicylic|retin/i.test(`${s.name} ${s.product}`) && face(s));
  const out: SeasonTip[] = [];

  if (season === 'summer' || season === 'tropical') {
    // Morning first: that's when a heavy cream feels sticky under sunscreen. Oily skin, nights too.
    const heavy = [am, opts.skin === 'oily' ? pm : undefined].find(
      (s) => s && IS_RICH.test(s.product || s.name) && !IS_LIGHT.test(s.product),
    );
    if (heavy && opts.skin !== 'dry') {
      // The light moisturiser from the same regional set Lune builds routines from.
      const product = coreFor(opts.region ?? 'global', budget, 'oily').moisturiser;
      out.push({
        text: tr('Heat and humidity: a light gel moisturiser feels better than a rich cream{v}.', { v: heavy.slot === 'am' ? ' under sunscreen' : '' }),
        swap: { stepId: heavy.id, product, label: tr('Try {product}', { product }), done: tr('{name} now uses {product}. Undo to keep your cream.', { name: heavy.name, product }) },
      });
    }
    out.push({
      text: spf
        ? tr('Sun is strongest now{v}. Reapply sunscreen every 2 hours outdoors and after a swim.', { v: opts.uv != null && opts.uv >= 6 ? ` (UV up to ${Math.round(opts.uv)} today)` : '' })
        : tr('Add a morning sunscreen (SPF 30+). In this season it matters more than any other step.'),
    });
    out.push({ text: tr('Sweat and sunscreen build up: a gentle cleanse every evening keeps pores clear.') });
  } else if (season === 'winter') {
    const thin = [pm, am].find((s) => s && (IS_LIGHT.test(s.product) || (!s.product && !IS_RICH.test(s.name))));
    if (thin && opts.skin !== 'oily') {
      const product = coreFor(opts.region ?? 'global', budget, 'dry').moisturiser;
      out.push({
        text: tr('Cold air and heating dry skin out: a richer cream, at least at night, keeps it comfortable.'),
        swap: { stepId: thin.id, product, label: tr('Try {product}', { product }), done: tr('{name} now uses {product}. Undo to keep the old one.', { name: thin.name, product }) },
      });
    } else if (!moist.length) out.push({ text: tr('Add a moisturiser, at least at night: winter air pulls water out of skin.') });
    if (acids.length) out.push({ text: tr('If skin feels tight or stings, exfoliate a night or two less a week until spring.') });
    if (!lips) out.push({ text: tr('Lips crack first in the cold: a balm at night (Vaseline works) saves them.') });
    out.push({ text: tr('Sunscreen still counts: UV reflects off snow and gets through clouds.') });
  } else {
    if (season === 'spring')
      out.push({ text: tr('Days are getting brighter: sunscreen every morning, even when it’s cloudy.') });
    else if (!pm || !IS_RICH.test(pm.product || pm.name) || IS_LIGHT.test(pm.product))
      out.push({ text: tr('Air is getting drier: if skin feels tight, a richer cream at night helps.') });
    if (season === 'autumn' && !spf) out.push({ text: tr('Add a morning sunscreen: UV is lower now, but not gone.') });
    if (season === 'autumn' && !lips) out.push({ text: tr('Start a lip balm at night before the cold comes.') });
    if (season === 'spring' && acids.length && !spf)
      out.push({ text: tr('With acids or retinol at night, morning sunscreen protects the new skin.') });
  }
  return out.slice(0, 3);
}
