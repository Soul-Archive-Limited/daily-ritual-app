import * as Haptics from 'expo-haptics';
import type { SFSymbol } from 'expo-symbols';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { PanResponder, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { Icon } from '@/components/bits';
import { colors, font } from '@/theme/tokens';
import { tr } from '@/i18n';

export type MoreTab = { id: string; label: string; icon: SFSymbol; color: string; badge?: boolean; body: ReactNode };

/**
 * Water, quests, sun, activity and restock as tabs over one card, so Today shows one of them at a time
 * instead of a long column of cards.
 */
export function MoreToday({ tabs, show }: { tabs: MoreTab[]; /** Switch to this tab (the tour uses it) */ show?: string }) {
  const [sel, setSel] = useState(tabs[0]?.id);
  // Follow `show` when it changes, without fighting the person's own taps afterwards.
  const [shown, setShown] = useState(show);
  if (show !== shown) {
    setShown(show);
    if (show && tabs.some((x) => x.id === show)) setSel(show);
  }
  // Swipe the card sideways to go to the next or previous tab.
  const latest = useRef({ tabs, sel });
  useLayoutEffect(() => {
    latest.current = { tabs, sel };
  });
  // The handlers only read `latest` inside touch callbacks, never during render.
  // eslint-disable-next-line react-hooks/refs
  const [swipe] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dx) > 24 && Math.abs(g.dx) > Math.abs(g.dy) * 2,
      onPanResponderRelease: (_, g) => {
        const { tabs: t, sel: cur } = latest.current;
        const i = Math.max(0, t.findIndex((x) => x.id === cur));
        const next = g.dx < -40 ? i + 1 : g.dx > 40 ? i - 1 : i;
        if (next !== i && t[next]) {
          Haptics.selectionAsync();
          setSel(t[next].id);
        }
      },
    }),
  );
  if (!tabs.length) return null;
  const cur = tabs.find((x) => x.id === sel) ?? tabs[0];
  const at = tabs.indexOf(cur);
  return (
    <View style={{ gap: 10 }}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.scroller}
        contentContainerStyle={styles.row}
        accessibilityRole="tablist">
        {tabs.map((x) => {
          const on = x.id === cur.id;
          return (
            <Pressable
              key={x.id}
              onPress={() => {
                Haptics.selectionAsync();
                setSel(x.id);
              }}
              accessibilityRole="tab"
              accessibilityLabel={x.label}
              accessibilityState={{ selected: on }}
              style={({ pressed }) => [styles.tab, on && styles.tabOn, pressed && { transform: [{ scale: 0.96 }] }]}>
              <Icon name={x.icon} size={15} color={on ? colors.onInk : x.color} />
              {/* Only the open tab spells its name, so all five fit on one line. */}
              {on ? <Text style={[styles.label, { color: colors.onInk }]}>{tr(x.label)}</Text> : null}
              {x.badge ? <View style={styles.badge} /> : null}
            </Pressable>
          );
        })}
      </ScrollView>
      <Animated.View key={cur.id} entering={FadeIn.duration(200)} {...swipe.panHandlers}>
        {cur.body}
      </Animated.View>
      {tabs.length > 1 ? (
        <View style={styles.dots} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {tabs.map((x, i) => (
            <View key={x.id} style={[styles.dot, i === at && styles.dotOn]} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  scroller: { marginHorizontal: -16 },
  row: { gap: 8, paddingHorizontal: 16 },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    minWidth: 44,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: colors.card,
  },
  tabOn: { backgroundColor: colors.ink },
  label: { ...font.semibold, fontSize: 14, color: colors.text },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.line2 },
  dotOn: { width: 18, backgroundColor: colors.text },
  badge: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.gold, marginLeft: 2 },
});
