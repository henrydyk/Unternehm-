import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { LanguageProvider, useLanguage, useReturnAfterLanguageChange } from '@/components/LanguageProvider';
import { OfflineBanner } from '@/components/OfflineBanner';
import { SessionProvider, useSession } from '@/data/session';
import { useReminderSync } from '@/hooks/useReminderSync';
import { colors } from '@/theme';

const navTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: colors.primary,
    background: colors.bg,
    card: colors.bg,
    text: colors.text,
    border: colors.border,
  },
};

function RootStack() {
  const { ready, userId } = useSession();
  useReminderSync(ready ? userId : null);
  useReturnAfterLanguageChange(ready && userId !== null);

  if (!ready) {
    return (
      <View style={styles.splash}>
        <ActivityIndicator color={colors.text} />
      </View>
    );
  }

  const signedIn = userId !== null;

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
      {/* Onboarding guard: without a profile, only onboarding is reachable. */}
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="(main)" />
        {/* No swipe-back: it would drop a running activity without asking. */}
        <Stack.Screen name="activity" options={{ gestureEnabled: false }} />
        <Stack.Screen name="post" />
        <Stack.Screen name="comments/[postId]" />
        <Stack.Screen name="react/[postId]" options={{ gestureEnabled: false }} />
        <Stack.Screen name="reactions/[postId]" />
        <Stack.Screen name="user/[id]" />
        <Stack.Screen name="day/[userId]/[date]" />
        <Stack.Screen name="start" />
        <Stack.Screen name="add/[username]" />
        <Stack.Screen name="scan" />
        <Stack.Screen name="share/[postId]" />
        <Stack.Screen name="recap/[month]" />
        <Stack.Screen name="challenge/[id]" />
        <Stack.Screen name="sponsored/[id]" />
        <Stack.Screen name="challenge/new" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="moderation" />
        <Stack.Screen name="inbox" />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="onboarding" />
      </Stack.Protected>
    </Stack>
  );
}

/** A new language redraws every screen: the navigator remounts with it. */
function KeyedRootStack() {
  const { language } = useLanguage();
  return <RootStack key={language} />;
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider value={navTheme}>
        <LanguageProvider>
          <SessionProvider>
            <StatusBar style="light" />
            <KeyedRootStack />
            <OfflineBanner />
          </SessionProvider>
        </LanguageProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  splash: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
});
