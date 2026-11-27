import { Directory, Paths } from 'expo-file-system';
import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import type { SQLiteDatabase } from 'expo-sqlite';

import { resetIcon } from '@/plus/icons';
import { forgetTheme } from '@/theme/useTheme';
import { clearWidgets } from '@/widgets/clear';

/**
 * Erase everything this app keeps on the phone: the log, routine, settings, rewards, photos and scheduled
 * reminders, and what the widgets show. The app then opens on setup as if newly installed. (A synced account is deleted separately.)
 */
export async function eraseEverything(db: SQLiteDatabase) {
  await db.withTransactionAsync(async () => {
    for (const t of ['days', 'steps', 'checkins', 'weighins', 'shelf', 'reviews', 'outbox', 'kv'])
      await db.runAsync(`DELETE FROM ${t}`);
  });
  for (const name of ['checkins', 'products']) {
    const d = new Directory(Paths.document, name);
    if (d.exists) d.delete();
  }
  await Notifications.cancelAllScheduledNotificationsAsync().catch(() => {});
  // Home and Lock Screen widgets and any Live Activity show nothing of the old routine.
  await clearWidgets();
  // Signs this phone out too (the account itself stays until deleted).
  await SecureStore.deleteItemAsync('sync.session').catch(() => {});
  // Back to the usual look and icon. (A Plus purchase belongs to the Apple Account and stays.)
  forgetTheme();
  await resetIcon().catch(() => {});
}
