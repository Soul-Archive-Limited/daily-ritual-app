import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { GrowBar } from '@/components/glow/GrowBar';
import { SlideToConfirm } from '@/components/glow/SlideToConfirm';
import { StepPhoto } from '@/components/glow/StepPhoto';
import { todayKey } from '@/logic/dates';
import { tr } from '@/i18n';
import { nextUp, type DayInfo } from '@/logic/scoring';
import { stepSeconds } from '@/logic/timer';
import { colors, font, SLOTS } from '@/theme/tokens';

/** Rough minutes left in a routine: a step's own time when its note says, else a minute. */
function minutesLeft(info: DayInfo, slot: string) {
  const secs = info.exp
    .filter((x) => x.slot === slot && x.type !== 'water' && !info.done[x.id])
    .reduce((a, x) => a + (stepSeconds(x.note) ?? 60), 0);
  return Math.max(1, Math.round(secs / 60));
}

/**
 * The routine that's up next, as one card: how far along it is, about how long is left, and
 * Continue, which opens the guided routine one step at a time. Steps are ticked there or in the list.
 */
export function UpNext({ info, isToday }: { k: string; info: DayInfo; isToday: boolean }) {
  const nu = isToday ? nextUp(info) : null;
  const slot = nu ? SLOTS.find((z) => z.id === nu.slot)! : null;
  // Nothing left (or a past day): the rituals list below says how the day went.
  if (!nu || !slot) return null;

  const z = info.slot[slot.id];
  const started = z.d > 0;
  const go = () => {
    Haptics.selectionAsync();
    router.push({ pathname: '/guide', params: { slot: slot.id } });
  };
  return (
    <View style={styles.card}>
      <Pressable
        onPress={go}
        accessibilityRole="button"
        accessibilityLabel={`${tr('Up next')}: ${tr(slot.name)}. ${tr('{d} of {n} done', { d: z.d, n: z.n })}`}
        accessibilityHint={tr('Opens the routine step by step')}
        style={({ pressed }) => [styles.top, pressed && { opacity: 0.85 }]}>
        <View style={styles.text}>
          <Text style={styles.label}>{tr('Up next').toUpperCase()}</Text>
          <Text style={styles.name} numberOfLines={2}>
            {tr(slot.name)}
          </Text>
          <Text style={styles.sub} numberOfLines={2}>
            {tr('{d} of {n} steps · about {m} min left', { d: z.d, n: z.n, m: minutesLeft(info, slot.id) })}
          </Text>
          <GrowBar p={z.n ? z.d / z.n : 0} style={{ marginTop: 8 }} />
        </View>
        <StepPhoto step={nu.step} day={todayKey()} size={104} height={124} radius={20} among={info.exp} />
      </Pressable>
      {/* Slide to begin: a small, satisfying start instead of a plain button. */}
      <SlideToConfirm
        label={started ? tr('Slide to continue') : tr('Slide to start {name}', { name: tr(slot.name) })}
        icon="arrow.right"
        onConfirm={go}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 14,
    padding: 14,
    borderRadius: 28,
    borderCurve: 'continuous',
    backgroundColor: colors.card,
    boxShadow: '0 14px 32px -18px rgba(22,20,26,0.22)',
  },
  top: { flexDirection: 'row', gap: 14 },
  text: { flex: 1, minWidth: 0, gap: 6, paddingTop: 4, paddingStart: 4 },
  label: { ...font.bold, fontSize: 12, letterSpacing: 0.7, color: colors.rose },
  name: { ...font.semibold, fontSize: 23, lineHeight: 26, letterSpacing: -0.5, color: colors.text },
  sub: { ...font.medium, fontSize: 14, color: colors.muted },
});
