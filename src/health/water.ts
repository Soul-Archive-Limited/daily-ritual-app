// Water to Apple Health, when turned on in Profile (off until then; kept on this phone only).
// Health always holds the same total per day as the app: each change replaces Daily Ritual's own
// water samples for that day with one sample of the new total, so taking a glass back off works too.
import type { SQLiteDatabase } from 'expo-sqlite';

import { getKv, setKv } from '@/db/repo';
import { parseKey } from '@/logic/dates';

type HK = typeof import('@kingstinct/react-native-healthkit');
let hk: HK | null = null;
try {
  // Loaded lazily: a build without HealthKit (an older one updated over the air) simply doesn't offer it.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  hk = require('@kingstinct/react-native-healthkit') as HK;
} catch {
  hk = null;
}

const WATER = 'HKQuantityTypeIdentifierDietaryWater' as const;
const KEY = 'healthWater';

/** This phone and build can save to Apple Health. */
export function healthAvailable() {
  try {
    return !!hk && hk.isHealthDataAvailable();
  } catch {
    return false;
  }
}

export const healthWaterOn = (db: SQLiteDatabase) => getKv<boolean>(db, KEY).then((v) => !!v);

/** Turn saving on (asks iOS for permission the first time) or off. Returns whether it's on. */
export async function setHealthWater(db: SQLiteDatabase, on: boolean) {
  if (!on) {
    await setKv(db, KEY, false);
    return false;
  }
  if (!hk || !healthAvailable()) return false;
  try {
    await hk.requestAuthorization({ toShare: [WATER] });
  } catch {
    return false;
  }
  await setKv(db, KEY, true);
  return true;
}

const pending = new Map<string, ReturnType<typeof setTimeout>>();

/**
 * The day's water changed: after a short pause (quick taps add up first), make Health's total for
 * that day match. Quietly does nothing when it's off or not allowed.
 */
export function syncHealthWater(db: SQLiteDatabase, day: string, ml: number) {
  if (!hk) return;
  clearTimeout(pending.get(day));
  pending.set(
    day,
    setTimeout(async () => {
      pending.delete(day);
      try {
        if (!(await healthWaterOn(db)) || !hk) return;
        const start = parseKey(day);
        const end = new Date(start);
        end.setDate(end.getDate() + 1);
        // Only samples this app saved can be removed; others (another app, the Health app) stay.
        await hk.deleteObjects(WATER, { date: { startDate: start, endDate: end } });
        if (ml > 0) {
          const now = new Date();
          const at = now >= start && now < end ? now : new Date(end.getTime() - 60_000);
          await hk.saveQuantitySample(WATER, 'mL', ml, at, at);
        }
      } catch {
        // No permission or Health unavailable: the app's own log is what counts.
      }
    }, 1500),
  );
}
