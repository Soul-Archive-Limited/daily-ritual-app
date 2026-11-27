import { Image } from 'expo-image';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { photoIndex, stepKind } from '@/logic/stepKind';
import type { SlotId } from '@/theme/tokens';

import { STEP_PHOTOS } from './stepPhotos';

type StepLike = { id: string; name: string; product?: string; type?: string; slot?: SlotId | string };

/**
 * The photo for a step on a given day: matches what the step is and changes from day to day.
 * Pass the day's other steps (`among`) so steps of the same kind in one routine get different photos.
 */
export function stepPhoto(step: StepLike, day: string, among?: StepLike[]) {
  const set = STEP_PHOTOS[stepKind(step)];
  return set[photoIndex(step, day, set.length, among)];
}

/** A step's photo as a rounded tile. */
export function StepPhoto({
  step,
  day,
  size,
  height,
  radius = 15,
  style,
  among,
}: {
  step: StepLike;
  day: string;
  /** The routine's other steps that day, so no two steps share a photo */
  among?: StepLike[];
  size: number;
  height?: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View
      style={[styles.box, { width: size, height: height ?? size, borderRadius: radius }, style]}
      accessible={false}
      importantForAccessibility="no-hide-descendants">
      <Image source={stepPhoto(step, day, among)} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { overflow: 'hidden', borderCurve: 'continuous' },
});
