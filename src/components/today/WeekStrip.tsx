import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
} from 'react-native';

import { useStore } from '@/data/store';
import { addDays, diffDays, parseKey, todayKey } from '@/logic/dates';
import { dayInfo } from '@/logic/scoring';
import { AURA, colors, font, usePalette } from '@/theme/tokens';
import { isRTL, locale, tr } from '@/i18n';

/** Width of one day on the dial. */
const STEP = 58;
/** Longest the dial reaches back. */
const MAX_DAYS = 120;
// One-letter weekdays in the app's language, Sunday first (7 January 2024 was a Sunday).
const LETTER = Array.from({ length: 7 }, (_, i) =>
  new Date(2024, 0, 7 + i).toLocaleDateString(locale(), { weekday: 'narrow' }).toUpperCase(),
);
const DIAL_H = 96;
/** Height when resting: just the dates. The tick ruler slides out underneath while you drag. */
const REST_H = 62;

/**
 * The date bar at the top of Today. At rest it is a row of dates; start dragging and it opens into a tick
 * ruler, like a measuring instrument, with a light tick for each day passed. Let go and the day under the
 * centre marker opens and the ruler folds away again. Each day's tick grows with how much was done and
 * turns aura-coloured once the day counted (80%).
 */
export function WeekStrip({ k, onPick }: { k: string; onPick: (k: string) => void }) {
  const s = useStore()!;
  const pal = usePalette();
  const t = todayKey();
  const [w, setW] = useState(0);
  const scroller = useRef<ScrollViewInstance>(null);
  const lastIdx = useRef(-1);
  const reduce = useReducedMotion();
  const open = useSharedValue(0);
  const ease = Easing.bezier(0.2, 0.8, 0.2, 1);
  const expand = () => {
    open.set(withTiming(1, { duration: reduce ? 0 : 220, easing: ease }));
  };
  const fold = () => {
    open.set(withDelay(700, withTiming(0, { duration: reduce ? 0 : 320, easing: ease })));
  };
  const dialSt = useAnimatedStyle(() => ({ height: REST_H + (DIAL_H - REST_H) * open.value }));
  const tickSt = useAnimatedStyle(() => ({ opacity: open.value, transform: [{ translateY: 10 * (1 - open.value) }] }));

  // Back to the setup day, and always at least a week so the bar can be dragged from day one.
  const from = s.config.startedAt < addDays(t, -6) ? s.config.startedAt : addDays(t, -6);
  const start = diffDays(from, t) > MAX_DAYS ? addDays(t, -MAX_DAYS) : from;
  const n = diffDays(start, t) + 1;
  const keys = Array.from({ length: n }, (_, i) => addDays(start, i));
  const idx = Math.max(0, Math.min(n - 1, diffDays(start, k)));
  // Right to left (Arabic), today sits on the left and the past runs off to the right. The scroller itself
  // stays left-to-right so its offsets mean the same thing; only the order of the days turns round.
  const rtl = isRTL();
  const at = (i: number) => (rtl ? n - 1 - i : i);
  const shown = rtl ? [...keys].reverse() : keys;
  // The dial runs edge to edge (16 pt past the page padding on each side).
  const pad = Math.max(0, (w + 32 - STEP) / 2);

  // Follow the picked day (first layout, "Back to today", a day picked elsewhere).
  useEffect(() => {
    if (!w) return;
    lastIdx.current = idx;
    scroller.current?.scrollTo({ x: at(idx) * STEP, animated: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx, w]);

  const centred = (e: NativeSyntheticEvent<NativeScrollEvent>) =>
    at(Math.max(0, Math.min(n - 1, Math.round(e.nativeEvent.contentOffset.x / STEP))));

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = centred(e);
    if (i !== lastIdx.current) {
      lastIdx.current = i;
      Haptics.selectionAsync();
    }
  };
  const settle = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    fold();
    const d = keys[centred(e)];
    if (d && d !== k) onPick(d);
  };

  const sel = parseKey(k);
  const label =
    k === t ? 'Today' : k === addDays(t, -1) ? 'Yesterday' : sel.toLocaleDateString(locale(), { weekday: 'long' });

  return (
    <View onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)}>
      <View style={styles.head}>
        <Text style={styles.title}>
          {tr(label)}
          <Text style={styles.date}> · {sel.toLocaleDateString(locale(), { day: 'numeric', month: 'long' })}</Text>
        </Text>
        {k !== t ? (
          <Pressable onPress={() => onPick(t)} accessibilityRole="button" hitSlop={8} style={styles.todayBtn}>
            <Text style={styles.todayText}>{tr('Back to today')}</Text>
          </Pressable>
        ) : null}
      </View>

      <Animated.View
        style={[styles.dial, { direction: 'ltr' }, dialSt]}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={tr('Day')}
        accessibilityValue={{
          text: sel.toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long' }),
        }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => {
          const j = idx + (e.nativeEvent.actionName === 'increment' ? 1 : -1);
          if (j >= 0 && j < n) onPick(keys[j]);
        }}>
        {w ? (
          <ScrollView
            ref={scroller}
            horizontal
            showsHorizontalScrollIndicator={false}
            snapToInterval={STEP}
            decelerationRate="fast"
            contentOffset={{ x: at(idx) * STEP, y: 0 }}
            contentContainerStyle={{ paddingHorizontal: pad }}
            scrollEventThrottle={16}
            onScrollBeginDrag={expand}
            onScroll={onScroll}
            onMomentumScrollEnd={settle}
            onScrollEndDrag={(e) => {
              // A slow drag that stops exactly on a day doesn't send a momentum end.
              if (Math.abs(e.nativeEvent.velocity?.x ?? 0) < 0.05) settle(e);
            }}>
            {shown.map((d) => {
              const p = dayInfo(d, s.config, s.steps, s.days[d], t).p;
              const date = parseKey(d);
              const on = d === keys[idx];
              const firstOfMonth = date.getDate() === 1;
              return (
                <Pressable key={d} onPress={() => onPick(d)} style={styles.day}>
                  <Text style={[styles.letter, on && styles.on]}>
                    {firstOfMonth ? date.toLocaleDateString(locale(), { month: 'short' }) : LETTER[date.getDay()]}
                  </Text>
                  <Text style={[styles.num, on && styles.numOn]}>{date.getDate()}</Text>
                  <Animated.View style={[styles.ticks, tickSt]}>
                    {/* Minor ticks between days, one major tick for the day itself. */}
                    <View style={[styles.minor, { left: 5 }]} />
                    <View style={[styles.minor, { left: 17 }]} />
                    <View style={[styles.major, { height: 8 + 20 * Math.min(1, p) }]}>
                      {p >= 0.8 ? (
                        <LinearGradient colors={[AURA[2], AURA[1], AURA[0]]} style={StyleSheet.absoluteFill} />
                      ) : null}
                    </View>
                    <View style={[styles.minor, { right: 17 }]} />
                    <View style={[styles.minor, { right: 5 }]} />
                  </Animated.View>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : (
          <View style={{ height: REST_H }} />
        )}
        {/* Soft fade at both ends, and the centre marker. */}
        <LinearGradient
          colors={[pal.bg, `${pal.bg}00`]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={[styles.fade, { left: 0 }]}
          pointerEvents="none"
        />
        <LinearGradient
          colors={[`${pal.bg}00`, pal.bg]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={[styles.fade, { right: 0 }]}
          pointerEvents="none"
        />
        <View style={styles.marker} pointerEvents="none">
          <View style={styles.markerPill} />
          <View style={styles.markerDot} />
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  title: { ...font.semibold, fontSize: 15, color: colors.text },
  date: { ...font.regular, color: colors.muted },
  todayBtn: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 999, backgroundColor: colors.card },
  todayText: { ...font.semibold, fontSize: 12.5, color: colors.rose },
  dial: { height: REST_H, marginHorizontal: -16, overflow: 'hidden' },
  day: { width: STEP, height: DIAL_H, alignItems: 'center', paddingTop: 10 },
  letter: { ...font.medium, fontSize: 11, color: colors.dim, letterSpacing: 0.4 },
  on: { color: colors.text },
  num: { ...font.light, fontSize: 18, lineHeight: 24, color: colors.muted, fontVariant: ['tabular-nums'] },
  numOn: { ...font.bold, color: colors.text },
  ticks: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 12,
    height: 30,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  minor: { position: 'absolute', bottom: 0, width: 1.2, height: 7, borderRadius: 1, backgroundColor: colors.line2 },
  major: { width: 3, borderRadius: 2, backgroundColor: colors.dim, overflow: 'hidden' },
  fade: { position: 'absolute', top: 0, bottom: 0, width: 64 },
  marker: { position: 'absolute', left: 0, right: 0, top: 2, bottom: 6, alignItems: 'center' },
  markerPill: { width: STEP - 6, flex: 1, borderRadius: 26, borderWidth: 1.5, borderColor: colors.ink },
  markerDot: { position: 'absolute', bottom: 0, width: 6, height: 6, borderRadius: 3, backgroundColor: colors.rose },
});
