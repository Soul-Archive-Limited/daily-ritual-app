import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';

import { tr, tn } from '@/i18n';
import type { DayInfo, Streak } from '@/logic/scoring';
import { AURA, colors, font } from '@/theme/tokens';

const ACircle = Animated.createAnimatedComponent(Circle);
const R = 62;
const C = 2 * Math.PI * R;

/**
 * Today's share as a big aura ring with the streak beside it: the first card of the iPad side
 * column (the phone shows the same in the week tiles). The ring fills in when it appears.
 */
export function TodayRing({ info, streak }: { info: DayInfo; streak: Streak }) {
  const reduce = useReducedMotion();
  const p = Math.min(1, info.p);
  const v = useSharedValue(reduce ? p : 0);
  useEffect(() => {
    v.set(reduce ? p : withTiming(p, { duration: 400, easing: Easing.out(Easing.cubic) }));
  }, [p, reduce, v]);
  const arc = useAnimatedProps(() => ({ strokeDashoffset: C * (1 - v.get()) }));
  const need = Math.max(1, Math.ceil(info.total * 0.8 - info.n));
  return (
    <View style={styles.card}>
      <View style={styles.ring}>
        <Svg width={140} height={140} viewBox="0 0 140 140">
          <Defs>
            <LinearGradient id="today-ring" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={AURA[0]} />
              <Stop offset="0.5" stopColor={AURA[1]} />
              <Stop offset="1" stopColor={AURA[2]} />
            </LinearGradient>
          </Defs>
          <Circle cx={70} cy={70} r={R} fill="none" stroke={colors.fill} strokeWidth={12} />
          <ACircle
            cx={70}
            cy={70}
            r={R}
            fill="none"
            stroke="url(#today-ring)"
            strokeWidth={12}
            strokeLinecap="round"
            strokeDasharray={C}
            animatedProps={arc}
            transform="rotate(-90 70 70)"
          />
        </Svg>
        <View style={styles.center} pointerEvents="none">
          <Text style={styles.pct}>{Math.round(p * 100)}%</Text>
          <Text style={styles.of}>{tr('of today')}</Text>
        </View>
      </View>
      <View style={styles.text}>
        <Text style={styles.title}>
          {streak.cur ? tn(streak.cur, '{n}-day streak', '{n}-day streak') : tr('Start a streak')}
        </Text>
        <Text style={styles.sub}>
          {info.p >= 0.8 ? tr('Today counts.') : tn(need, '{n} more step and today counts.', '{n} more steps and today counts.')}
        </Text>
        {streak.best > streak.cur ? <Text style={styles.sub}>{tr('Best {n} days', { n: streak.best })}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    padding: 18,
    borderRadius: 28,
    borderCurve: 'continuous',
    backgroundColor: colors.card,
  },
  ring: { width: 140, height: 140 },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  pct: { ...font.semibold, fontSize: 34, letterSpacing: -1, color: colors.text, fontVariant: ['tabular-nums'] },
  of: { ...font.semibold, fontSize: 12, color: colors.dim },
  text: { flex: 1, gap: 6 },
  title: { ...font.bold, fontSize: 15, color: colors.text },
  sub: { ...font.medium, fontSize: 14, color: colors.dim },
});
