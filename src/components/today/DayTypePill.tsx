import * as Haptics from 'expo-haptics';
import { ActionSheetIOS, Pressable } from 'react-native';

import { Icon } from '@/components/bits';
import { Pill } from '@/components/ui';
import { useStore } from '@/data/store';
import type { DayInfo } from '@/logic/scoring';
import { colors } from '@/theme/tokens';

import { dayTypeOf, dayTypeOptions } from './DayBar';
import { tr } from '@/i18n';

/** The kind of day as a small pill on Today ("No-wash day ▾"); tap to change it for that day only. */
export function DayTypePill({ k, info }: { k: string; info: DayInfo }) {
  const s = useStore()!;
  const current = dayTypeOf(info, s.config);
  const options = dayTypeOptions(s.config);
  const label = options.find(([v]) => v === current)?.[1] ?? tr('Normal');
  const open = () => {
    Haptics.selectionAsync();
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: tr('Type of day'),
        message: tr('Changes only this day. An essentials day (long travel, sick or busy) counts only your essential steps.'),
        options: [...options.map(([, name]) => name), tr('Cancel')],
        cancelButtonIndex: options.length,
      },
      (i) => {
        if (i < options.length && options[i][0] !== current) s.setDayType(k, options[i][0]);
      },
    );
  };
  const icon =
    current === 'travel' ? 'airplane' : current === 'shampoo' || current === 'both' ? 'drop.fill' : 'sun.max.fill';
  return (
    <Pressable onPress={open} accessibilityRole="button" accessibilityLabel={tr('Type of day: {label}. Change', { label })}>
      <Pill tone="chip" icon={<Icon name={icon} size={11} color={current === 'normal' ? colors.muted : colors.health} />}>
        {`${label} ▾`}
      </Pill>
    </Pressable>
  );
}
