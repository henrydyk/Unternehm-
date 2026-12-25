import { Stack } from 'expo-router';

import { colors } from '@/theme';

// A deep link to /profile or /start still has the feed underneath.
export const unstable_settings = { anchor: 'index' };

/**
 * No tab bar: the feed is home. Its header opens friends, challenges and the
 * profile; the round button at the bottom starts a proof.
 */
export default function MainLayout() {
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />;
}
