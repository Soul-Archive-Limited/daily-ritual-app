import { useSQLiteContext } from 'expo-sqlite';
import { useEffect } from 'react';
import { Appearance } from 'react-native';

import { getKv } from '@/db/repo';
import { readSavedTheme } from '@/theme/saved';
import { setThemeNextLaunch } from '@/theme/useTheme';

/** The old Light / Dark / Match iPhone setting, replaced by themes. */
type AppearanceMode = 'system' | 'light' | 'dark';

/** Carries an old Light or Dark choice over to Pearl or Midnight, once, without a restart. */
export function AppearanceLoader() {
  const db = useSQLiteContext();
  useEffect(() => {
    if (readSavedTheme()) return;
    getKv<AppearanceMode>(db, 'appearance').then((m) => {
      if (m !== 'light' && m !== 'dark') return;
      // Pearl and Midnight are the usual light and dark colours: only the mode needs setting now.
      Appearance.setColorScheme(m);
      setThemeNextLaunch(m === 'light' ? 'pearl' : 'midnight');
    });
  }, [db]);
  return null;
}
