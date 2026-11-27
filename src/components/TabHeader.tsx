import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useStore } from '@/data/store';
import { useRewards } from '@/data/useRewards';
import { colors, font } from '@/theme/tokens';

import { Avatar } from './Avatar';
import { tr } from '@/i18n';

/**
 * The top of every tab: its title on the left, any buttons for that page, then your ranked avatar,
 * which opens Profile from anywhere in the app.
 */
export function TabHeader({ title, children }: { title: string; children?: ReactNode }) {
  const s = useStore();
  const level = useRewards()?.level.n;
  return (
    <View style={styles.head}>
      <Text style={styles.title} accessibilityRole="header" numberOfLines={1}>
        {tr(title)}
      </Text>
      {children}
      <Pressable
        onPress={() => router.push('/profile')}
        accessibilityRole="button"
        accessibilityLabel={tr('Profile and settings')}
        hitSlop={6}
        style={({ pressed }) => pressed && { transform: [{ scale: 0.94 }] }}>
        <Avatar id={s?.config.look?.outfit} level={level} size={44} badge={!s?.config.calm} />
      </Pressable>
    </View>
  );
}

/** A round button that sits in a TabHeader (pack, add…). */
export function HeaderButton({
  onPress,
  label,
  on,
  children,
}: {
  onPress: () => void;
  label: string;
  on?: boolean;
  children: ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.round, on && styles.roundOn, pressed && styles.pressed]}>
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6, marginBottom: 2 },
  title: { ...font.bold, fontSize: 34, letterSpacing: -0.6, color: colors.text, flex: 1 },
  round: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line2,
  },
  roundOn: { backgroundColor: colors.sage, borderColor: colors.sage },
  pressed: { transform: [{ scale: 0.94 }], opacity: 0.85 },
});
