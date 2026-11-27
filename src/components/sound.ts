import { requireOptionalNativeModule } from 'expo-modules-core';

/**
 * The perfect-day chime. Plays only when the ring switch is on (it respects silent mode) and mixes
 * with music instead of stopping it. Builds made before the audio module simply stay quiet.
 */
export async function playPerfectDay() {
  if (!requireOptionalNativeModule('ExpoAudio')) return;
  try {
    const { createAudioPlayer, setAudioModeAsync } = await import('expo-audio');
    await setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' });
    const player = createAudioPlayer(require('@/assets/sounds/perfect-day.wav'));
    player.volume = 0.7;
    player.play();
    setTimeout(() => player.remove(), 4000);
  } catch {
    // No sound is fine.
  }
}
