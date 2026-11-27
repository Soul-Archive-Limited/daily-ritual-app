import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { AURA, colors } from '@/theme/tokens';

/**
 * The progress bar of the new look: the aura gradient (only ever used for progress) on a soft track.
 * It grows in when it first appears and glides to a new value after a tick, both under 400 ms.
 */
export function GrowBar({
  p,
  height = 6,
  tint = AURA,
  style,
}: {
  p: number;
  height?: number;
  tint?: readonly [string, string, ...string[]];
  style?: StyleProp<ViewStyle>;
}) {
  const reduce = useReducedMotion();
  // A sliver always shows, so an empty bar still reads as "a bar that will fill".
  const target = Math.max(0.03, Math.min(1, p));
  const w = useSharedValue(reduce ? target : 0);
  useEffect(() => {
    w.set(reduce ? target : withTiming(target, { duration: 380, easing: Easing.out(Easing.cubic) }));
  }, [target, reduce, w]);
  const fill = useAnimatedStyle(() => ({ width: `${w.get() * 100}%` }));
  return (
    <View style={[styles.track, { height, borderRadius: height / 2 }, style]}>
      <Animated.View style={[{ height, borderRadius: height / 2, overflow: 'hidden' }, fill]}>
        <LinearGradient colors={tint} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  track: { backgroundColor: colors.fill, overflow: 'hidden' },
});
