import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';

import { CountUp, Icon } from '@/components/bits';
import { GrowBar } from '@/components/glow/GrowBar';
import { RitualCover } from '@/components/glow/RitualCover';
import { StepPhoto } from '@/components/glow/StepPhoto';
import { scoreOf, slotMeta } from '@/components/routineMeta';
import { useStore } from '@/data/store';
import { isExtra, type StepSlot } from '@/db/types';
import type { DayInfo } from '@/logic/scoring';
import { colors, DEW, font, SLOTS, type SlotId } from '@/theme/tokens';

import { locale, tr } from '@/i18n';

/** Time the last step of a routine was ticked, in the zone it happened in. */
function finishedAt(info: DayInfo, id: StepSlot) {
  const ts = info.exp.filter((s) => s.slot === id && info.done[s.id]).map((s) => info.done[s.id]);
  if (!ts.length) return '';
  return new Date(Math.max(...ts)).toLocaleTimeString(locale(), {
    hour: '2-digit',
    minute: '2-digit',
    ...(info.tz ? { timeZone: info.tz } : {}),
  });
}

/**
 * Morning, Night and Health side by side as three photo tiles, so the steps start right below them.
 * With more routines that day (makeup, nails…) the tiles keep their size and slide sideways, the
 * fourth peeking in at the edge so it's clear there's more.
 * Tapping a tile opens its checklist underneath (tap again to fold). A finished routine shows a green
 * tick, the one Up next points at a "Next" chip, and the open one an ink outline.
 */
export function RitualCards({
  info,
  isOpen,
  onOpen,
  nextSlot,
  dayKey,
}: {
  info: DayInfo;
  isOpen: (id: StepSlot) => boolean;
  onOpen: (id: StepSlot) => void;
  /** The routine Up next points at: it gets the "Next" chip. */
  nextSlot?: SlotId | null;
  /** The day shown, for the photos */
  dayKey: string;
}) {
  const routines = useStore()?.config.routines;
  // Morning, Night and Health, then the extra routines that happen this day (morning ones first).
  const extras = (routines ?? [])
    .filter((r) => info.extra[r.id]?.n)
    .sort((a, b) => (a.time === b.time ? 0 : a.time === 'am' ? -1 : 1))
    .map((r) => ({ id: r.id as StepSlot, name: slotMeta(r.id, routines).name }));
  const all: { id: StepSlot; name: string }[] = [...SLOTS.map((x) => ({ id: x.id as StepSlot, name: tr(x.name) })), ...extras];
  const [w, setW] = useState(0);
  const slide = all.length > 3;
  // Three and a bit fit across, so the next one shows at the edge.
  const tileW = w ? (w - GAP * 3) / 3.3 : 0;
  // Wider tiles (iPad) get a taller photo, so it isn't cropped to a thin strip.
  const tileWidth = slide ? tileW : w ? (w - GAP * 2) / 3 : 0;
  const photoH = tileWidth ? Math.round(Math.min(150, Math.max(PHOTO_H, tileWidth * 0.62))) : PHOTO_H;
  const tiles = all.map((sl) => {
        const z = scoreOf(info, sl.id);
        const skipped = info.skipped.filter((x) => x.slot === sl.id).length;
        const full = z.n > 0 && z.d === z.n;
        const left = z.n - z.d;
        const meta = !z.n
          ? tr('Nothing today')
          : full
            ? tr('Done {finishedAt}', { finishedAt: finishedAt(info, sl.id) })
            : sl.id === 'pm' && info.flags.shampoo
              ? tr('Wash · {left} left', { left })
              : tr('{left} to do', { left });
        const metaFull = skipped ? tr('{meta} · {skipped} skipped', { meta, skipped }) : meta;
        const on = isOpen(sl.id);
        const isNext = !full && nextSlot === sl.id;
        return (
          <Pressable
            key={sl.id}
            onPress={() => {
              Haptics.selectionAsync();
              onOpen(sl.id);
            }}
            accessibilityRole="button"
            accessibilityState={{ expanded: on }}
            accessibilityLabel={tr('{name}, {d} of {n} done, {metaFull}', { name: sl.name, d: z.d, n: z.n, metaFull })}
            style={({ pressed }) => [
              styles.tile,
              slide && { flexBasis: 'auto', flexGrow: 0, maxWidth: undefined, width: tileW },
              on && styles.on,
              { transform: [{ scale: pressed ? 0.97 : 1 }] },
            ]}>
            <View style={[styles.photo, { height: photoH }]}>
              {/* Each routine has its own picture, so it never repeats the step photo in Up next. */}
              {isExtra(sl.id) ? (
                <StepPhoto
                  step={info.exp.find((x) => x.slot === sl.id) ?? { id: sl.id, name: sl.name, slot: sl.id }}
                  day={dayKey}
                  size={0}
                  height={photoH}
                  radius={16}
                  style={styles.fullW}
                />
              ) : (
                <RitualCover slot={sl.id} size={0} height={photoH} radius={16} style={styles.fullW} />
              )}
              {full ? (
                // The tick pops in when the last step of a routine is done.
                <Animated.View entering={ZoomIn.springify().damping(12)} style={styles.done}>
                  <LinearGradient colors={DEW} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={styles.fill} />
                  <Icon name="checkmark" size={12} color="#FFFFFF" />
                </Animated.View>
              ) : isNext ? (
                <View style={styles.chip}>
                  <Text style={styles.chipText}>{tr('Next')}</Text>
                </View>
              ) : null}
            </View>
            <View style={styles.text}>
              <View style={styles.nameRow}>
                <Text style={styles.name} numberOfLines={1}>
                  {sl.name}
                </Text>
                {z.n && !full ? (
                  <View style={styles.numRow}>
                    <CountUp value={z.d} style={styles.num} />
                    <Text style={styles.of}>/{z.n}</Text>
                  </View>
                ) : null}
              </View>
              <GrowBar p={z.n ? z.d / z.n : 0} height={4} tint={full ? DEW : undefined} />
              <Text style={[styles.meta, full && { color: colors.sage }]} numberOfLines={1}>
                {metaFull}
              </Text>
            </View>
          </Pressable>
        );
      });
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {slide ? (
        tileW ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            snapToInterval={tileW + GAP}
            decelerationRate="fast"
            // Room for the tiles' shadow, and keeps the row left to right in Arabic like the rest.
            style={{ direction: 'ltr', overflow: 'visible' }}
            contentContainerStyle={{ gap: GAP, paddingBottom: 2 }}>
            {tiles}
          </ScrollView>
        ) : null
      ) : (
        <View style={styles.row}>{tiles}</View>
      )}
    </View>
  );
}

const PHOTO_H = 84;
const GAP = 8;

const styles = StyleSheet.create({
  // Three to a row; extra routines wrap onto the next rows.
  row: { flexDirection: 'row', gap: GAP },
  tile: {
    flexBasis: '31%',
    flexGrow: 1,
    maxWidth: '33%',
    minWidth: 0,
    padding: 6,
    paddingBottom: 10,
    borderRadius: 22,
    borderCurve: 'continuous',
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: 'transparent',
    boxShadow: '0 14px 32px -26px rgba(22,20,26,0.35)',
  },
  on: { borderColor: colors.ink },
  photo: { height: PHOTO_H },
  fullW: { width: '100%' },
  fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  text: { gap: 6, paddingHorizontal: 4, paddingTop: 8 },
  nameRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 4 },
  name: { ...font.semibold, fontSize: 15, color: colors.text, flexShrink: 1 },
  meta: { ...font.medium, fontSize: 12, color: colors.muted },
  numRow: { flexDirection: 'row', alignItems: 'baseline' },
  num: { ...font.semibold, fontSize: 15, color: colors.text, fontVariant: ['tabular-nums'] },
  of: { ...font.medium, fontSize: 12, color: colors.dim },
  chip: {
    position: 'absolute',
    top: 6,
    left: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: colors.roseSoft,
  },
  chipText: { ...font.bold, fontSize: 11, color: colors.roseInk },
  done: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    boxShadow: '0 6px 14px -6px rgba(70,179,122,0.7)',
  },
});
