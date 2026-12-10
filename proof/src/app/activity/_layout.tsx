import { Stack } from 'expo-router';

import { colors } from '@/theme';

export default function ActivityLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
      {/* No swipe-back while recording: it would end the activity by accident. */}
      <Stack.Screen name="live" options={{ gestureEnabled: false }} />
      <Stack.Screen name="checkin" options={{ gestureEnabled: false }} />
      <Stack.Screen name="gym" />
      <Stack.Screen name="result" />
    </Stack>
  );
}
