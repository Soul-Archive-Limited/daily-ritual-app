import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/bits';
import { StepPhoto, stepPhoto } from '@/components/glow/StepPhoto';
import { daysLabel, slotMeta } from '@/components/routineMeta';
import { isExtra, type StepSlot } from '@/db/types';
import { TAB_BAR_SPACE } from '@/components/Screen';
import { ProductPic } from '@/components/shelf/bits';
import { useStore } from '@/data/store';
import { useShelf } from '@/data/useShelf';
import { tr } from '@/i18n';
import { todayKey } from '@/logic/dates';
import { currentSlot, dayInfo, groupOf } from '@/logic/scoring';
import { slug } from '@/logic/shelf';
import { stepSeconds } from '@/logic/timer';
import { uvWord } from '@/sun/sun';
import { colors, font, SLOTS, usePalette, type SlotId } from '@/theme/tokens';

const HERO: Partial<Record<SlotId, number>> = {
  am: require('../../../assets/images/rituals/am-full.jpg'),
  pm: require('../../../assets/images/rituals/pm-full.jpg'),
};
const HERO_H = 300;
const enter = (i: number) => FadeInDown.duration(380).delay(40 * i);

/**
 * One routine at a time, like the design: a photo, Morning / Night / Health, today's steps in order
 * (tap to tick, hold to edit), and a button that guides you through the next one. The full editor
 * opens from the top-right button.
 */
export function RoutineView({ onEdit }: { onEdit: () => void }) {
  const s = useStore()!;
  const shelf = useShelf();
  const insets = useSafeAreaInsets();
  const k = todayKey();
  const [picked, setSlotId] = useState<StepSlot>(() => currentSlot());
  const routines = s.config.routines ?? [];
  // A deleted extra routine falls back to the routine of the moment.
  const slotId: StepSlot = isExtra(picked) && !routines.some((r) => r.id === picked) ? currentSlot() : picked;
  const extra = isExtra(slotId) ? routines.find((r) => r.id === slotId) : undefined;
  const slot = slotMeta(slotId, routines);
  const info = useMemo(() => dayInfo(k, s.config, s.steps, s.days[k], k), [k, s.config, s.steps, s.days]);
  // An extra routine on a day it doesn't happen still shows its steps, to read and edit (not to tick).
  const today = !extra || !!info.extra[slotId]?.n;
  const list = today ? info.exp.filter((x) => x.slot === slotId) : s.steps.filter((x) => x.slot === slotId && !x.paused);
  const nowIdx = today ? list.findIndex((x) => x.type !== 'water' && !info.done[x.id]) : -1;
  const mins = Math.max(1, Math.round(list.reduce((a, x) => a + (stepSeconds(x.note) ?? 60), 0) / 60));
  const uv = slotId === 'am' && s.sun ? s.sun.peak : null;
  const photo = isExtra(slotId) ? (list[0] ? stepPhoto(list[0], k, list) : undefined) : HERO[slotId];
  const pal = usePalette();

  const picFor = (product: string) => {
    const x = product ? shelf.find((y) => y.p.id === slug(product)) : undefined;
    return x?.st.r.photo ? <ProductPic p={x.p} st={x.st} width={34} /> : null;
  };

  return (
    <View style={styles.screen}>
      <ScrollView
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={{ paddingBottom: insets.bottom + TAB_BAR_SPACE + 90 }}>
        <View style={styles.hero}>
          {photo ? (
            <Image source={photo} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top" transition={200} />
          ) : (
            <LinearGradient colors={['#CFE6F7', '#8DC5EA']} style={StyleSheet.absoluteFill} />
          )}
          <LinearGradient
            colors={[`${pal.bg}00`, pal.bg]}
            style={styles.fade}
            pointerEvents="none"
          />
        </View>

        <View style={styles.body}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.tabsWrap}
            contentContainerStyle={styles.tabs}
            accessibilityRole="tablist">
            {[...SLOTS.map((z) => z.id as StepSlot), ...routines.map((r) => r.id)].map((id) => {
              const on = id === slotId;
              return (
                <Pressable
                  key={id}
                  onPress={() => {
                    Haptics.selectionAsync();
                    setSlotId(id);
                  }}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: on }}
                  style={[styles.tab, on && styles.tabOn]}>
                  <Text style={[styles.tabText, on && styles.tabTextOn]} numberOfLines={1}>
                    {slotMeta(id, routines).name}
                  </Text>
                </Pressable>
              );
            })}
            <Pressable
              onPress={() => router.push('/routine-new')}
              accessibilityRole="button"
              accessibilityLabel={tr('New routine')}
              style={[styles.tab, styles.tabAdd]}>
              <Icon name="plus" size={15} color={colors.muted} />
              <Text style={styles.tabText}>{tr('New')}</Text>
            </Pressable>
          </ScrollView>

          <View style={{ paddingHorizontal: 4 }}>
            <Text style={styles.title} accessibilityRole="header">
              {slot.name}
            </Text>
            <View style={styles.chips}>
              {extra ? (
                <Pressable onPress={() => router.push({ pathname: '/routine-new', params: { id: extra.id } })} accessibilityRole="button">
                  <Text style={[styles.chip, styles.chipEdit]}>
                    {`${daysLabel(extra.days, extra.every)} · ${extra.time === 'am' ? tr('Morning') : tr('Night')}  ✎`}
                  </Text>
                </Pressable>
              ) : null}
              <Text style={styles.chip}>
                {tr('{n} steps · {m} min', { n: list.length, m: mins })}
              </Text>
              {uv != null && uv >= 3 ? (
                <Text style={[styles.chip, styles.chipSun]}>
                  {tr('UV {uv} today · SPF matters', { uv: Math.round(uv) })}
                </Text>
              ) : uv != null ? (
                <Text style={styles.chip}>{tr('UV {uv} · {word}', { uv: Math.round(uv), word: tr(uvWord(uv)) })}</Text>
              ) : null}
              {slotId === 'pm' && info.flags.shampoo ? <Text style={styles.chip}>{tr('Wash day')}</Text> : null}
            </View>
          </View>

          <View style={styles.list}>
            {list.length ? null : <Text style={styles.empty}>{tr('Nothing today')}</Text>}
            {list.map((x, i) => {
              const done = !!info.done[x.id];
              const now = i === nowIdx;
              const group = extra ? null : groupOf(x);
              const eyebrow = now
                ? tr('Step {n} · now', { n: i + 1 })
                : group
                  ? tr('Step {n} · {group}', { n: i + 1, group: tr(group) })
                  : tr('Step {n}', { n: i + 1 });
              return (
                <Animated.View key={x.id} entering={enter(i)}>
                  <Pressable
                    onPress={() => {
                      Haptics.selectionAsync();
                      if (x.type === 'water') router.navigate('/');
                      else if (today) s.tick(k, x.id);
                      else router.push(`/step/${x.id}`);
                    }}
                    onLongPress={() => router.push(`/step/${x.id}`)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: done }}
                    accessibilityHint={tr('Hold to edit this step')}
                    style={({ pressed }) => [styles.row, now && styles.rowNow, pressed && { transform: [{ scale: 0.985 }] }]}>
                    <View style={[styles.thumb, done && { opacity: 0.55 }]}>
                      {picFor(x.product) ?? <StepPhoto step={x} day={k} size={50} radius={15} among={info.exp} />}
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={[styles.eyebrow, now && { color: colors.roseInk }]} numberOfLines={1}>
                        {eyebrow.toUpperCase()}
                      </Text>
                      <Text style={[styles.name, done && styles.nameDone]} numberOfLines={1}>
                        {tr(x.name)}
                      </Text>
                      {now && x.note ? (
                        <Text style={styles.note} numberOfLines={2}>
                          {tr(x.note)}
                        </Text>
                      ) : x.product && !done ? (
                        <Text style={styles.note} numberOfLines={1}>
                          {x.product}
                        </Text>
                      ) : null}
                    </View>
                    {done ? (
                      <View style={styles.tick}>
                        <Icon name="checkmark" size={13} color={colors.onInk} />
                      </View>
                    ) : (
                      <View style={[styles.circle, now && { borderColor: colors.rose }]} />
                    )}
                  </Pressable>
                </Animated.View>
              );
            })}
          </View>
        </View>
      </ScrollView>

      <Pressable
        onPress={onEdit}
        accessibilityRole="button"
        accessibilityLabel={tr('Edit routine')}
        style={({ pressed }) => [styles.glassBtn, { top: insets.top + 8 }, pressed && { opacity: 0.7 }]}>
        <Icon name="slider.horizontal.3" size={17} color="#16141A" />
      </Pressable>

      {nowIdx >= 0 ? (
        <Pressable
          onPress={() => router.push({ pathname: '/guide', params: { slot: slotId } })}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.guide,
            { bottom: insets.bottom + TAB_BAR_SPACE + 4 },
            pressed && { transform: [{ scale: 0.98 }] },
          ]}>
          <Icon name="play.fill" size={15} color={colors.onInk} />
          <Text style={styles.guideText}>{tr('Guide me through step {n}', { n: nowIdx + 1 })}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  hero: { height: HERO_H, overflow: 'hidden' },
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 140 },
  body: { marginTop: -64, paddingHorizontal: 16, gap: 14, maxWidth: 760, width: '100%', alignSelf: 'center' },
  // Separate pills that scroll edge to edge, so a long name never meets a border.
  tabsWrap: { flexGrow: 0, marginHorizontal: -16, direction: 'ltr' },
  tabs: { flexDirection: 'row', paddingHorizontal: 16, paddingVertical: 4, gap: 8 },
  tab: {
    height: 42,
    paddingHorizontal: 20,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.card,
    boxShadow: '0 10px 24px -18px rgba(22,20,26,0.35)',
  },
  tabAdd: { flexDirection: 'row', gap: 4, paddingHorizontal: 16 },
  tabOn: { backgroundColor: colors.ink },
  tabText: { ...font.semibold, fontSize: 15, color: colors.muted },
  tabTextOn: { color: colors.onInk },
  title: { ...font.semibold, fontSize: 30, letterSpacing: -0.9, color: colors.text },
  chipEdit: { color: colors.text },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  chip: {
    ...font.semibold,
    fontSize: 13,
    color: colors.text,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    overflow: 'hidden',
    backgroundColor: colors.card,
  },
  chipSun: { backgroundColor: colors.sunSoft, color: colors.sunInk },
  list: { gap: 8 },
  empty: { ...font.medium, fontSize: 15, color: colors.muted, padding: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    paddingEnd: 14,
    minHeight: 70,
    borderRadius: 22,
    borderCurve: 'continuous',
    backgroundColor: colors.card,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  rowNow: { borderColor: colors.ink },
  thumb: { width: 50, height: 50, alignItems: 'center', justifyContent: 'center' },
  eyebrow: { ...font.bold, fontSize: 12, letterSpacing: 0.4, color: colors.dim },
  name: { ...font.semibold, fontSize: 16, color: colors.text, marginTop: 1 },
  nameDone: { color: colors.dim },
  note: { ...font.medium, fontSize: 13, color: colors.muted, marginTop: 2 },
  tick: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circle: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: colors.line2 },
  glassBtn: {
    position: 'absolute',
    right: 16,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.8)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  guide: {
    position: 'absolute',
    left: 16,
    right: 16,
    height: 58,
    borderRadius: 29,
    backgroundColor: colors.ink,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    boxShadow: '0 16px 30px -14px rgba(22,20,26,0.55)',
  },
  guideText: { ...font.semibold, fontSize: 17, color: colors.onInk },
});
