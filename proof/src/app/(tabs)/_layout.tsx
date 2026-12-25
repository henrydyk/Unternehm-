import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router/js-tabs';
import type { ComponentProps } from 'react';
import { StyleSheet, View, type ColorValue } from 'react-native';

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

/** The main action: always a volt button, so "start an activity" is easy to find. */
function StartIcon() {
  return (
    <View style={styles.start}>
      <Ionicons name="add" size={24} color={colors.accentText} />
    </View>
  );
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
        options={{ title: t.tabs.start, tabBarIcon: StartIcon }}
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

const styles = StyleSheet.create({
  start: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
