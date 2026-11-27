import { router, Stack } from 'expo-router';
import { tr } from '@/i18n';

/** The "Done" button at the top right of a sheet. */
export function SheetDone({ label = tr('Done'), onPress }: { label?: string; onPress?: () => void }) {
  return (
    <Stack.Toolbar placement="right">
      <Stack.Toolbar.Button variant="done" onPress={onPress ?? (() => router.back())}>
        {tr(label)}
      </Stack.Toolbar.Button>
    </Stack.Toolbar>
  );
}
