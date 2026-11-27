import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { TabList, Tabs, TabSlot, TabTrigger, type TabTriggerSlotProps } from 'expo-router/ui';
import type { SFSymbol } from 'expo-symbols';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/bits';
import { useLayout } from '@/components/layout';
import { tr } from '@/i18n';
import { AURA, colors, font } from '@/theme/tokens';

type TabDef = { name: string; href: '/' | '/routine' | '/shelf' | '/progress'; label: string; icon: SFSymbol; on: SFSymbol };

const LEFT: TabDef[] = [
  { name: '(today)', href: '/', label: 'Today', icon: 'sun.max', on: 'sun.max.fill' },
  { name: 'routine', href: '/routine', label: 'Routines', icon: 'list.bullet.rectangle', on: 'list.bullet.rectangle.fill' },
];
const RIGHT: TabDef[] = [
  { name: 'shelf', href: '/shelf', label: 'Shelf', icon: 'shippingbox', on: 'shippingbox.fill' },
  { name: 'progress', href: '/progress', label: 'Glow', icon: 'sparkles', on: 'sparkles' },
];

const SPRING = { damping: 14, stiffness: 260, mass: 0.6 };

/** One tab: icon over a short label; the open one is ink and gives a small pop when chosen. */
function TabButton({ def, isFocused, onPress, ref: _ref, ...rest }: TabTriggerSlotProps & { def: TabDef }) {
  const scale = useSharedValue(1);
  useEffect(() => {
    if (isFocused) scale.set(withSequence(withTiming(0.86, { duration: 90 }), withSpring(1, SPRING)));
  }, [isFocused, scale]);
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  const tint = isFocused ? colors.text : colors.dim;
  return (
    <Pressable
      {...rest}
      onPress={(e) => {
        if (!isFocused) Haptics.selectionAsync();
        onPress?.(e);
      }}
      accessibilityRole="tab"
      accessibilityState={{ selected: !!isFocused }}
      accessibilityLabel={tr(def.label)}
      style={({ pressed }) => [styles.tab, pressed && { opacity: 0.7 }]}>
      <Animated.View style={pop}>
        <Icon name={isFocused ? def.on : def.icon} size={21} color={tint} />
      </Animated.View>
      <Text style={[styles.label, { color: tint }, isFocused && styles.labelOn]} numberOfLines={1}>
        {tr(def.label)}
      </Text>
    </Pressable>
  );
}

/** A sidebar row on iPad: icon and label side by side; the open one is an ink pill. */
function SideButton({ def, isFocused, onPress, ref: _ref, ...rest }: TabTriggerSlotProps & { def: TabDef }) {
  return (
    <Pressable
      {...rest}
      onPress={(e) => {
        if (!isFocused) Haptics.selectionAsync();
        onPress?.(e);
      }}
      accessibilityRole="tab"
      accessibilityState={{ selected: !!isFocused }}
      style={({ pressed }) => [styles.side, isFocused && styles.sideOn, pressed && { opacity: 0.75 }]}>
      <Icon name={isFocused ? def.on : def.icon} size={20} color={isFocused ? colors.onInk : colors.muted} />
      <Text style={[styles.sideLabel, { color: isFocused ? colors.onInk : colors.muted }]}>{tr(def.label)}</Text>
    </Pressable>
  );
}

/** The scan actions as plain rows in the iPad sidebar (no action sheet needed with room to spare). */
function SideAction({ icon, label, onPress }: { icon: SFSymbol; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.side, pressed && { opacity: 0.75 }]}>
      <Icon name={icon} size={20} color={colors.muted} />
      <Text style={[styles.sideLabel, { color: colors.muted }]}>{label}</Text>
    </Pressable>
  );
}

/** The big round button rising out of the middle of the bar: everything that starts with the camera. */
function ScanButton() {
  const press = useSharedValue(1);
  const st = useAnimatedStyle(() => ({ transform: [{ scale: press.get() }] }));
  const open = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push('/scan');
  };
  return (
    <View style={styles.tab}>
      {/* The bar swells up into a soft frosted bump here, so the button grows out of it. */}
      <View style={styles.bump} pointerEvents="none">
        <BlurView intensity={60} tint="systemThickMaterial" style={StyleSheet.absoluteFill} />
      </View>
      <Pressable
        onPress={open}
        onPressIn={() => press.set(withTiming(0.92, { duration: 90 }))}
        onPressOut={() => press.set(withSpring(1, SPRING))}
        accessibilityRole="button"
        accessibilityLabel={tr('Scan')}
        accessibilityHint={tr('Skin check-in, skin history or add a product')}>
        <Animated.View style={[styles.scan, st]}>
          <Icon name="viewfinder" size={26} color={colors.onInk} />
        </Animated.View>
      </Pressable>
    </View>
  );
}

/**
 * A floating frosted pill: Today, Routines, the raised black scan button, Shelf and Glow. Skin has no tab of
 * its own any more; it opens from the scan button and from the Skin cards.
 */
export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const { regular } = useLayout();
  // A full-width iPad window gets a sidebar instead of the floating bar, like the design's iPad page.
  if (regular)
    return (
      <Tabs style={styles.split}>
        <TabList asChild>
          <View style={StyleSheet.flatten([styles.sidebar, { marginTop: insets.top + 12, marginBottom: insets.bottom + 16 }])}>
            <View style={styles.brand}>
              <LinearGradient colors={AURA} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.mark}>
                <View style={styles.markHole} />
              </LinearGradient>
              <Text style={styles.brandText}>Daily Ritual</Text>
            </View>
            {[...LEFT, ...RIGHT].map((d) => (
              <TabTrigger key={d.name} name={d.name} href={d.href} asChild>
                <SideButton def={d} />
              </TabTrigger>
            ))}
            <View style={styles.sideGap} />
            <SideAction icon="magnifyingglass" label={tr('Search')} onPress={() => router.push('/search')} />
            <SideAction icon="faceid" label={tr('Skin check-in')} onPress={() => router.push('/checkin')} />
            <SideAction icon="photo.on.rectangle" label={tr('Skin history')} onPress={() => router.navigate('/skin')} />
            <SideAction icon="plus.viewfinder" label={tr('Add a product')} onPress={() => router.push('/product/new')} />
            <TabTrigger name="skin" href="/skin" style={styles.hidden} />
          </View>
        </TabList>
        <TabSlot style={styles.slot} />
      </Tabs>
    );
  return (
    <Tabs>
      <TabSlot />
      <TabList asChild>
        <View style={StyleSheet.flatten([styles.bar, { bottom: Math.max(insets.bottom - 6, 14) }])}>
          {/* Frosted glass clipped to the pill; the scan button and its bump rise above it. */}
          <View style={styles.glass} pointerEvents="none">
            <BlurView intensity={60} tint="systemThickMaterial" style={StyleSheet.absoluteFill} />
          </View>
          {LEFT.map((d) => (
            <TabTrigger key={d.name} name={d.name} href={d.href} asChild>
              <TabButton def={d} />
            </TabTrigger>
          ))}
          <ScanButton />
          {RIGHT.map((d) => (
            <TabTrigger key={d.name} name={d.name} href={d.href} asChild>
              <TabButton def={d} />
            </TabTrigger>
          ))}
          {/* Still a route (links, notifications), just not on the bar. */}
          <TabTrigger name="skin" href="/skin" style={styles.hidden} />
        </View>
      </TabList>
    </Tabs>
  );
}

const BUMP = 84;

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 16,
    right: 16,
    height: 68,
    maxWidth: 520,
    alignSelf: 'center',
    borderRadius: 34,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    boxShadow: '0 16px 34px -14px rgba(22,20,26,0.3)',
  },
  glass: {
    ...StyleSheet.absoluteFill,
    borderRadius: 34,
    borderCurve: 'continuous',
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, minHeight: 56 },
  label: { ...font.semibold, fontSize: 11 },
  labelOn: { ...font.bold },
  bump: {
    position: 'absolute',
    top: -26,
    width: BUMP,
    height: BUMP,
    borderRadius: BUMP / 2,
    overflow: 'hidden',
  },
  // Ink, bigger than the tabs and lifted out of the bar; the frosted bump around it is its border.
  scan: {
    width: 64,
    height: 64,
    borderRadius: 32,
    marginTop: -30,
    // Black in light mode, light in dark mode: always the strongest contrast on the bar.
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 10px 20px -8px rgba(22,20,26,0.55)',
  },
  hidden: { display: 'none' },
  split: { flex: 1, flexDirection: 'row', backgroundColor: colors.bg },
  slot: { flex: 1 },
  sidebar: {
    flexDirection: 'column',
    justifyContent: 'flex-start',
    alignItems: 'stretch',
    width: 230,
    marginLeft: 16,
    padding: 14,
    paddingTop: 18,
    gap: 4,
    borderRadius: 30,
    borderCurve: 'continuous',
    backgroundColor: colors.card,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 10, paddingBottom: 18 },
  mark: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markHole: { width: 14, height: 14, borderRadius: 7, backgroundColor: colors.card },
  brandText: { ...font.bold, fontSize: 18, color: colors.text },
  side: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    height: 48,
    paddingHorizontal: 14,
    borderRadius: 16,
    borderCurve: 'continuous',
  },
  sideOn: { backgroundColor: colors.ink },
  sideLabel: { ...font.semibold, fontSize: 16 },
  sideGap: { height: 1, backgroundColor: colors.line, marginVertical: 12, marginHorizontal: 10 },
});
