// What Lune says between setup questions: a short, personal reaction to the answer just given, then
// why the next question matters. Built from the answers only; nothing leaves the phone.
import { GOALS } from '@/data/care';
import type { Goal, SkinType } from '@/db/types';
import { locale, tn, tr } from '@/i18n';

export type Talk = { title: string; lines: string[] };

const SKIN_LINE: Record<SkinType, string> = {
  dry: 'Dry skin loves a gentle cleanser and a richer cream, and no hot water.',
  oily: 'Oily skin does best with light layers and a little BHA, not stripping it dry.',
  combination: 'Combination skin: light all over, a bit richer where it gets dry.',
  sensitive: 'Sensitive skin: fewer products, no fragrance, and new actives one at a time.',
};

// Short weekday names in the app's language (4 Jan 2026 was a Sunday).
const weekday = (d: number) => new Date(2026, 0, 4 + d).toLocaleDateString(locale(), { weekday: 'short' });

export function setupTalk(
  step: 'name' | 'skin' | 'routine' | 'wash',
  a: { name: string; skin: SkinType | null; goals: Goal[]; steps: number; washDays: number[]; built?: boolean },
): Talk | null {
  const name = a.name.trim();
  if (step === 'name')
    return {
      title: name ? tr('Lovely to meet you, {name}.', { name }) : tr('Lovely to meet you.'),
      lines: [tr('A few quick questions and your routine is ready. About a minute.'), tr('Next: your skin, so the tips fit you.')],
    };
  if (step === 'skin') {
    if (!a.skin && !a.goals.length)
      return { title: tr('No problem.'), lines: [tr('You can add your skin and goals later in Profile.'), tr('Next: what you already do.')] };
    const lines: string[] = [];
    if (a.skin) lines.push(tr(SKIN_LINE[a.skin]));
    if (a.goals.length) {
      const first = tr(GOALS[a.goals[0]].label).toLowerCase();
      lines.push(
        a.goals.length > 1
          ? tr('For {goal} and your other goals, Lune adds the steps that help most.', { goal: first })
          : tr('For {goal}, Lune adds the step that helps most.', { goal: first }),
      );
    }
    lines.push(tr('Next: what you already do, so nothing you love gets replaced.'));
    return { title: name ? tr('Good choice, {name}.', { name }) : tr('Good choice.'), lines };
  }
  if (step === 'routine' && a.built)
    return {
      title: tn(a.steps, 'Lune built you {n} step.', 'Lune built you {n} steps.'),
      lines: [tr('Picked for your skin and goals. Swap any product for one you own.'), tr('Next: fit it to your week.')],
    };
  if (step === 'routine')
    return {
      title:
        a.steps <= 6
          ? tn(a.steps, '{n} step. A great start.', '{n} steps. A great start.')
          : tn(a.steps, '{n} step. You know your stuff.', '{n} steps. You know your stuff.'),
      lines: [
        a.steps <= 6
          ? tr('Short routines are the ones people keep. You can add more any time.')
          : tr('A full routine. Essentials days keep it doable when life gets busy.'),
        tr('Next: fit it to your week.'),
      ],
    };
  if (step === 'wash') {
    const days = [1, 2, 3, 4, 5, 6, 0].filter((d) => a.washDays.includes(d)).map(weekday);
    return {
      title: tr('All set for your week.'),
      lines: [
        days.length
          ? tr('Wash nights: {days}. Hair-wash and exfoliation steps show up only then.', { days: days.join(', ') })
          : tr('No wash nights for now: those steps wait until you pick some.'),
      ],
    };
  }
  return null;
}
