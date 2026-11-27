import { Stack } from 'expo-router';

import { tabStackOptions } from '@/components/nav';
import { tr } from '@/i18n';

export default function TodayLayout() {
  return (
    <Stack screenOptions={tabStackOptions}>
      <Stack.Screen name="index" options={{ title: tr('Today'), headerShown: false }} />
    </Stack>
  );
}
