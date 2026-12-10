import { Stack } from 'expo-router';

import { PostDraftProvider } from '@/hooks/postDraft';
import { colors } from '@/theme';

/** Camera (back, then front) → preview → post. Photos stay in memory until posted. */
export default function PostLayout() {
  return (
    <PostDraftProvider>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Screen name="camera" />
        <Stack.Screen name="preview" />
      </Stack>
    </PostDraftProvider>
  );
}
