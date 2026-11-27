import { useSQLiteContext } from 'expo-sqlite';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { FullWindowOverlay } from 'react-native-screens';

import { Icon } from '@/components/bits';
import { getKv, setKv } from '@/db/repo';
import { tr } from '@/i18n';
import { colors, font } from '@/theme/tokens';

/** Kept on this device only, never synced: a lock belongs to the phone, not the account. */
const KEY = 'appLock';
/** Back within this long (app switcher, a quick reply) and it stays open. */
const GRACE_MS = 60_000;

type Lock = { on: boolean; setOn: (v: boolean) => Promise<boolean>; canLock: () => Promise<boolean> };
const Ctx = createContext<Lock>({ on: false, setOn: async () => false, canLock: async () => false });
export const useAppLock = () => useContext(Ctx);

// Loaded lazily: an older build that gets this code over the air has no Face ID module, and then the
// lock simply isn't offered instead of the app failing to start.
type LA = typeof import('expo-local-authentication');
let la: LA | null = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  la = require('expo-local-authentication') as LA;
} catch {
  la = null;
}
/** Whether this phone has Face ID or a passcode to lock with. */
const canLock = async () => !!la && (await la.getEnrolledLevelAsync()) !== la.SecurityLevel.NONE;

/** Whether this build can lock at all. */
export const lockAvailable = () => !!la;

const ask = async (reason: string) =>
  !!la && (await la.authenticateAsync({ promptMessage: reason, cancelLabel: tr('Cancel') })).success;

/**
 * Optional Face ID / passcode lock. Off by default. When on, the app opens locked and locks again
 * after a minute in the background; nothing of the routine, photos or notes shows until unlocked.
 */
export function AppLockProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const [on, setOnState] = useState<boolean | null>(null);
  const [locked, setLocked] = useState(true);
  const leftAt = useRef<number | null>(null);
  const busy = useRef(false);

  const unlock = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      if (await ask(tr('Unlock Daily Ritual'))) setLocked(false);
    } finally {
      busy.current = false;
    }
  }, []);

  useEffect(() => {
    getKv<boolean>(db, KEY).then((v) => {
      const lockOn = !!v && !!la;
      setOnState(lockOn);
      if (!lockOn) setLocked(false);
    });
  }, [db]);

  // Ask straight away on launch when the lock is on.
  useEffect(() => {
    if (on && locked && AppState.currentState === 'active') void unlock();
  }, [on, locked, unlock]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      // Face ID itself sends the app to "inactive"; only real trips to the background count.
      if (st === 'background') leftAt.current = Date.now();
      if (st === 'active' && on && leftAt.current && Date.now() - leftAt.current >= GRACE_MS) {
        leftAt.current = null;
        setLocked(true);
      }
    });
    return () => sub.remove();
  }, [on]);

  const setOn = useCallback(
    async (v: boolean) => {
      // Turning it on or off needs Face ID or the passcode, so someone holding the phone can't remove it.
      if (!la || (await la.getEnrolledLevelAsync()) === la.SecurityLevel.NONE) return false;
      if (!(await ask(v ? tr('Turn on the lock') : tr('Turn off the lock')))) return false;
      await setKv(db, KEY, v);
      setOnState(v);
      setLocked(false);
      return true;
    },
    [db],
  );

  const show = on === null || (on && locked);
  return (
    <Ctx.Provider value={{ on: !!on, setOn, canLock }}>
      {children}
      {show ? (
        <FullWindowOverlay>
          <Animated.View entering={FadeIn.duration(200)} exiting={FadeOut.duration(260)} style={styles.cover}>
            {on ? (
              <>
                <View style={styles.mark}>
                  <Icon name="lock.fill" size={26} color={colors.onInk} />
                </View>
                <Text style={styles.title}>{tr('Daily Ritual is locked')}</Text>
                <Pressable
                  onPress={unlock}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.button, pressed && { transform: [{ scale: 0.97 }] }]}>
                  <Icon name="faceid" size={18} color={colors.onInk} />
                  <Text style={styles.buttonText}>{tr('Unlock')}</Text>
                </Pressable>
              </>
            ) : null}
          </Animated.View>
        </FullWindowOverlay>
      ) : null}
    </Ctx.Provider>
  );
}

const styles = StyleSheet.create({
  cover: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
    padding: 32,
  },
  mark: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { ...font.semibold, fontSize: 22, letterSpacing: -0.4, color: colors.text, textAlign: 'center' },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 54,
    paddingHorizontal: 28,
    borderRadius: 27,
    backgroundColor: colors.ink,
  },
  buttonText: { ...font.bold, fontSize: 16, color: colors.onInk },
});
