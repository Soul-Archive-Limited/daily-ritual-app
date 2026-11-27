import { useEffect, useState } from 'react';
import { AppState, StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { FullWindowOverlay } from 'react-native-screens';
import { scheduleOnRN } from 'react-native-worklets';

import { useStore } from '@/data/store';
import { randomGreeting } from '@/logic/greetings';

import { AuraCover } from './Intro';
import { promptOpen } from './systemPrompt';

/**
 * While the app is in the app switcher or in the background, cover it with Lune, the app name and a
 * fresh greeting ("Welcome back…"), which also keeps the routine private. Fades away on return.
 */
export function AppCover() {
  const name = useStore()?.config.name || undefined;
  const [pair, setPair] = useState<readonly [string, string] | null>(null);
  const fade = useSharedValue(1);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') {
        fade.value = withTiming(0, { duration: 320 }, (ok) => {
          if (ok) scheduleOnRN(setPair, null);
        });
      } else if (!promptOpen()) {
        fade.value = 1;
        setPair((p) => p ?? randomGreeting());
      }
    });
    return () => sub.remove();
  }, [fade]);

  const st = useAnimatedStyle(() => ({ opacity: fade.value }));
  if (!pair) return null;
  return (
    <FullWindowOverlay>
      <Animated.View style={[StyleSheet.absoluteFill, st]} pointerEvents="none">
        <AuraCover pair={pair} name={name} />
      </Animated.View>
    </FullWindowOverlay>
  );
}
