import { Stack } from 'expo-router';

import { tabStackOptions } from '@/components/nav';
import { tr } from '@/i18n';

export default function ShelfLayout() {
  return (
    <Stack screenOptions={tabStackOptions}>
      <Stack.Screen name="index" options={{ title: tr('Shelf'), headerShown: false }} />
    </Stack>
  );
}
