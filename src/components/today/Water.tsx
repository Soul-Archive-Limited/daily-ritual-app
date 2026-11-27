import * as Haptics from 'expo-haptics';
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { PanResponder, Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { ClipPath, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { Icon } from '@/components/bits';
import { Card } from '@/components/ui';
import { useStore } from '@/data/store';
import type { DayStep } from '@/logic/scoring';
import { colors, font } from '@/theme/tokens';
import { tr } from '@/i18n';

const AnimatedPath = Animated.createAnimatedComponent(Path);

export const litres = (ml: number) => `${(ml / 1000).toFixed(ml % 1000 === 0 ? 0 : 1).replace(/\.0$/, '')}`;

/* ---------- The body ---------- */

const W = 120;
const H = 240;

/** Smooth closed curve through points (Catmull-Rom to Bézier). */
function smooth(pts: [number, number][]) {
  const n = pts.length;
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0]} ${p2[1]}`;
  }
  return `${d}Z`;
}

// Right half of a standing figure, from the top of the head round the arm and down the leg to the
// crotch; mirrored for the left. Real proportions: about eight heads tall, arms hanging a little apart.
const HALF: [number, number][] = [
  [60, 3],
  [66.5, 4.6],
  [70.4, 10.5],
  [71, 18],
  [70, 25.5],
  [67.6, 30.6],
  [65.2, 34],
  [65.4, 40.6],
  [71, 44.4],
  [80.5, 47.2],
  [87.5, 50.2],
  [91.6, 55.6],
  [93.2, 64],
  [94.8, 76],
  [96.8, 90],
  [98.8, 104],
  [100.6, 118],
  [101.8, 128],
  [102.2, 136],
  [100.8, 143.4],
  [97.8, 146.2],
  [95.2, 142.6],
  [94.6, 133],
  [92.8, 119],
  [90.4, 104],
  [88.2, 90],
  [86.4, 78],
  [84.4, 70],
  [83, 82],
  [80.4, 94],
  [78.2, 104],
  [79.2, 113],
  [81.8, 122],
  [83, 132],
  [82.4, 146],
  [80, 162],
  [77.6, 175],
  [77.4, 186],
  [77.6, 198],
  [76, 212],
  [72.6, 224],
  [72.4, 229],
  [75.6, 233.4],
  [74.4, 236],
  [64.8, 236],
  [63.2, 231],
  [63.4, 224],
  [64, 212],
  [65, 199],
  [64.4, 186],
  [64.2, 176],
  [64, 162],
  [62.8, 146],
  [61.4, 136],
  [60, 132.5],
];
const BODY = smooth([
  ...HALF,
  ...[...HALF]
    .reverse()
    .slice(1, -1)
    .map(([x, y]) => [W - x, y] as [number, number]),
]);

/** Red → amber → green as today's water fills toward the goal, like a battery. */
function waterTint(f: number) {
  if (f >= 1) return { a: '#8BE3AE', b: '#46B37A', word: tr('Glowing') };
  if (f >= 0.5) return { a: '#FFE08A', b: '#E5B23F', word: tr('Getting there') };
  return { a: '#FFC1B5', b: '#F07F6E', word: tr('Thirsty') };
}

/** A wave along the water line, as an SVG path (runs on the UI thread). */
function wavePath(level: number, phase: number, shift: number, amp: number) {
  'worklet';
  const y = 8 + (1 - level) * (H - 8);
  const t = phase * Math.PI * 2 + shift;
  let d = `M0 ${H}L0 ${y.toFixed(1)}`;
  for (let x = 0; x <= W; x += 6) d += `L${x} ${(y + Math.sin(x / 14 + t) * amp).toFixed(1)}`;
  return `${d}L${W} ${H}Z`;
}

/** Two drifting waves at the water line. */
function Waves({ level, phase }: { level: SharedValue<number>; phase: SharedValue<number> }) {
  const back = useAnimatedProps(() => ({ d: wavePath(level.value, phase.value, 1.6, 3.5) }));
  const front = useAnimatedProps(() => ({ d: wavePath(level.value, phase.value, 0, 4.5) }));
  return (
    <>
      <AnimatedPath animatedProps={back} fill="#7FD3EA" opacity={0.55} />
      <AnimatedPath animatedProps={front} fill="url(#water)" />
    </>
  );
}

function Body({ p, onTap }: { p: number; onTap: () => void }) {
  const reduce = useReducedMotion();
  const level = useSharedValue(p);
  const phase = useSharedValue(0);
  const squish = useSharedValue(1);
  const tint = waterTint(p);

  useEffect(() => {
    level.value = withTiming(p, { duration: reduce ? 0 : 1100, easing: Easing.out(Easing.cubic) });
  }, [p, reduce, level]);
  useEffect(() => {
    if (reduce) return;
    phase.value = withRepeat(withTiming(1, { duration: 2400, easing: Easing.linear }), -1, false);
  }, [reduce, phase]);

  const press = useAnimatedStyle(() => ({ transform: [{ scale: squish.value }] }));

  return (
    <Pressable
      onPress={() => {
        if (!reduce) squish.set(withSequence(withTiming(0.94, { duration: 90 }), withSpring(1, { damping: 8 })));
        onTap();
      }}
      accessibilityRole="button"
      accessibilityLabel={tr('Add a glass of water, 250 ml')}
      hitSlop={6}>
      <Animated.View style={press}>
        <Svg width={W * 0.78} height={H * 0.78} viewBox={`0 0 ${W} ${H}`}>
          <Defs>
            <ClipPath id="body">
              <Path d={BODY} />
            </ClipPath>
            <LinearGradient id="skin" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={tint.a} stopOpacity={0.55} />
              <Stop offset="1" stopColor={tint.b} stopOpacity={0.55} />
            </LinearGradient>
            {/* Light from the left, a little shade on the right, so the figure reads as rounded. */}
            <LinearGradient id="shade" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0.18" stopColor="#FFFFFF" stopOpacity={0.3} />
              <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity={0} />
              <Stop offset="0.85" stopColor="#000000" stopOpacity={0.08} />
            </LinearGradient>
            <LinearGradient id="water" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#8FE3F5" />
              <Stop offset="1" stopColor="#2F8FD0" />
            </LinearGradient>
          </Defs>
          <G clipPath="url(#body)">
            <Rect width={W} height={H} fill="url(#skin)" />
            <Waves level={level} phase={phase} />
            <Rect width={W} height={H} fill="url(#shade)" />
          </G>
          <Path d={BODY} fill="none" stroke={tint.b} strokeWidth={1.6} strokeLinejoin="round" />
        </Svg>
      </Animated.View>
    </Pressable>
  );
}

/* ---------- Slider ---------- */

type Latest = {
  max: number;
  step: number;
  disabled?: boolean;
  onChange: (v: number) => void;
  onEnd: (v: number) => void;
};

function makeSlider(
  width: SharedValue<number>,
  x: SharedValue<number>,
  last: SharedValue<number>,
  latest: RefObject<Latest>,
) {
  const move = (px: number) => {
    const { max, step, onChange } = latest.current;
    const w = width.get() || 1;
    const v = Math.round((Math.max(0, Math.min(1, px / w)) * max) / step) * step;
    x.set((v / max) * w);
    if (v !== last.get()) {
      last.set(v);
      onChange(v);
      if (v % 500 === 0) Haptics.selectionAsync();
    }
  };
  return PanResponder.create({
    onStartShouldSetPanResponder: () => !latest.current.disabled,
    onMoveShouldSetPanResponderCapture: (_, g) => !latest.current.disabled && Math.abs(g.dx) > Math.abs(g.dy),
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => move(e.nativeEvent.locationX),
    onPanResponderMove: (e) => move(e.nativeEvent.locationX),
    onPanResponderRelease: () => latest.current.onEnd(last.get()),
    onPanResponderTerminate: () => latest.current.onEnd(last.get()),
  });
}

/** Drag or tap the track; snaps to `step`. */
function Slider(props: Latest & { value: number }) {
  const { value, max, step } = props;
  const width = useSharedValue(0);
  const x = useSharedValue(0);
  const last = useSharedValue(value);
  const latest = useRef<Latest>(props);
  useLayoutEffect(() => {
    latest.current = props;
  });
  useEffect(() => {
    if (width.get()) x.set((value / max) * width.get());
    last.set(value);
  }, [value, max, width, x, last]);

  // makeSlider only reads `latest` inside touch handlers, never during render.
  // eslint-disable-next-line react-hooks/refs
  const [pan] = useState(() => makeSlider(width, x, last, latest));

  const onLayout = (e: LayoutChangeEvent) => {
    width.set(e.nativeEvent.layout.width);
    x.set((value / max) * e.nativeEvent.layout.width);
  };
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: x.value - 13 }] }));
  const track = useAnimatedStyle(() => ({ width: x.value }));

  return (
    <View
      style={styles.slider}
      onLayout={onLayout}
      {...pan.panHandlers}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={tr('Water drunk today')}
      accessibilityValue={{ text: `${litres(value)} litres` }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) =>
        props.onEnd(Math.max(0, Math.min(max, value + (e.nativeEvent.actionName === 'increment' ? step : -step))))
      }>
      <View style={styles.rail} pointerEvents="none">
        <Animated.View style={[styles.railOn, track]} />
      </View>
      <Animated.View style={[styles.thumb, thumb, props.disabled && { opacity: 0.4 }]} pointerEvents="none" />
    </View>
  );
}

function Chip({
  label,
  onPress,
  disabled,
  a11y,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  a11y?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y ?? tr('Add {replace}', { replace: label.replace('+', '') })}
      disabled={disabled}
      onPress={onPress}
      // 34 pt chips, 44 pt to the finger
      hitSlop={{ top: 5, bottom: 5, left: 2, right: 2 }}
      style={({ pressed }) => [
        styles.chip,
        pressed && { transform: [{ scale: 0.95 }], backgroundColor: colors.healthSoft },
        disabled && { opacity: 0.35 },
      ]}>
      <Text style={styles.chipText}>{tr(label)}</Text>
    </Pressable>
  );
}

/**
 * Water as a body that fills from the feet up, with moving water. Tap the body for a glass (250 ml).
 * Its colour shows today's water: red, then amber, then green at the goal.
 */
export function Water({
  k,
  step,
  ml,
  future,
}: {
  k: string;
  step: DayStep;
  ml: number;
  future?: boolean;
}) {
  const s = useStore()!;
  const goal = step.goal || 3000;
  const [draft, setDraft] = useState<number | null>(null);
  const shown = draft ?? ml;
  const p = Math.min(1, shown / goal);
  const tint = waterTint(p);

  const add = (n: number) => {
    if (future) return;
    Haptics.impactAsync(n > 0 ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Soft);
    s.setWater(k, ml + n);
  };

  return (
    <Card>
      <View style={styles.top}>
        <Body p={p} onTap={() => add(250)} />
        <View style={{ flex: 1 }}>
          <View style={styles.title}>
            <Icon name="drop.fill" size={15} color={colors.health} />
            <Text style={styles.name}>{tr(step.name)}</Text>
          </View>
          <Text style={styles.big} accessibilityLabel={tr('{litres} litres of {litres2}', { litres: litres(shown), litres2: litres(goal) })}>
            {litres(shown)}
            <Text style={styles.unit}>{tr(' of {litres} L', { litres: litres(goal) })}</Text>
          </Text>
          <View style={[styles.state, { backgroundColor: `${tint.b}22` }]}>
            <View style={[styles.dot, { backgroundColor: tint.b }]} />
            <Text style={styles.stateText}>
              {tr('{word} · {Math}% of your goal', { word: tint.word, Math: Math.round(p * 100) })}
            </Text>
          </View>
          <View style={styles.chips}>
            {(
              [
                [200, '+200 ml'],
                [500, '+500 ml'],
                [1000, '+1 L'],
              ] as const
            ).map(([n, label]) => (
              <Chip key={n} label={label} disabled={future} onPress={() => add(n)} />
            ))}
            <Chip label="−200" a11y="Remove 200 ml" disabled={future || !ml} onPress={() => add(-200)} />
          </View>
          <Text style={styles.hint}>{tr('Tap the body for a glass')}</Text>
        </View>
      </View>
      <Slider
        value={Math.min(shown, goal)}
        max={goal}
        step={100}
        disabled={future}
        onChange={setDraft}
        onEnd={(v) => {
          setDraft(null);
          s.setWater(k, v);
        }}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', gap: 16, alignItems: 'center' },
  title: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  name: { ...font.semibold, fontSize: 16, color: colors.text },
  big: { ...font.thin, fontSize: 46, lineHeight: 52, color: colors.text, marginTop: 2, letterSpacing: -1.5 },
  unit: { ...font.medium, fontSize: 16, color: colors.muted, letterSpacing: 0 },
  state: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    marginTop: 4,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  stateText: { ...font.semibold, fontSize: 12, color: colors.text },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  chip: {
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.fill,
  },
  chipText: { ...font.semibold, fontSize: 13, color: colors.text },
  hint: { ...font.regular, fontSize: 11.5, color: colors.dim, marginTop: 8 },
  slider: { height: 44, justifyContent: 'center', marginTop: 10 },
  rail: { height: 6, borderRadius: 3, backgroundColor: colors.fill, overflow: 'hidden' },
  railOn: { height: '100%', backgroundColor: colors.health, borderRadius: 3 },
  thumb: {
    position: 'absolute',
    left: 0,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.card,
    boxShadow: '0 2px 8px rgba(0,0,0,0.25)',
  },
});
