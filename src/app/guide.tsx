import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';

import { Icon } from '@/components/bits';
import { StepPhoto, stepPhoto } from '@/components/glow/StepPhoto';
import { ProductPic } from '@/components/shelf/bits';
import { useStore } from '@/data/store';
import { useShelf } from '@/data/useShelf';
import { tr } from '@/i18n';
import { todayKey } from '@/logic/dates';
import { dayInfo } from '@/logic/scoring';
import { stepSeconds } from '@/logic/timer';
import { useRoutineActivity } from '@/widgets/useRoutineActivity';
import { slug } from '@/logic/shelf';
import { onPhoto, SLOTS, type SlotId } from '@/theme/tokens';
import { slotMeta } from '@/components/routineMeta';
import { isExtra, type StepSlot } from '@/db/types';

// Plain colours for the Lock Screen (it can't read the app's light/dark colour set).
const SLOT_HEX: Record<SlotId, string> = { am: '#E0A552', pm: '#837EE6', health: '#4FA3DC' };

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** One routine, one step at a time: the step, how to do it, a timer when it has one, then Done. */
export default function Guide() {
  const { slot: slotParam } = useLocalSearchParams<{ slot?: string }>();
  const s = useStore();
  const shelf = useShelf();
  const insets = useSafeAreaInsets();
  const k = todayKey();
  // Morning, Night, Health or an extra routine (makeup, nails…).
  const slotId: StepSlot =
    slotParam && (isExtra(slotParam) || SLOTS.some((z) => z.id === slotParam)) ? (slotParam as StepSlot) : 'am';
  const slot = { id: slotId, name: slotMeta(slotId, s?.config.routines).name };
  const info = useMemo(() => (s ? dayInfo(k, s.config, s.steps, s.days[k], k) : null), [s, k]);
  const list = useMemo(() => info?.exp.filter((x) => x.slot === slot.id && x.type !== 'water') ?? [], [info, slot.id]);

  // Start at the first step not done yet; after that, the person moves through the list.
  const [i, setI] = useState(() => {
    const first = list.findIndex((x) => !info?.done[x.id]);
    return first < 0 ? 0 : first;
  });
  const step = list[i];
  const total = step ? stepSeconds(step.note) : null;
  // Real clock times, so the countdown stays right while the phone is locked and matches the Lock Screen.
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [paused, setPaused] = useState<number | null>(total);
  const [now, setNow] = useState(() => Date.now());
  const [seen, setSeen] = useState(step?.id);
  if (step?.id !== seen) {
    setSeen(step?.id);
    setEndsAt(null);
    setStartedAt(null);
    setPaused(total);
  }
  const running = endsAt != null;
  const left = running ? Math.max(0, Math.ceil((endsAt - now) / 1000)) : paused;

  useEffect(() => {
    if (endsAt == null) return;
    const t = setInterval(() => {
      const n = Date.now();
      setNow(n);
      if (n >= endsAt) {
        setEndsAt(null);
        setPaused(0);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    }, 250);
    return () => clearInterval(t);
  }, [endsAt]);
  const toggleTimer = () => {
    if (running) {
      setPaused(left);
      setEndsAt(null);
    } else if (total) {
      const from = left && left > 0 ? left : total;
      const t0 = Date.now();
      setNow(t0);
      setStartedAt(t0);
      setEndsAt(t0 + from * 1000);
    }
  };

  const isDoneNow = !!(step && info?.done[step.id]);
  const nextStep = list[i + 1];
  const finishStep = () => {
    if (!s || !step) return;
    if (!isDoneNow) s.tick(k, step.id);
    if (nextStep) setI(i + 1);
    else setAllDone(true);
  };
  const [allDone, setAllDone] = useState(false);
  useEffect(() => {
    if (allDone) router.back();
  }, [allDone]);

  useRoutineActivity(
    step
      ? {
          slot: slot.name,
          color: isExtra(slot.id) ? '#EC6A9C' : SLOT_HEX[slot.id],
          step: tr(step.name),
          product: step.product,
          index: i + 1,
          total: list.length,
          count: tr('{d} of {n}', { d: i + 1, n: list.length }),
          startsAt: running ? startedAt : null,
          endsAt: running ? endsAt : null,
          left: total && !running && left != null ? clock(left) : '',
          next: nextStep ? tr('Next: {next}', { next: tr(nextStep.name) }) : '',
          done: tr('Done'),
          finished: allDone,
          finishedText: tr('{name} done', { name: slot.name }),
        }
      : null,
    slot.id,
    finishStep,
  );

  if (!s || !info) return <View style={styles.screen} />;
  if (!step)
    return (
      <View style={[styles.screen, styles.empty]}>
        <Text style={styles.name}>{tr('Nothing today')}</Text>
        <Pressable onPress={() => router.back()} accessibilityRole="button" style={styles.done}>
          <Text style={styles.doneText}>{tr('Close')}</Text>
        </Pressable>
      </View>
    );

  const isDone = isDoneNow;
  const next = nextStep;
  const item = step.product ? shelf.find((y) => y.p.id === slug(step.product)) : undefined;
  const finish = finishStep;
  const photo = stepPhoto(step, k, info?.exp);

  return (
    <View style={styles.screen}>
      {photo ? (
        <Drift>
          <Image source={photo} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
        </Drift>
      ) : (
        <LinearGradient colors={['#CFE6F7', '#5FA6D6']} style={StyleSheet.absoluteFill} />
      )}
      <LinearGradient
        colors={['rgba(22,20,26,0.55)', 'rgba(22,20,26,0)', 'rgba(22,20,26,0)', 'rgba(22,20,26,0.78)']}
        locations={[0, 0.22, 0.45, 1]}
        style={StyleSheet.absoluteFill}
      />

      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <View
          style={styles.bars}
          accessible
          accessibilityLabel={tr('{d} of {n}', { d: i + 1, n: list.length })}>
          {list.map((x, j) => (
            <View key={x.id} style={[styles.bar, (j < i || !!info.done[x.id]) && styles.barOn]}>
              {j === i ? <Animated.View entering={FadeIn.duration(300)} style={styles.barNow} /> : null}
            </View>
          ))}
        </View>
        <View style={styles.head}>
          <Text style={styles.where}>
            {slot.name} · {tr('{d} of {n}', { d: i + 1, n: list.length })}
          </Text>
          <Pressable
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel={tr('Close')}
            hitSlop={6}
            style={({ pressed }) => [styles.round, pressed && { opacity: 0.7 }]}>
            <Icon name="xmark" size={15} color="#FFFFFF" />
          </Pressable>
        </View>
      </View>

      <Animated.View
        key={step.id}
        entering={FadeInDown.duration(320)}
        style={[styles.sheet, { marginBottom: insets.bottom + 12 }]}>
        <BlurView intensity={40} tint="dark" style={StyleSheet.absoluteFill} />
        <View style={styles.row}>
          {item?.st.r.photo ? (
            <ProductPic p={item.p} st={item.st} width={44} />
          ) : (
            <StepPhoto step={step} day={k} size={54} radius={16} among={info?.exp} />
          )}
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.name} numberOfLines={2}>
              {tr(step.name)}
            </Text>
            {step.product ? (
              <Text style={styles.sub} numberOfLines={2}>
                {step.product}
              </Text>
            ) : null}
          </View>
          {total && left != null ? <Timer left={left} total={total} /> : null}
        </View>
        {step.note ? <Text style={styles.how}>{tr(step.note)}</Text> : null}
        {isDone ? <Text style={styles.sub}>{tr('Done')}</Text> : null}
        <View style={styles.buttons}>
          <Pressable
            disabled={i === 0}
            onPress={() => setI(i - 1)}
            accessibilityRole="button"
            accessibilityLabel={tr('Previous step')}
            style={({ pressed }) => [styles.round, styles.big, (i === 0 || pressed) && { opacity: 0.45 }]}>
            <Icon name="chevron.left" size={17} color="#FFFFFF" />
          </Pressable>
          {total ? (
            <Pressable
              onPress={() => {
                Haptics.selectionAsync();
                toggleTimer();
              }}
              accessibilityRole="button"
              accessibilityLabel={running ? tr('Pause') : tr('Start timer')}
              style={({ pressed }) => [styles.round, styles.big, pressed && { opacity: 0.7 }]}>
              <Icon name={running ? 'pause.fill' : 'play.fill'} size={17} color="#FFFFFF" />
            </Pressable>
          ) : null}
          <Pressable
            onPress={finish}
            accessibilityRole="button"
            style={({ pressed }) => [styles.done, pressed && { transform: [{ scale: 0.98 }] }]}>
            <Text style={styles.doneText} numberOfLines={1}>
              {next ? tr('Done · {name} next', { name: tr(next.name) }) : tr('Done')}
            </Text>
          </Pressable>
        </View>
      </Animated.View>
    </View>
  );
}

/** A very slow push-in on the photo while you do the step; still with Reduce Motion. */
function Drift({ children }: { children: ReactNode }) {
  const reduce = useReducedMotion();
  const z = useSharedValue(1);
  useEffect(() => {
    if (!reduce) z.set(withRepeat(withTiming(1.06, { duration: 12000, easing: Easing.inOut(Easing.quad) }), -1, true));
  }, [reduce, z]);
  const st = useAnimatedStyle(() => ({ transform: [{ scale: z.get() }] }));
  return <Animated.View style={[StyleSheet.absoluteFill, st]}>{children}</Animated.View>;
}

function Timer({ left, total }: { left: number; total: number }) {
  const r = 24;
  const c = 2 * Math.PI * r;
  return (
    <View style={styles.timer} accessible accessibilityLabel={tr('{t} left', { t: clock(left) })}>
      <Svg width={58} height={58} viewBox="0 0 58 58">
        <Circle cx={29} cy={29} r={r} fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth={4} />
        <Circle
          cx={29}
          cy={29}
          r={r}
          fill="none"
          stroke="#FFFFFF"
          strokeWidth={4}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - left / total)}
          transform="rotate(-90 29 29)"
        />
      </Svg>
      <Text style={styles.timerText}>{clock(left)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#16141A', justifyContent: 'space-between' },
  empty: { alignItems: 'center', justifyContent: 'center', gap: 20, padding: 24 },
  top: { paddingHorizontal: 16, gap: 12 },
  bars: { flexDirection: 'row', gap: 4 },
  bar: { flex: 1, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.35)', overflow: 'hidden' },
  barOn: { backgroundColor: '#FFFFFF' },
  barNow: { height: 3, width: '50%', backgroundColor: '#FFFFFF' },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  where: { fontFamily: 'Urbanist_600SemiBold', fontSize: 15, color: onPhoto.text },
  round: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  big: { width: 56, height: 56, borderRadius: 28 },
  sheet: {
    marginHorizontal: 12,
    padding: 20,
    gap: 14,
    borderRadius: 30,
    borderCurve: 'continuous',
    overflow: 'hidden',
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  name: { fontFamily: 'Urbanist_600SemiBold', fontSize: 24, letterSpacing: -0.5, color: onPhoto.text },
  sub: { fontFamily: 'Urbanist_500Medium', fontSize: 14, color: onPhoto.muted, marginTop: 2 },
  how: { fontFamily: 'Urbanist_500Medium', fontSize: 16, lineHeight: 23, color: onPhoto.text },
  buttons: { flexDirection: 'row', gap: 10 },
  done: {
    flex: 1,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  doneText: { fontFamily: 'Urbanist_700Bold', fontSize: 16, color: '#16141A' },
  timer: { width: 58, height: 58, alignItems: 'center', justifyContent: 'center' },
  timerText: {
    position: 'absolute',
    fontFamily: 'Urbanist_700Bold',
    fontSize: 14,
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
  },
});
