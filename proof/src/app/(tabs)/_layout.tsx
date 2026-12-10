import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router/js-tabs';
import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';

import { t } from '@/i18n';
import { colors } from '@/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

function icon(active: IconName, inactive: IconName) {
  function TabIcon({ color, focused }: { color: ColorValue; focused: boolean }) {
    // Icons need a plain string color.
    const tint = typeof color === 'string' ? color : colors.textMuted;
    return <Ionicons name={focused ? active : inactive} size={26} color={tint} />;
  }
  return TabIcon;
}

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: { backgroundColor: colors.bg, borderTopColor: colors.border },
        tabBarLabelStyle: { fontWeight: '700' },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: t.tabs.feed, tabBarIcon: icon('flash', 'flash-outline') }} />
      <Tabs.Screen
        name="start"
        options={{ title: t.tabs.start, tabBarIcon: icon('add-circle', 'add-circle-outline') }}
      />
      <Tabs.Screen
        name="challenges"
        options={{ title: t.tabs.challenges, tabBarIcon: icon('trophy', 'trophy-outline') }}
      />
      <Tabs.Screen
        name="profile"
        options={{ title: t.tabs.profile, tabBarIcon: icon('person-circle', 'person-circle-outline') }}
      />
    </Tabs>
  );
}
