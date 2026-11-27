import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type ColorValue } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import type { SFSymbol } from 'expo-symbols';

import { Icon, IconTile } from '@/components/bits';
import { Card } from '@/components/ui';
import { colors, font } from '@/theme/tokens';
import { tr } from '@/i18n';

/** A Profile section folded to one line (icon, title, a short summary); tap to open it. */
export function Fold({
  icon,
  color,
  title,
  summary,
  startOpen,
  children,
}: {
  icon: SFSymbol;
  color: ColorValue;
  title: string;
  summary?: string;
  startOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(!!startOpen);
  return (
    <Card style={styles.card}>
      <Pressable
        onPress={() => setOpen((v) => !v)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={title}
        accessibilityHint={summary}
        style={styles.head}>
        <IconTile name={icon} color={color} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.title}>{tr(title)}</Text>
          {summary && !open ? (
            <Text style={styles.summary} numberOfLines={1}>
              {summary}
            </Text>
          ) : null}
        </View>
        <View style={[styles.chev, open && { transform: [{ rotate: '180deg' }] }]}>
          <Icon name="chevron.down" size={13} color={colors.muted} />
        </View>
      </Pressable>
      {open ? (
        <Animated.View entering={FadeIn.duration(220)} style={styles.body}>
          {children}
        </Animated.View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { paddingVertical: 12 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  title: { ...font.semibold, fontSize: 17, color: colors.text },
  summary: { ...font.regular, fontSize: 13.5, color: colors.muted, marginTop: 1 },
  chev: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.fill,
  },
  body: { marginTop: 14 },
});
