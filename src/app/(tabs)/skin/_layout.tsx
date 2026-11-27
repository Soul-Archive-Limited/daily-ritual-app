import { Stack } from 'expo-router';

import { tabStackOptions } from '@/components/nav';
import { tr } from '@/i18n';

export default function SkinLayout() {
  return (
    <Stack screenOptions={tabStackOptions}>
      <Stack.Screen name="index" options={{ title: tr('Skin'), headerShown: false }} />
    </Stack>
  );
}
