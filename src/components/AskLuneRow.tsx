import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/bits';
import { Lune } from '@/components/Lune';
import { onDevice, tr } from '@/i18n';
import { AURA, colors, font } from '@/theme/tokens';

/** "Ask Lune about your routine": the private, on-device coach. Sits in the raised scan button's sheet. */
export function AskLuneRow({ onPress }: { onPress?: () => void }) {
  return (
    <Pressable
      onPress={
        onPress ??
        (() => {
          Haptics.selectionAsync();
          router.push('/ask');
        })
      }
      accessibilityRole="button"
      accessibilityLabel={tr('Ask Lune about your routine')}
      style={({ pressed }) => [styles.row, pressed && { transform: [{ scale: 0.985 }] }]}>
      <View style={styles.ring}>
        <LinearGradient colors={AURA} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        <View style={styles.hole}>
          <Lune size={30} still />
        </View>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>{tr('Ask Lune about your routine')}</Text>
        <Text style={styles.sub} numberOfLines={1}>
          {onDevice(tr('“Can I use my acid tonight?” Answered privately on this iPhone.'))}
        </Text>
      </View>
      <Icon name="sparkles" size={16} color={colors.roseInk} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    paddingRight: 16,
    borderRadius: 24,
    borderCurve: 'continuous',
    backgroundColor: colors.card,
    boxShadow: '0 14px 32px -20px rgba(22,20,26,0.22)',
  },
  ring: { width: 46, height: 46, borderRadius: 23, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  hole: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  title: { ...font.semibold, fontSize: 15.5, color: colors.text },
  sub: { ...font.regular, fontSize: 13, color: colors.dim, marginTop: 2 },
});
