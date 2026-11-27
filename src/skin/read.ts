// The on-device skin read: numbers the phone measures in each front photo (modules/skin-read), compared
// with the read before. They track change in your own photos; they are not a diagnosis.
import { tr } from '@/i18n';

/** The numbers (0–100) the phone measures; matches RawRead in modules/skin-read (kept apart for the web app). */
type Measured = { redness: number; evenness: number; spots: number; shine: number; circles: number; light: number };
export type SkinRead = Measured & {
  at: number;
  /** A few sentences Apple Intelligence wrote from the numbers, kept so it's written once */
  note?: string;
};
export type ReadKey = 'redness' | 'evenness' | 'spots' | 'shine' | 'circles';

/** What each number means, and whether higher is better. */
export const READ_KEYS: { key: ReadKey; name: string; higherBetter: boolean; hint: string }[] = [
  { key: 'redness', name: 'Redness', higherBetter: false, hint: 'Cheeks and chin' },
  { key: 'evenness', name: 'Even tone', higherBetter: true, hint: 'How even the cheeks look' },
  { key: 'spots', name: 'Marks', higherBetter: false, hint: 'Small dark or red spots' },
  { key: 'shine', name: 'Shine', higherBetter: false, hint: 'Oily highlights' },
  { key: 'circles', name: 'Under-eye shadow', higherBetter: false, hint: 'Darker than the cheeks' },
];

/** Light that's too dim or too bright changes the numbers more than skin does. */
export const lightNote = (r: Pick<SkinRead, 'light'>) =>
  r.light < 38
    ? tr('The photo is quite dark, so these numbers are rough. Face a window next time.')
    : r.light > 86
      ? tr('The photo is very bright, so these numbers are rough. Try softer light next time.')
      : null;

export type ReadChange = { key: ReadKey; from: number; to: number; better: boolean | null };

/** Change per number from the earlier read; a change under 4 points counts as the same. */
export function compareReads(prev: SkinRead | undefined, now: SkinRead): ReadChange[] {
  return READ_KEYS.map(({ key, higherBetter }) => {
    const from = prev ? prev[key] : now[key];
    const d = now[key] - from;
    const better = !prev || Math.abs(d) < 4 ? null : higherBetter ? d > 0 : d < 0;
    return { key, from, to: now[key], better };
  });
}

/** Two or three plain sentences from the numbers, for when Apple Intelligence isn't there. */
export function readSummary(now: SkinRead, prev?: SkinRead): string {
  const ch = compareReads(prev, now);
  const name = (k: ReadKey) => tr(READ_KEYS.find((x) => x.key === k)!.name).toLowerCase();
  const better = ch.filter((c) => c.better === true).map((c) => name(c.key));
  const worse = ch.filter((c) => c.better === false).map((c) => name(c.key));
  const parts: string[] = [];
  if (!prev) parts.push(tr('This is your first skin read. The next check-in shows what changed.'));
  else if (!better.length && !worse.length) parts.push(tr('About the same as last time. Steady is good.'));
  else {
    if (better.length) parts.push(tr('Better since last time: {list}.', { list: better.join(', ') }));
    if (worse.length) parts.push(tr('Up since last time: {list}.', { list: worse.join(', ') }));
  }
  if (now.redness >= 60) parts.push(tr('Quite a lot of redness: go gentle on acids for a few nights.'));
  else if (now.shine >= 55) parts.push(tr('Quite shiny: a lighter moisturiser in the morning can help.'));
  else if (now.circles >= 60) parts.push(tr('Shadows under the eyes: sleep and water show here first.'));
  return parts.join(' ');
}

/** The numbers as a few lines for Apple Intelligence to write a short read from. */
export function readContext(now: SkinRead, prev: SkinRead | undefined, routine: string) {
  const line = (r: SkinRead) => READ_KEYS.map(({ key, name }) => `${name} ${r[key]}/100`).join(', ');
  return `Measured on the phone from today's front photo (0-100; for redness, marks, shine and under-eye shadow lower is calmer, for even tone higher is better): ${line(now)}.${
    prev ? `\nLast time: ${line(prev)}.` : '\nThis is the first read.'
  }\nTheir routine: ${routine}`;
}
