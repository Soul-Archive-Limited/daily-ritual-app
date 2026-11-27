import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Icon } from '@/components/bits';
import type { SlotId } from '@/theme/tokens';

// Product photos (no faces, no brand labels) so every routine reads the same for anyone.
// Free Unsplash licence; sources in design/photos/CREDITS.md.
const PHOTOS: Partial<Record<SlotId, number>> = {
  am: require('../../../assets/images/rituals/am.jpg'),
  pm: require('../../../assets/images/rituals/pm.jpg'),
  health: require('../../../assets/images/rituals/health.jpg'),
};

// Fallback when a routine has no photo: a calm water tint.
const WATER = ['#CFE6F7', '#8DC5EA'] as const;

/** The small cover picture of a routine: a real photo, or the water tint for Health. */
export function RitualCover({
  slot,
  size,
  height,
  radius = 16,
  style,
}: {
  slot: SlotId;
  size: number;
  height?: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const box = { width: size, height: height ?? size, borderRadius: radius };
  const src = PHOTOS[slot];
  return (
    <View style={[styles.box, box, style]} accessible={false} importantForAccessibility="no-hide-descendants">
      {src ? (
        <Image source={src} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top" transition={0} />
      ) : (
        <>
          <LinearGradient colors={WATER} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
          <Icon name="drop.fill" size={Math.round(Math.min(size || 999, height ?? size) * 0.36)} color="#FFFFFF" />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { overflow: 'hidden', borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
});
