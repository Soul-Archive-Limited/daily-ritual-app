import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';

import { Lune } from '@/components/Lune';
import { Button } from '@/components/ui';
import { tr } from '@/i18n';
import { AURA, colors, font } from '@/theme/tokens';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const R = 46;
const C = 2 * Math.PI * R;

/**
 * Between setup questions: Lune reacts to what was just answered, in a few personal words, and the
 * ring shows how far along setup is. Tap anywhere or "Keep going" for the next, deeper question.
 */
export function Moment({
  title,
  lines,
  done,
  of,
  onNext,
}: {
  title: string;
  lines: string[];
  done: number;
  of: number;
  onNext: () => void;
}) {
  const insets = useSafeAreaInsets();
  const p = useSharedValue(Math.max(0, done - 1) / of);
  useEffect(() => {
    p.set(withTiming(done / of, { duration: 700 }));
  }, [p, done, of]);
  const arc = useAnimatedProps(() => ({ strokeDashoffset: C * (1 - p.get()) }));

  return (
    <Animated.View entering={FadeIn.duration(220)} exiting={FadeOut.duration(180)} style={[StyleSheet.absoluteFill, styles.wrap]}>
      <Pressable style={[styles.body, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 20 }]} onPress={onNext}>
        <View style={styles.center}>
          <View style={styles.ringBox}>
            <Svg width={112} height={112} viewBox="0 0 112 112" style={StyleSheet.absoluteFill}>
              <Circle cx={56} cy={56} r={R} stroke={colors.line2 as string} strokeWidth={6} fill="none" />
              <AnimatedCircle
                cx={56}
                cy={56}
                r={R}
                stroke={AURA[1]}
                strokeWidth={6}
                strokeLinecap="round"
                fill="none"
                strokeDasharray={`${C} ${C}`}
                animatedProps={arc}
                transform="rotate(-90 56 56)"
              />
            </Svg>
            <Lune mood="happy" size={64} />
          </View>
          <Animated.Text entering={FadeInDown.duration(380).delay(120)} style={styles.step}>
            {tr('{done} of {of} done', { done, of })}
          </Animated.Text>
          <Animated.Text entering={FadeInDown.duration(380).delay(200)} style={styles.title}>
            {title}
          </Animated.Text>
          {lines.map((l, i) => (
            <Animated.Text key={i} entering={FadeInDown.duration(380).delay(300 + i * 120)} style={styles.line}>
              {l}
            </Animated.Text>
          ))}
        </View>
        <Animated.View entering={FadeInDown.duration(380).delay(500)}>
          <Button label={tr('Keep going')} onPress={onNext} />
        </Animated.View>
      </Pressable>
      <LinearGradient
        colors={[`${AURA[0]}26`, `${AURA[2]}00`]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 0.6 }}
        style={[StyleSheet.absoluteFill, { zIndex: -1 }]}
        pointerEvents="none"
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: colors.bg, zIndex: 20 },
  body: { flex: 1, paddingHorizontal: 24, justifyContent: 'space-between', maxWidth: 600, width: '100%', alignSelf: 'center' },
  center: { flex: 1, justifyContent: 'center', gap: 12 },
  ringBox: { width: 112, height: 112, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  step: { ...font.semibold, fontSize: 12.5, letterSpacing: 1.2, textTransform: 'uppercase', color: colors.dim },
  title: { ...font.light, fontSize: 34, lineHeight: 40, letterSpacing: -1, color: colors.text },
  line: { ...font.regular, fontSize: 17, lineHeight: 24, color: colors.muted },
});
