import * as Haptics from 'expo-haptics';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { useStore } from '@/data/store';
import { locale, tr } from '@/i18n';
import { addDays, parseKey } from '@/logic/dates';
import { dayInfo } from '@/logic/scoring';
import { colors, font } from '@/theme/tokens';

const R = 9;
const C = 2 * Math.PI * R;

/** A tiny ring for how much of a day was done. */
function DayRing({ p, on, future }: { p: number; on: boolean; future: boolean }) {
  const track = on ? colors.onInkDim : colors.fill;
  const fill = on ? colors.onInk : colors.text;
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24">
      <Circle cx={12} cy={12} r={R} fill="none" stroke={track} strokeWidth={3} />
      {!future && p > 0 ? (
        <Circle
          cx={12}
          cy={12}
          r={R}
          fill="none"
          stroke={p >= 1 ? colors.sage : fill}
          strokeWidth={3}
          strokeLinecap="round"
          strokeDasharray={C}
          strokeDashoffset={C * (1 - Math.min(1, p))}
          transform="rotate(-90 12 12)"
        />
      ) : null}
    </Svg>
  );
}

/**
 * This week, Monday to Sunday, as seven small tiles with a ring each. Today is the black tile; tap
 * another past day to look at it (Back to today returns).
 */
export function WeekTiles({ k, today, onPick }: { k: string; today: string; onPick: (d: string) => void }) {
  const s = useStore()!;
  const mon = addDays(today, -((parseKey(today).getDay() + 6) % 7));
  const days = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const d = addDays(mon, i);
        const before = d < s.config.startedAt;
        const p = d > today || before ? 0 : dayInfo(d, s.config, s.steps, s.days[d], today).p;
        return { d, p, future: d > today, before };
      }),
    [mon, today, s.config, s.steps, s.days],
  );
  return (
    <View style={styles.row}>
      {days.map(({ d, p, future, before }) => {
        const isToday = d === today;
        const picked = d === k && !isToday;
        const date = parseKey(d);
        const label = date.toLocaleDateString(locale(), { weekday: 'short' });
        return (
          <Pressable
            key={d}
            disabled={future || before}
            onPress={() => {
              Haptics.selectionAsync();
              onPick(d);
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: d === k, disabled: future || before }}
            accessibilityLabel={`${date.toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long' })}${future ? '' : `, ${tr('{p}% done', { p: Math.round(p * 100) })}`}`}
            style={({ pressed }) => [
              styles.tile,
              isToday && styles.today,
              picked && styles.picked,
              (future || before) && { opacity: 0.45 },
              pressed && { transform: [{ scale: 0.95 }] },
            ]}>
            <Text style={[styles.label, isToday && styles.labelToday]} numberOfLines={1}>
              {label}
            </Text>
            <DayRing p={p} on={isToday} future={future} />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 6 },
  tile: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: 16,
    borderCurve: 'continuous',
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  today: { backgroundColor: colors.ink },
  picked: { borderColor: colors.ink },
  label: { ...font.semibold, fontSize: 12, color: colors.dim },
  labelToday: { ...font.bold, color: colors.onInk },
});
