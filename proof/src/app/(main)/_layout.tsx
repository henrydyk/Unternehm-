import { Tabs } from 'expo-router/js-tabs';

import { MainTabBar } from '@/components/MainTabBar';
import { t } from '@/i18n';
import { colors } from '@/theme';

// A deep link to /profile or /friends still opens with the feed as home.
export const unstable_settings = { anchor: 'index' };

/**
 * Feed, friends, challenges and profile, with a labeled bar at the bottom.
 * The shutter in the bar opens /start (outside the tabs, no bar there).
 */
export default function MainLayout() {
  return (
    <Tabs
      tabBar={(props) => <MainTabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg } }}
    >
      <Tabs.Screen name="index" options={{ title: t.tabs.feed }} />
      <Tabs.Screen name="friends" options={{ title: t.tabs.friends }} />
      <Tabs.Screen name="challenges" options={{ title: t.tabs.challenges }} />
      <Tabs.Screen name="profile" options={{ title: t.tabs.profile }} />
    </Tabs>
  );
}
