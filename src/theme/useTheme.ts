// Changing theme: save the choice, then restart the app so every screen starts in the new colours.
import { DevSettings } from 'react-native';

import { writeSavedTheme } from './saved';
import { currentTheme } from './tokens';
import type { ThemeId } from './themes';

async function restart() {
  if (__DEV__) return DevSettings.reload();
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    await (require('expo-updates') as typeof import('expo-updates')).reloadAsync();
  } catch {
    DevSettings.reload();
  }
}

/** Wear a theme: saved, then the app restarts in it (a short splash) and opens on Today. */
export function setTheme(id: ThemeId) {
  if (id === currentTheme().id) return;
  writeSavedTheme(id === 'auto' ? null : id);
  void restart();
}

/**
 * Change the theme for next launch without restarting now (Plus ended, Erase everything), so the
 * app never jumps under someone's finger.
 */
export function setThemeNextLaunch(id: ThemeId) {
  writeSavedTheme(id === 'auto' ? null : id);
}

/** Back to Auto from the next launch (Erase everything). */
export const forgetTheme = () => writeSavedTheme(null);

/** The theme being worn. */
export const useThemeId = () => currentTheme().id;
