// Turn a routine described in plain words (typed, or spoken with the keyboard's microphone) into
// setup choices: catalogue steps, their own steps and product names. Works offline on any iPhone.
import type { SlotId } from '@/theme/tokens';

export type Described = {
  /** Catalogue keys (`slot:name`) */
  keys: string[];
  /** Steps the catalogue doesn't have */
  own: { slot: SlotId; name: string }[];
  /** Product names, by catalogue key or `own:slot:name` */
  products: Record<string, string>;
};

type Rule = { name: string; re: RegExp; slots: SlotId[]; own?: boolean };

// Order matters: more specific phrases first (body sunscreen before sunscreen, eye cream before cream).
const RULES: Rule[] = [
  { name: 'Remove makeup', re: /make ?up remover|remove (my )?make ?up|micellar/, slots: ['pm'] },
  { name: 'Body sunscreen', re: /body (sunscreen|spf|sun ?cream)|sunscreen (on|for) (my )?(body|arms|legs)/, slots: ['am'] },
  { name: 'Face sunscreen', re: /sunscreen|\bspf\b|sun ?cream|sun ?block/, slots: ['am'] },
  { name: 'Eye cream', re: /eye (cream|serum|gel)/, slots: ['am', 'pm'] },
  { name: 'Vitamin C serum', re: /vitamin c|\bserum\b/, slots: ['am'] },
  { name: 'Body exfoliant', re: /body (scrub|exfoliant|exfoli\w*)|scrub my body/, slots: ['pm'] },
  { name: 'Face exfoliant', re: /exfoli\w*|\baha\b|\bbha\b|glycolic|salicylic|lactic|peel/, slots: ['pm'] },
  { name: 'Retinol', re: /retin(ol|oid|al)|tretinoin/, slots: ['pm'], own: true },
  { name: 'Body lotion', re: /body (lotion|cream|butter|oil)/, slots: ['pm'] },
  { name: 'Face wash', re: /face ?wash|cleanser|cleans(e|ing)|wash (my )?face|face soap/, slots: ['am', 'pm'] },
  { name: 'Moisturiser', re: /moisturi[sz](er|e|ing)|face cream|\bcream\b|\blotion\b/, slots: ['am', 'pm'] },
  { name: 'Brush teeth', re: /brush|teeth|toothpaste|tooth ?brush/, slots: ['am', 'pm'] },
  { name: 'Floss', re: /floss/, slots: ['pm'] },
  { name: 'Shave', re: /shav(e|ing)|razor|beard/, slots: ['am'] },
  { name: 'Deodorant', re: /deodorant|\bdeo\b|antiperspirant/, slots: ['am'] },
  { name: 'Shower', re: /shower|\bbath\b|body ?wash/, slots: ['pm'] },
  { name: 'Shampoo', re: /shampoo|wash (my )?hair/, slots: ['pm'] },
  { name: 'Conditioner', re: /conditioner|condition (my )?hair/, slots: ['pm'] },
  { name: 'Hair oil', re: /hair oil|oil (my|in my) hair/, slots: ['pm'] },
  { name: 'Hair styling', re: /\bwax\b|\bgel\b|pomade|styling|hair ?spray|clay/, slots: ['am'] },
  { name: 'Lip balm', re: /lip ?balm|chap ?stick|vaseline|lip care/, slots: ['pm'] },
  { name: 'Water', re: /\bwater\b|hydrat(e|ion)|litres?|liters?/, slots: ['health'] },
  { name: 'Multivitamin', re: /multivitamin|vitamins\b/, slots: ['health'] },
  { name: 'Vitamin D', re: /vitamin d\b/, slots: ['health'] },
];

const MORNING = /\b(morning|mornings|am|wake|waking|breakfast|before work|daytime|day time|start (of )?the day)\b/;
const NIGHT = /\b(night|nights|evening|evenings|pm|bed|bedtime|sleep|before bed|after work|end of the day)\b/;

/** A brand-looking phrase (capitalised words, numbers, &, apostrophes) after use/with/my/the in the clause. */
function productIn(raw: string): string | null {
  const m = raw.match(
    /\b(?:use|using|with|my|the|apply|put on|some)\s+((?:[A-Z][\w'’&.+-]*|\d[\w%]*)(?:\s+(?:[A-Z][\w'’&.+-]*|\d[\w%]*|of|de|la|by))*)/,
  );
  const name = m?.[1]?.trim().replace(/\s+(of|de|la|by)$/i, '');
  // A lone capitalised word at the start of a sentence ("I", "Then") isn't a product.
  if (!name || /^(I|Then|And|At|In|On|After|Before|Every|My|The)$/.test(name)) return null;
  return name.length >= 2 ? name.slice(0, 60) : null;
}

/** Read a described routine. Unknown things are left out rather than guessed. */
export function describeRoutine(text: string): Described {
  const out: Described = { keys: [], own: [], products: {} };
  const add = (slot: SlotId, rule: Rule, product: string | null) => {
    const key = rule.own ? `own:${slot}:${rule.name}` : `${slot}:${rule.name}`;
    if (rule.own) {
      if (!out.own.some((o) => o.slot === slot && o.name === rule.name)) out.own.push({ slot, name: rule.name });
    } else if (!out.keys.includes(key)) out.keys.push(key);
    if (product && !out.products[key]) out.products[key] = product;
  };

  // Sentences first, then smaller pieces, carrying "morning" / "night" forward until it changes.
  let slot: SlotId | null = null;
  for (const sentence of text.split(/[.!?\n;]+/)) {
    const lowS = sentence.toLowerCase();
    if (MORNING.test(lowS) && !NIGHT.test(lowS)) slot = 'am';
    else if (NIGHT.test(lowS) && !MORNING.test(lowS)) slot = 'pm';
    for (const piece of sentence.split(/,|\bthen\b|\band then\b|\bafter that\b|\band\b/i)) {
      const low = piece.toLowerCase();
      if (MORNING.test(low) && !NIGHT.test(low)) slot = 'am';
      else if (NIGHT.test(low) && !MORNING.test(low)) slot = 'pm';
      const product = productIn(piece);
      // Only the first, most specific match in each piece ("eye cream" is not also "cream").
      const rule = RULES.find((r) => r.re.test(low));
      if (!rule) continue;
      const slots = rule.slots.length === 1 ? rule.slots : slot && rule.slots.includes(slot) ? [slot] : rule.slots;
      for (const s of slots) add(s, rule, product);
    }
  }
  return out;
}
