import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { tr } from '@/i18n';
import { dayPart, greetingParts, randomGreeting, type DayPart } from '@/logic/greetings';
import { AURA, colors, font, usePalette } from '@/theme/tokens';

import { markIntroDone } from './introSignal';

const ease = Easing.bezier(0.2, 0.8, 0.2, 1);

/** One photo per time of day, the same ones the routines use. */
const PHOTO: Record<DayPart, number> = {
  morning: require('../../assets/images/rituals/am-full.jpg'),
  afternoon: require('../../assets/images/rituals/health.jpg'),
  evening: require('../../assets/images/rituals/pm-full.jpg'),
  night: require('../../assets/images/rituals/pm-full.jpg'),
};

export type CoverFacts = { rituals: number; steps: number; streak: number };

type Anim = { photo?: object; mark?: object; words?: object; facts?: object };

/**
 * The opening screen, and the cover the app switcher shows: a photo for the time of day that fades
 * into the theme's own page colour, the aura ring with the app name, a greeting for the hour and, when
 * known, today's plan. The words sit on plain page colour, so they read in every theme.
 */
export function AuraCover({
  pair,
  name,
  facts,
  anim = {},
}: {
  pair: readonly [string, string];
  name?: string;
  facts?: CoverFacts;
  anim?: Anim;
}) {
  const insets = useSafeAreaInsets();
  const p = usePalette();
  const [before, who, after] = greetingParts(pair[0], name);
  const part = dayPart();
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: p.bg }]}>
      <Animated.View style={[styles.photo, anim.photo]}>
        <Image source={PHOTO[part]} style={StyleSheet.absoluteFill} contentFit="cover" />
        <LinearGradient
          colors={[`${p.bg}00`, `${p.bg}00`, `${p.bg}C0`, p.bg]}
          locations={[0, 0.45, 0.75, 0.94]}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + 40 }]}>
        <Animated.View style={[styles.brand, anim.mark]}>
          <View style={styles.ring}>
            <LinearGradient colors={AURA} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
            <View style={[styles.hole, { backgroundColor: p.bg }]} />
          </View>
          <Text style={styles.app}>{tr('Daily Ritual')}</Text>
        </Animated.View>

        <Animated.View style={anim.words}>
          <Text style={styles.big}>
            {before}
            {who ? <Text style={styles.bold}>{who}</Text> : null}
            {after}
          </Text>
          <Text style={styles.small}>{pair[1]}</Text>
        </Animated.View>

        {facts && facts.steps ? (
          <Animated.View style={[styles.facts, anim.facts]}>
            <View style={styles.fact}>
              <Text style={styles.factText}>
                {facts.rituals > 1
                  ? tr('{rituals} rituals · {steps} steps today', { rituals: facts.rituals, steps: facts.steps })
                  : tr('{steps} steps today', { steps: facts.steps })}
              </Text>
            </View>
            {facts.streak > 1 ? (
              <View style={styles.fact}>
                <Text style={styles.factText}>{tr('{n}-day streak', { n: facts.streak })}</Text>
              </View>
            ) : null}
          </Animated.View>
        ) : null}
      </View>
    </View>
  );
}

/**
 * Carries on from the launch screen: the photo drifts in, the ring and name appear, the greeting and
 * today's plan rise in under it, then it all fades into Today. About 1.6 s; skipped with Reduce Motion.
 */
export function Intro({
  start,
  name,
  facts,
  onDone,
}: {
  start: boolean;
  name?: string;
  facts?: CoverFacts;
  onDone: () => void;
}) {
  const reduce = useReducedMotion();
  const [pair] = useState(() => randomGreeting());
  const photo = useSharedValue(0);
  const mark = useSharedValue(0);
  const words = useSharedValue(0);
  const more = useSharedValue(0);
  const out = useSharedValue(0);

  useEffect(() => {
    if (!start) return;
    const finish = () => {
      markIntroDone();
      onDone();
    };
    if (reduce) {
      finish();
      return;
    }
    photo.value = withTiming(1, { duration: 900, easing: ease });
    mark.value = withDelay(120, withTiming(1, { duration: 420, easing: ease }));
    words.value = withDelay(260, withTiming(1, { duration: 480, easing: ease }));
    more.value = withDelay(480, withTiming(1, { duration: 420, easing: ease }));
    out.value = withDelay(
      1250,
      withTiming(1, { duration: 340, easing: ease }, (ok) => {
        if (ok) scheduleOnRN(finish);
      }),
    );
  }, [start, reduce, photo, mark, words, more, out, onDone]);

  const whole = useAnimatedStyle(() => ({ opacity: 1 - out.value }));
  const photoSt = useAnimatedStyle(() => ({
    opacity: photo.value,
    transform: [{ scale: 1.08 - 0.08 * photo.value + 0.04 * out.value }],
  }));
  const rise = (v: { value: number }, d: number) => {
    'worklet';
    return {
      opacity: v.value,
      transform: [{ translateY: d * (1 - v.value) - 14 * out.value }],
    };
  };
  const markSt = useAnimatedStyle(() => rise(mark, 10));
  const wordsSt = useAnimatedStyle(() => rise(words, 18));
  const moreSt = useAnimatedStyle(() => rise(more, 18));

  if (reduce && start) return null;
  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.wrap, whole]} pointerEvents="none">
      <AuraCover
        pair={pair}
        name={name}
        facts={facts}
        anim={{ photo: photoSt, mark: markSt, words: wordsSt, facts: moreSt }}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: colors.bg, zIndex: 100 },
  photo: { position: 'absolute', top: 0, left: 0, right: 0, height: '68%' },
  bottom: { flex: 1, justifyContent: 'flex-end', paddingHorizontal: 28, gap: 18 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  ring: { width: 26, height: 26, borderRadius: 13, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  hole: { width: 14, height: 14, borderRadius: 7 },
  app: { ...font.semibold, fontSize: 13, letterSpacing: 2.6, textTransform: 'uppercase', color: colors.muted },
  big: { ...font.light, fontSize: 42, lineHeight: 48, letterSpacing: -1.4, color: colors.text },
  bold: { ...font.semibold },
  small: { ...font.medium, fontSize: 18, lineHeight: 24, color: colors.muted, marginTop: 8 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  fact: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: colors.fill },
  factText: { ...font.semibold, fontSize: 13.5, color: colors.text },
});
