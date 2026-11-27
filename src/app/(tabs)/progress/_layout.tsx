import { Stack } from 'expo-router';

import { tabStackOptions } from '@/components/nav';
import { tr } from '@/i18n';

export default function ProgressLayout() {
  return (
    <Stack screenOptions={tabStackOptions}>
      <Stack.Screen name="index" options={{ title: tr('Progress'), headerShown: false }} />
    </Stack>
  );
}
