// Which kind of step something is (teeth, face wash, serum…), so it can show a matching photo.
import type { SlotId } from '@/theme/tokens';

export type StepKind =
  | 'water'
  | 'teeth'
  | 'shave'
  | 'nails'
  | 'makeup'
  | 'cleanse'
  | 'sun'
  | 'lips'
  | 'deo'
  | 'scent'
  | 'shampoo'
  | 'hair'
  | 'toner'
  | 'cream'
  | 'serum'
  | 'vitamin'
  | 'shower'
  | 'body';

// First match wins, so the order matters: "Body sunscreen" is sun, "Underarm glycolic spray" is
// deodorant, "Body wash" is the shower, "Vitamin C serum" is a serum but "Vitamin C" alone is a vitamin,
// "Remove makeup" is cleansing.
const RULES: [StepKind, RegExp][] = [
  ['teeth', /teeth|tooth|floss|mouthwash|tongue/],
  ['shave', /shav|razor|beard/],
  ['nails', /nail|manicure|pedicure|cuticle|polish|base coat|top coat/],
  ['shower', /shower|soap|body wash|\bbath\b/],
  ['cleanse', /remove makeup|makeup remov|micellar|wash|cleans|foam/],
  ['makeup', /makeup|make-up|foundation|concealer|mascara|lipstick|lip colou?r|lip tint|skin tint|setting spray|blush|primer|brow|eyeliner|bronzer|highlighter/],
  ['sun', /sunscreen|sun cream|spf|\bsun\b|\buv\b/],
  ['lips', /\blips?\b|lip balm|vaseline|chapstick/],
  ['deo', /deodor|underarm|armpit|antiperspir/],
  ['scent', /fragrance|parfum|perfume|cologne|scent|eau de/],
  ['shampoo', /shampoo|condition/],
  // Exfoliants before hair, so "AHA gel" is an exfoliant and not a styling gel.
  ['toner', /exfoli|toner|\baha\b|\bbha\b|acid|glycolic|lactic|salicylic|peel|retin/],
  ['hair', /hair|scalp|styl|\bwax\b|pomade|comb|fibre gum|fiber gum/],
  ['cream', /\beye\b|mask/],
  ['serum', /serum|essence|ampoule|dropper/],
  ['vitamin', /vitamin|supplement|multivit|omega|zinc|magnesium|iron|pill|tablet|capsule|b-complex|collagen|probiotic/],
  ['body', /\bbody\b|lotion|foot|feet|dry brush/],
  ['cream', /cream|moistur|balm|butter/],
];

/** The kind of a step from its name and product; a sensible guess per routine when nothing matches. */
export function stepKind(step: { name: string; product?: string; type?: string; slot?: SlotId | string }): StepKind {
  if (step.type === 'water' || /\bwater\b|hydrat/i.test(step.name)) return 'water';
  const text = `${step.name} ${step.product ?? ''}`.toLowerCase();
  for (const [kind, re] of RULES) if (re.test(text)) return kind;
  return step.slot === 'health' ? 'vitamin' : step.slot === 'pm' ? 'cream' : 'serum';
}

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

const dayNumber = (day: string) => Math.floor(Date.parse(`${day}T12:00:00Z`) / 86_400_000);

/**
 * Which of a kind's photos to show: a different one each day. With the routine's other steps
 * (`among`), steps of the same kind take neighbouring photos, so a routine never shows the same
 * picture twice (four hair steps, four hair photos) as long as the kind has enough photos.
 * `day` is a YYYY-MM-DD key.
 */
export function photoIndex(
  step: { id: string; name: string; product?: string; type?: string; slot?: SlotId | string },
  day: string,
  count: number,
  among?: { id: string; name: string; product?: string; type?: string; slot?: SlotId | string }[],
) {
  if (count <= 1) return 0;
  if (among?.length) {
    const kind = stepKind(step);
    const same = among.filter((x) => x.slot === step.slot && stepKind(x) === kind);
    const pos = same.findIndex((x) => x.id === step.id);
    if (pos >= 0) return (hash(`${step.slot}:${kind}`) + dayNumber(day) + pos) % count;
  }
  return (hash(step.id) + dayNumber(day)) % count;
}
