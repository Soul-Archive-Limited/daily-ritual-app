import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, useColorScheme, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { Icon } from '@/components/bits';
import { SheetBody } from '@/components/SheetBody';
import { SheetDone } from '@/components/SheetDone';
import { useStore } from '@/data/store';
import { onDevice, tr } from '@/i18n';
import { usePlus } from '@/plus/Plus';
import { currentIcon, ICONS, iconsAvailable, setIcon, type IconId } from '@/plus/icons';
import { THEMES, type Theme, type ThemeId } from '@/theme/themes';
import { colors, font, paletteFor } from '@/theme/tokens';
import { setTheme, useThemeId } from '@/theme/useTheme';

const swatchBg = (bg: Theme['swatch']['bg']) => (Array.isArray(bg) ? bg : [bg, bg]) as [string, string];

/** A theme tile: its page colour, a card and its accent, like a tiny screen. */
function Tile({ t, on, locked, onPress }: { t: Theme; on: boolean; locked: boolean; onPress: () => void }) {
  const dot = t.swatch.dot;
  const darkTile = t.mode === 'dark';
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      accessibilityLabel={`${tr(t.name)}, ${t.plus ? 'Plus' : tr('free')}`}
      style={({ pressed }) => [styles.tile, pressed && { transform: [{ scale: 0.96 }] }]}>
      <View style={[styles.swatch, on && styles.swatchOn, !darkTile && styles.swatchLine]}>
        <LinearGradient colors={swatchBg(t.swatch.bg)} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        <View style={[styles.miniCard, { backgroundColor: t.swatch.card }]} />
        {Array.isArray(dot) ? (
          <LinearGradient colors={dot} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.dot} />
        ) : (
          <View style={[styles.dot, { backgroundColor: dot }]} />
        )}
        {locked ? (
          <View style={styles.lock}>
            <Icon name="lock.fill" size={10} color="#FFFFFF" />
          </View>
        ) : null}
      </View>
      <Text style={styles.tileName} numberOfLines={1}>
        {tr(t.name)} <Text style={t.plus ? styles.plusTag : styles.freeTag}>· {t.plus ? 'Plus' : tr('free')}</Text>
      </Text>
    </Pressable>
  );
}

/** How Today looks in the picked theme, drawn with its own colours before it's put on. */
function Preview({ t, name }: { t: Theme; name: string }) {
  const scheme = useColorScheme() === 'light' ? 'light' : 'dark';
  const p = paletteFor(t, scheme);
  const accent = typeof t.swatch.dot === 'string' ? t.swatch.dot : t.swatch.dot[1];
  const c = 2 * Math.PI * 16;
  return (
    <Animated.View key={t.id} entering={FadeIn.duration(220)} style={[styles.preview, { backgroundColor: p.bg }]}>
      <LinearGradient
        colors={t.mode === 'dark' || (t.mode === 'system' && scheme === 'dark') ? [p.bg2, p.bg] : [p.bg, p.bg2]}
        style={StyleSheet.absoluteFill}
      />
      <Text style={[styles.previewEyebrow, { color: p.muted }]}>
        {tr('Preview').toUpperCase()} · {tr(t.name).toUpperCase()}
      </Text>
      <Text style={[styles.previewTitle, { color: p.text }]} numberOfLines={1}>
        {tr('Good evening, {name}', { name })}
      </Text>
      <View style={styles.previewRow}>
        <View style={[styles.previewCard, { backgroundColor: p.card }]}>
          <Text style={[styles.previewLabel, { color: p.rose }]}>{tr('Up next').toUpperCase()}</Text>
          <Text style={[styles.previewName, { color: p.text }]}>{tr('Night')}</Text>
          <View style={[styles.previewBtn, { backgroundColor: p.ink }]}>
            <Text style={[styles.previewBtnText, { color: p.onInk }]}>{tr('Continue')}</Text>
          </View>
        </View>
        <Svg width={70} height={70} viewBox="0 0 40 40">
          <Circle cx={20} cy={20} r={16} fill="none" stroke={p.fill} strokeWidth={4} />
          <Circle
            cx={20}
            cy={20}
            r={16}
            fill="none"
            stroke={accent}
            strokeWidth={4}
            strokeLinecap="round"
            strokeDasharray={`${c * 0.62} ${c}`}
            transform="rotate(-90 20 20)"
          />
        </Svg>
      </View>
    </Animated.View>
  );
}

/**
 * Themes and app icons. Tap a theme to preview it here; "Use" puts it on. Pearl, Midnight and
 * Auto are free; the rest come with Plus.
 */
export default function Themes() {
  const s = useStore();
  const plus = usePlus();
  const wearing = useThemeId();
  const [picked, setPicked] = useState<ThemeId>(wearing);
  const [icon, setIconState] = useState<IconId>(currentIcon());
  const t = THEMES.find((x) => x.id === picked) ?? THEMES[0];
  const locked = (x: { plus: boolean }) => x.plus && !plus.active;
  const name = s?.config.name || tr('there');

  const pick = (id: ThemeId) => {
    Haptics.selectionAsync();
    setPicked(id);
  };
  const use = () => {
    if (locked(t)) return router.push('/plus');
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    // Saved, then the app restarts in the new colours and opens on Today.
    setTheme(t.id);
  };
  const chooseIcon = async (id: IconId) => {
    const it = ICONS.find((x) => x.id === id)!;
    if (locked(it)) return router.push('/plus');
    if (!iconsAvailable())
      return Alert.alert(tr('Needs the latest version'), tr('Update Daily Ritual from TestFlight or the App Store to change the icon.'));
    if (await setIcon(id)) setIconState(id);
  };

  const grid = THEMES.filter((x) => x.id !== 'auto');
  return (
    <SheetBody style={{ padding: 16, gap: 16, paddingBottom: 120 }}>
      <SheetDone />
      <Preview t={t} name={name} />

      <View style={styles.grid}>
        {grid.map((x) => (
          <Tile key={x.id} t={x} on={picked === x.id} locked={locked(x)} onPress={() => pick(x.id)} />
        ))}
      </View>

      <Pressable
        onPress={() => pick('auto')}
        accessibilityRole="radio"
        accessibilityState={{ checked: picked === 'auto' }}
        style={({ pressed }) => [styles.autoRow, picked === 'auto' && styles.autoOn, pressed && { opacity: 0.8 }]}>
        <View style={styles.autoSwatch}>
          <View style={[styles.half, { backgroundColor: '#F7F6F9' }]} />
          <View style={[styles.half, { backgroundColor: '#0F0E12' }]} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.autoTitle}>{tr('Auto')}</Text>
          <Text style={styles.autoSub}>{onDevice(tr('Pearl by day, Midnight at night, following your iPhone'))}</Text>
        </View>
        {picked === 'auto' ? <Icon name="checkmark" size={16} color={colors.text} /> : null}
      </Pressable>

      {picked !== wearing ? (
        <Animated.View entering={FadeIn.duration(200)}>
          <Pressable
            onPress={use}
            accessibilityRole="button"
            style={({ pressed }) => [styles.cta, pressed && { transform: [{ scale: 0.98 }] }]}>
            <Text style={styles.ctaText}>
              {locked(t) ? tr('Use {name} with Plus', { name: tr(t.name) }) : tr('Use {name}', { name: tr(t.name) })}
            </Text>
          </Pressable>
        </Animated.View>
      ) : (
        <Text style={styles.wearing}>{tr('You’re using {name}', { name: tr(t.name) })}</Text>
      )}

      <Text style={styles.h2}>{tr('App icon')}</Text>
      <View style={styles.icons}>
        {ICONS.map((it) => (
          <Pressable
            key={it.id}
            onPress={() => chooseIcon(it.id)}
            accessibilityRole="radio"
            accessibilityState={{ checked: icon === it.id }}
            accessibilityLabel={`${tr(it.name)}${it.plus ? ', Plus' : ''}`}
            style={({ pressed }) => [styles.iconCell, pressed && { transform: [{ scale: 0.95 }] }]}>
            <View style={[styles.iconWrap, icon === it.id && styles.iconOn]}>
              <Image source={it.image} style={styles.iconImg} />
              {locked(it) ? (
                <View style={[styles.lock, { left: 4, bottom: 4 }]}>
                  <Icon name="lock.fill" size={9} color="#FFFFFF" />
                </View>
              ) : null}
            </View>
            <Text style={styles.iconName}>
              {tr(it.name)}
              {it.plus ? <Text style={styles.plusTag}> · Plus</Text> : null}
            </Text>
          </Pressable>
        ))}
      </View>

    </SheetBody>
  );
}

const styles = StyleSheet.create({
  preview: { height: 170, borderRadius: 26, borderCurve: 'continuous', overflow: 'hidden', padding: 18, gap: 4 },
  previewEyebrow: { ...font.bold, fontSize: 11, letterSpacing: 0.8 },
  previewTitle: { ...font.semibold, fontSize: 22, letterSpacing: -0.4 },
  previewRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 'auto' },
  previewCard: { borderRadius: 16, padding: 10, gap: 2, width: 150 },
  previewLabel: { ...font.bold, fontSize: 10, letterSpacing: 0.6 },
  previewName: { ...font.semibold, fontSize: 16 },
  previewBtn: { alignSelf: 'flex-start', marginTop: 4, height: 26, paddingHorizontal: 12, borderRadius: 13, justifyContent: 'center' },
  previewBtnText: { ...font.semibold, fontSize: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { width: '31%', flexGrow: 1, gap: 6 },
  swatch: { height: 92, borderRadius: 20, borderCurve: 'continuous', overflow: 'hidden' },
  swatchLine: { borderWidth: 1, borderColor: colors.line2 },
  swatchOn: { borderWidth: 3, borderColor: colors.ink },
  miniCard: { position: 'absolute', left: 10, top: 10, right: 10, height: 30, borderRadius: 9 },
  dot: { position: 'absolute', right: 10, bottom: 10, width: 26, height: 26, borderRadius: 13 },
  lock: {
    position: 'absolute',
    left: 10,
    bottom: 10,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(22,20,26,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileName: { ...font.bold, fontSize: 13, color: colors.text },
  freeTag: { ...font.semibold, color: colors.dim },
  plusTag: { ...font.bold, color: colors.rose },
  autoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 20,
    borderCurve: 'continuous',
    backgroundColor: colors.card,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  autoOn: { borderColor: colors.ink },
  autoSwatch: { width: 40, height: 40, borderRadius: 12, overflow: 'hidden', flexDirection: 'row', borderWidth: 1, borderColor: colors.line2 },
  half: { flex: 1 },
  autoTitle: { ...font.bold, fontSize: 15, color: colors.text },
  autoSub: { ...font.medium, fontSize: 13, color: colors.muted, marginTop: 1 },
  h2: { ...font.bold, fontSize: 17, color: colors.text, marginTop: 4, paddingHorizontal: 4 },
  icons: { flexDirection: 'row', justifyContent: 'space-between' },
  iconCell: { alignItems: 'center', gap: 6, width: '24%' },
  iconWrap: { width: 64, height: 64, borderRadius: 16, borderCurve: 'continuous', overflow: 'hidden', borderWidth: 1, borderColor: colors.line2 },
  iconOn: { borderWidth: 3, borderColor: colors.ink },
  iconImg: { width: '100%', height: '100%' },
  iconName: { ...font.semibold, fontSize: 12, color: colors.text },
  cta: {
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  ctaText: { ...font.semibold, fontSize: 16, color: colors.onInk },
  wearing: { ...font.semibold, fontSize: 14, color: colors.muted, textAlign: 'center', marginVertical: 4 },
});
