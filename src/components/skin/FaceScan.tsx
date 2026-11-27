import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { Paths } from 'expo-file-system';
import { FaceScanView, type FacePose, type FaceScanHandle } from 'face-scan';
import { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Line } from 'react-native-svg';

import { Icon } from '@/components/bits';
import { Button } from '@/components/ui';
import type { Angle } from '@/skin/model';
import { normalisePhoto } from '@/skin/photos';
import { font } from '@/theme/tokens';
import { tr } from '@/i18n';

const TICKS = 72;
/** How far to turn for a side photo, and how centred "front" must be (degrees). */
const SIDE = 26;
const FRONT = 7;
const HOLD_MS = 450;

type Stage = 'front' | 'left' | 'right' | 'done';
const ORDER: Stage[] = ['front', 'left', 'right', 'done'];

const PROMPT: Record<Stage, string> = {
  front: tr('Look straight at the camera'),
  left: tr('Slowly turn your head to the right'),
  right: tr('Now slowly turn to the left'),
  done: tr('All three angles captured'),
};

/**
 * A Face ID style scan for skin check-ins: the live front camera in a circle with a ring of ticks.
 * Look straight ahead, then turn one way and the other; each angle is captured by itself once you
 * hold it. "left" is the photo of your left cheek (head turned to your right).
 */
export function FaceScan({
  visible,
  onDone,
  onClose,
  mesh = true,
}: {
  visible: boolean;
  /** Draw the live face mesh over the camera (on screen only) */
  mesh?: boolean;
  onDone: (photos: Partial<Record<Angle, string>>) => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const win = useWindowDimensions();
  const reduce = useReducedMotion();
  const size = Math.min(win.width - 64, 330);
  const cam = useRef<FaceScanHandle>(null);
  const [pose, setPose] = useState<FacePose | null>(null);
  const [stage, setStage] = useState<Stage>('front');
  const [shots, setShots] = useState<Partial<Record<Angle, string>>>({});
  // The furthest each side has been turned, to fill the ring.
  const [reach, setReach] = useState({ left: 0, right: 0 });
  const holdSince = useRef<number | null>(null);
  const busy = useRef(false);

  const reset = () => {
    setStage('front');
    setShots({});
    setReach({ left: 0, right: 0 });
    holdSince.current = null;
  };

  useEffect(() => {
    if (!visible) return;
    const id = setTimeout(reset, 0);
    return () => clearTimeout(id);
  }, [visible]);

  // Which way the head points: a positive yaw turns the nose to the screen's right, which on the
  // un-mirrored front camera is the person's left. Turning right shows the left cheek.
  const yaw = pose?.tracked ? pose.yaw : 0;
  const turnedRight = Math.max(0, -yaw);
  const turnedLeft = Math.max(0, yaw);

  const take = async (angle: Angle) => {
    if (busy.current || !cam.current) return;
    busy.current = true;
    try {
      const dir = decodeURI(Paths.cache.uri.replace(/^file:\/\//, '')).replace(/\/$/, '');
      const raw = await cam.current.capture(`${dir}/scan-${angle}-${Date.now()}`);
      const uri = await normalisePhoto(raw.uri, raw.width, raw.height).catch(() => raw.uri);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setShots((s) => ({ ...s, [angle]: uri }));
      setStage((st) => ORDER[ORDER.indexOf(st) + 1]);
    } catch {
      // The camera hiccupped: keep holding and it tries again.
    } finally {
      busy.current = false;
      holdSince.current = null;
    }
  };

  const onPose = (p: FacePose) => {
    setPose(p);
    if (!p.tracked || stage === 'done') {
      holdSince.current = null;
      return;
    }
    if (stage !== 'front') {
      setReach((r) => ({
        left: Math.max(r.left, Math.max(0, -p.yaw)),
        right: Math.max(r.right, Math.max(0, p.yaw)),
      }));
    }
    const level = Math.abs(p.pitch) < 14 && Math.abs(p.roll) < 14;
    const inPlace =
      level && (stage === 'front' ? Math.abs(p.yaw) < FRONT : stage === 'left' ? -p.yaw >= SIDE : p.yaw >= SIDE);
    if (!inPlace) {
      holdSince.current = null;
      return;
    }
    const now = Date.now();
    if (holdSince.current == null) {
      holdSince.current = now;
      Haptics.selectionAsync();
    } else if (now - holdSince.current > HOLD_MS) {
      take(stage === 'front' ? 'front' : stage);
    }
  };

  // The ring: the top quarter fills for the front photo, the left and right halves fill as you turn.
  const lit = (i: number) => {
    const a = (i / TICKS) * 360; // 0 at the top, clockwise
    const side = a <= 180 ? 'right' : 'left';
    const along = side === 'right' ? a : 360 - a; // 0 at the top, 180 at the bottom
    if (along < 22) return shots.front ? 1 : stage === 'front' && pose?.tracked && Math.abs(yaw) < FRONT ? 0.6 : 0;
    // Turning right shows the left cheek, so it fills the left half (as in a mirror).
    const done = side === 'left' ? shots.left : shots.right;
    if (done) return 1;
    const turned = side === 'left' ? Math.max(reach.left, turnedRight) : Math.max(reach.right, turnedLeft);
    return along < 22 + (turned / SIDE) * 158 ? 0.75 : 0;
  };

  const tracked = !!pose?.tracked;
  const dim = tracked && pose!.light < 350;
  const far = tracked && pose!.distance > 0.55;
  const near = tracked && pose!.distance > 0 && pose!.distance < 0.22;
  const hint =
    stage === 'done'
      ? tr('Tap a photo to look closer, or scan again.')
      : !pose
        ? tr('Starting the camera…')
        : !tracked
          ? tr('Bring your whole face into the circle')
          : dim
            ? tr('It’s a bit dark. Face a window or a lamp.')
            : far
              ? tr('Come a little closer')
              : near
                ? tr('Move back a little')
                : stage === 'front'
                  ? tr('Hold still')
                  : tr('Keep turning, slowly');

  if (!FaceScanView) return null;
  const r = size / 2 + 22;
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      <View style={[styles.screen, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16 }]}>
        <View style={styles.top}>
          <Pressable
            onPress={onClose}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={tr('Cancel')}
            style={styles.round}>
            <Icon name="xmark" size={15} color="#FFFFFF" />
          </Pressable>
          <Text style={styles.step}>{stage === 'done' ? tr('Done') : tr('{v} of 3', { v: ORDER.indexOf(stage) + 1 })}</Text>
          <View style={styles.round} />
        </View>

        <Text style={styles.title} accessibilityLiveRegion="polite">
          {PROMPT[stage]}
        </Text>

        <View style={[styles.stage, { width: r * 2, height: r * 2 }]}>
          <Svg width={r * 2} height={r * 2} style={StyleSheet.absoluteFill}>
            {Array.from({ length: TICKS }, (_, i) => {
              const a = ((i / TICKS) * 360 - 90) * (Math.PI / 180);
              const on = lit(i);
              const r1 = size / 2 + 10;
              const r2 = r1 + (on ? 14 : 9);
              return (
                <Line
                  key={i}
                  x1={r + r1 * Math.cos(a)}
                  y1={r + r1 * Math.sin(a)}
                  x2={r + r2 * Math.cos(a)}
                  y2={r + r2 * Math.sin(a)}
                  stroke={on ? '#5BE08F' : 'rgba(255,255,255,0.28)'}
                  strokeOpacity={on ? on : 1}
                  strokeWidth={3}
                  strokeLinecap="round"
                />
              );
            })}
          </Svg>
          <View style={[styles.cam, { width: size, height: size, borderRadius: size / 2 }]}>
            {visible && stage !== 'done' ? (
              <FaceScanView ref={cam} mesh={mesh} style={StyleSheet.absoluteFill} onPose={(e) => onPose(e.nativeEvent)} />
            ) : null}
            {stage === 'done' && shots.front ? (
              <Image source={{ uri: shots.front }} style={StyleSheet.absoluteFill} contentFit="cover" />
            ) : null}
          </View>
        </View>

        <Text style={styles.hint}>{tr(hint)}</Text>
        {!reduce && stage !== 'front' && stage !== 'done' ? (
          <Animated.View entering={FadeIn} style={styles.arrow}>
            <Icon name={stage === 'left' ? 'arrow.right' : 'arrow.left'} size={22} color="#FFFFFF" />
          </Animated.View>
        ) : null}

        <View style={styles.thumbs}>
          {(['left', 'front', 'right'] as Angle[]).map((a) => (
            <View key={a} style={styles.thumb}>
              {shots[a] ? (
                <Image source={{ uri: shots[a] }} style={StyleSheet.absoluteFill} contentFit="cover" />
              ) : (
                <Icon name="face.dashed" size={20} color="rgba(255,255,255,0.35)" />
              )}
              <Text style={styles.thumbText}>{a === 'front' ? tr('Front') : a === 'left' ? tr('Left') : tr('Right')}</Text>
            </View>
          ))}
        </View>

        {stage === 'done' ? (
          <View style={styles.actions}>
            <Button label={tr('Scan again')} kind="line" onPress={reset} style={{ flex: 1 }} />
            <Button label={tr('Use these')} onPress={() => onDone(shots)} style={{ flex: 1 }} />
          </View>
        ) : (
          <Pressable
            onPress={() => (Object.keys(shots).length ? onDone(shots) : onClose())}
            accessibilityRole="button"
            style={styles.skip}>
            <Text style={styles.skipText}>{Object.keys(shots).length ? tr('Use what I have') : tr('Skip photos')}</Text>
          </Pressable>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000000', alignItems: 'center', paddingHorizontal: 16, gap: 14 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', alignSelf: 'stretch' },
  round: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  step: { ...font.semibold, fontSize: 13, letterSpacing: 0.6, color: 'rgba(255,255,255,0.6)' },
  title: { ...font.semibold, fontSize: 24, letterSpacing: -0.4, color: '#FFFFFF', textAlign: 'center', marginTop: 8 },
  stage: { alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  cam: { overflow: 'hidden', backgroundColor: '#111114' },
  hint: { ...font.regular, fontSize: 16, color: 'rgba(255,255,255,0.75)', textAlign: 'center' },
  arrow: { marginTop: -4 },
  thumbs: { flexDirection: 'row', gap: 10, marginTop: 'auto' },
  thumb: {
    width: 74,
    height: 98,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbText: {
    ...font.semibold,
    fontSize: 11,
    color: '#FFFFFF',
    position: 'absolute',
    bottom: 6,
    textShadowColor: 'rgba(0,0,0,0.6)',
    textShadowRadius: 4,
  },
  actions: { flexDirection: 'row', gap: 10, alignSelf: 'stretch' },
  skip: { minHeight: 44, justifyContent: 'center' },
  skipText: { ...font.medium, fontSize: 15, color: 'rgba(255,255,255,0.7)' },
});
