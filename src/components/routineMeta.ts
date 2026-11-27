import type { SFSymbol } from 'expo-symbols';
import type { ColorValue } from 'react-native';

import { kindInfo } from '@/data/routineKinds';
import { isExtra, type ExtraRoutine, type RoutineKind, type StepSlot } from '@/db/types';
import { locale, tr } from '@/i18n';
import type { SlotScore } from '@/logic/scoring';
import { colors, SLOTS } from '@/theme/tokens';

export const SLOT_ICON = { am: 'sun.max', pm: 'moon', health: 'waveform.path.ecg' } as const satisfies Record<string, SFSymbol>;

const KIND_COLOR: Record<RoutineKind, ColorValue> = {
  makeup: colors.rose,
  nails: colors.orchid,
  spa: colors.skin,
  shave: colors.night,
  hair: colors.body,
  body: colors.activity,
  massage: colors.apricot,
  custom: colors.muted,
};

/** Name (translated), colour and icon of any routine: Morning, Night, Health or an extra one. */
export function slotMeta(id: StepSlot, routines?: ExtraRoutine[]): { name: string; color: ColorValue; icon: SFSymbol } {
  if (!isExtra(id)) {
    const sl = SLOTS.find((z) => z.id === id)!;
    return { name: tr(sl.name), color: sl.color, icon: SLOT_ICON[id] };
  }
  const r = routines?.find((x) => x.id === id);
  const k = kindInfo(r?.kind ?? 'custom');
  // Names of the ready-made kinds are translated; a name someone typed stays as written.
  return { name: r ? (r.name === k.name ? tr(r.name) : r.name) : tr('Routine'), color: KIND_COLOR[k.kind], icon: k.icon };
}

/** A routine's score that day, zero when it has nothing scheduled. */
export const scoreOf = (info: { slot: Record<string, SlotScore>; extra: Record<string, SlotScore> }, id: StepSlot): SlotScore =>
  (isExtra(id) ? info.extra[id] : info.slot[id]) ?? { n: 0, d: 0, f: 0 };

/** "Every day", "Weekdays", "Sun", "Mon · Wed · Fri" for an extra routine's days, plus how often. */
export function daysLabel(days: number[], every: 1 | 2 | 4 = 1) {
  const base = daysOnly(days);
  return every === 2 ? tr('{days}, every 2 weeks', { days: base }) : every === 4 ? tr('{days}, every 4 weeks', { days: base }) : base;
}

function daysOnly(days: number[]) {
  if (!days.length || days.length === 7) return tr('Every day');
  const s = [...days].sort((a, b) => a - b).join(',');
  if (s === '1,2,3,4,5') return tr('Weekdays');
  if (s === '0,6') return tr('Weekends');
  const names = weekdayNames();
  return days
    .slice()
    .sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7))
    .map((d) => names[d])
    .join(' · ');
}

/** Short weekday names in the app's language, Sunday first (0 = Sun), from the phone's calendar. */
export function weekdayNames() {
  // 4 Jan 2026 was a Sunday.
  return Array.from({ length: 7 }, (_, i) => new Date(2026, 0, 4 + i).toLocaleDateString(locale(), { weekday: 'short' }));
}
