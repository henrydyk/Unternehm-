import { Stack } from 'expo-router';

import { OnboardingDraftProvider } from '@/hooks/onboardingDraft';
import { colors } from '@/theme';

export default function OnboardingLayout() {
  return (
    <OnboardingDraftProvider>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="birthdate" />
        <Stack.Screen name="username" />
        <Stack.Screen name="sports" />
        <Stack.Screen name="test-user" />
        <Stack.Screen name="blocked" options={{ gestureEnabled: false }} />
      </Stack>
    </OnboardingDraftProvider>
  );
}
