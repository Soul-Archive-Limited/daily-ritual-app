import { router } from 'expo-router';
import { ActivityIndicator, Alert, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';

import { AuraBackdrop } from '@/components/glow/AuraBackdrop';
import { Lune } from '@/components/Lune';
import { useStore } from '@/data/store';
import { photoCount, pickBackup, restorePhotos } from '@/db/backup';
import { font } from '@/theme/tokens';
import { tr } from '@/i18n';

export type RestoreState = 'busy' | 'done' | 'failed' | null;

/**
 * Full screen while an account's routine comes back onto this phone: Lune waits with you, then says
 * it's done (with an offer to bring photos back from a backup file), or offers to try again.
 */
export function RestoringOverlay({
  state,
  onRetry,
  onClose,
}: {
  state: RestoreState;
  onRetry: () => void;
  onClose: () => void;
}) {
  const s = useStore();
  if (!state) return null;

  const photos = async () => {
    try {
      const data = await pickBackup();
      if (!data) return;
      if (!photoCount(data)) return Alert.alert(tr('No photos in that backup'), tr('Try a backup made with “Include photos” on.'));
      const n = await restorePhotos(data);
      await s?.reloadAll();
      Alert.alert(tr('Photos restored'), `${n} ${n === 1 ? tr('photo is') : tr('photos are')} back.`);
    } catch (e) {
      Alert.alert(tr('Couldn’t restore'), e instanceof Error ? e.message : tr('Try another file.'));
    }
  };

  const goToday = () => {
    onClose();
    if (router.canDismiss()) router.dismissAll();
    setTimeout(() => router.navigate('/'), 60);
  };

  return (
    <Modal visible animationType="fade" presentationStyle="fullScreen" statusBarTranslucent>
      <View style={styles.screen}>
        <AuraBackdrop />
        <Animated.View entering={FadeIn.duration(300)} style={styles.center}>
          <Lune mood={state === 'done' ? 'cheer' : state === 'failed' ? 'worried' : 'happy'} size={170} />
          {state === 'busy' ? (
            <>
              <Text style={styles.title} accessibilityRole="header">
                {tr('Bringing your routine back…')}
              </Text>
              <Text style={styles.text}>{tr('Your steps, products, days and check-ins are coming from your account.')}</Text>
              <ActivityIndicator color="#FFFFFF" size="large" style={{ marginTop: 22 }} accessibilityLabel={tr('Restoring')} />
            </>
          ) : state === 'done' ? (
            <Animated.View entering={FadeInDown.duration(360)} style={styles.done}>
              <Text style={styles.title} accessibilityRole="header">
                {tr('Your routine is back')}
              </Text>
              <Text style={styles.text}>
                {tr('{v} steps and {length} logged days, just as you left them. Photos aren’t kept in your account: bring them back from a backup file if you have one.', { v: s?.steps.length ?? 0, length: Object.keys(s?.days ?? {}).length })}
              </Text>
              <Pressable onPress={goToday} accessibilityRole="button" style={({ pressed }) => [styles.solid, pressed && { opacity: 0.85 }]}>
                <Text style={styles.solidText}>{tr('Go to Today')}</Text>
              </Pressable>
              <Pressable onPress={photos} accessibilityRole="button" style={styles.link} hitSlop={8}>
                <Text style={styles.linkText}>{tr('Bring back photos from a backup file')}</Text>
              </Pressable>
            </Animated.View>
          ) : (
            <Animated.View entering={FadeInDown.duration(360)} style={styles.done}>
              <Text style={styles.title} accessibilityRole="header">
                {tr('Couldn’t finish')}
              </Text>
              <Text style={styles.text}>
                {tr('The connection dropped. Your account is safe and nothing is lost there. Try again when you’re online.')}
              </Text>
              <Pressable onPress={onRetry} accessibilityRole="button" style={({ pressed }) => [styles.solid, pressed && { opacity: 0.85 }]}>
                <Text style={styles.solidText}>{tr('Try again')}</Text>
              </Pressable>
            </Animated.View>
          )}
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F4C7E0' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28 },
  done: { alignItems: 'center', width: '100%' },
  title: { ...font.serif, fontSize: 38, lineHeight: 42, color: '#FFFFFF', textAlign: 'center', marginTop: 18 },
  text: { ...font.regular, fontSize: 16, lineHeight: 22, color: 'rgba(255,255,255,0.94)', textAlign: 'center', marginTop: 10 },
  solid: {
    marginTop: 26,
    minHeight: 54,
    alignSelf: 'stretch',
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  solidText: { ...font.semibold, fontSize: 17, color: '#121214' },
  link: { minHeight: 44, justifyContent: 'center', marginTop: 8 },
  linkText: { ...font.semibold, fontSize: 15, color: '#FFFFFF' },
});
