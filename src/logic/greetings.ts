import { tr } from '@/i18n';

/**
 * The greeting on the opening screen and on the cover the app switcher shows: a big line and a small
 * one that fit the time of day, picked at random (never the same pair twice in a row).
 * `{name}` marks where the person's name goes; without a name, it's left out along with its comma.
 */
type Pair = readonly [string, string];
export type DayPart = 'morning' | 'afternoon' | 'evening' | 'night';

const BY_PART: Record<DayPart, Pair[]> = {
  morning: [
    ['Good morning, {name}', 'A fresh start for your skin.'],
    ['Morning, {name}', 'Sunscreen is the step that counts most today.'],
    ['Rise and glow, {name}', 'Your morning ritual is ready.'],
    ['Hello, {name}', 'Water first, then the rest.'],
  ],
  afternoon: [
    ['Good afternoon, {name}', 'Halfway through the day. Keep it gentle.'],
    ['Hi, {name}', 'Time for a glass of water?'],
    ['Welcome back, {name}', 'Outside a while? Reapply your SPF.'],
  ],
  evening: [
    ['Good evening, {name}', 'Time to wash the day off.'],
    ['Welcome back, {name}', 'Your night ritual is waiting.'],
    ['Hello, {name}', 'A slow few minutes, just for you.'],
  ],
  night: [
    ['Still up, {name}?', 'Your night ritual takes minutes.'],
    ['Hello, night owl', 'Calm skin, then sleep.'],
    ['Late night, {name}', 'Brush, cleanse, cream, rest.'],
  ],
};

const ANY: Pair[] = [
  ['Good to see you, {name}', 'Little rituals, big glow.'],
  ['Hi again, {name}', 'One small step at a time.'],
];

export const dayPart = (now = new Date()): DayPart => {
  const h = now.getHours();
  return h >= 5 && h < 12 ? 'morning' : h >= 12 && h < 17 ? 'afternoon' : h >= 17 && h < 22 ? 'evening' : 'night';
};

let last = '';

/** A greeting for now, translated. */
export function randomGreeting(now = new Date()): Pair {
  const list = [...BY_PART[dayPart(now)], ...ANY];
  let i = Math.floor(Math.random() * list.length);
  if (list[i][0] + list[i][1] === last) i = (i + 1) % list.length;
  last = list[i][0] + list[i][1];
  return [tr(list[i][0]), tr(list[i][1])];
}

/** The big line split around the name: [before, name, after]. */
export function greetingParts(line: string, name?: string): [string, string, string] {
  const i = line.indexOf('{name}');
  if (i < 0) return [line, '', ''];
  if (!name) return [line.slice(0, i).replace(/,?\s*$/, ''), '', line.slice(i + 6)];
  return [line.slice(0, i), name, line.slice(i + 6)];
}
