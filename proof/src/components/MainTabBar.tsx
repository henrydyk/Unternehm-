import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect, type ComponentProps } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { FONT_SCALE, FontCap, Text } from '@/components/Text';
import { dataStore } from '@/data';
import { useFocusData } from '@/hooks/useFocusData';
import { t } from '@/i18n';
import { colors, spacing } from '@/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

/** Tab routes in bar order; the shutter sits between friends and challenges. */
const TABS: Record<string, { label: keyof typeof t.tabs; icon: IconName; iconActive: IconName }> = {
  index: { label: 'feed', icon: 'home-outline', iconActive: 'home' },
  friends: { label: 'friends', icon: 'people-outline', iconActive: 'people' },
  challenges: { label: 'challenges', icon: 'trophy-outline', iconActive: 'trophy' },
  profile: { label: 'profile', icon: 'person-circle-outline', iconActive: 'person-circle' },
};

/**
 * Bottom bar with a word under every icon, so it is clear where everything
 * is. In the middle a round shutter starts a proof (a screen of its own, the
 * activity flow has no bar).
 */
export function MainTabBar({ state, navigateToTab, emitter, insets }: BottomTabBarProps) {
  const router = useRouter();
  const { data: requests, refresh } = useFocusData(() => dataStore.listFriendRequests());
  const incoming = requests?.filter((r) => r.direction === 'incoming').length ?? 0;
  // Accepting on the friends tab should clear the badge right away.
  useEffect(() => {
    void refresh();
  }, [state.index, refresh]);

  const tab = (routeIndex: number) => {
    const route = state.routes[routeIndex];
    const config = route ? TABS[route.name] : undefined;
    if (!route || !config) return null;
    const focused = state.index === routeIndex;
    const badge = route.name === 'friends' && incoming > 0 ? (incoming > 9 ? '9+' : String(incoming)) : null;
    return (
      <FontCap max={FONT_SCALE.tight}>
        <Pressable
          key={route.key}
          onPress={() => {
            const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) {
              if (Platform.OS !== 'web') void Haptics.selectionAsync();
              navigateToTab(route.key);
            }
          }}
          accessibilityRole="tab"
          accessibilityState={{ selected: focused }}
          accessibilityLabel={
            badge ? `${t.tabs[config.label]}, ${t.friends.openWithRequests(incoming)}` : t.tabs[config.label]
          }
          testID={`tab-${route.name}`}
          style={styles.item}
        >
          <View>
            <Ionicons
              name={focused ? config.iconActive : config.icon}
              size={25}
              color={focused ? colors.text : colors.textMuted}
            />
            {badge ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{badge}</Text>
              </View>
            ) : null}
          </View>
          <Text style={[styles.label, focused && styles.labelFocused]} numberOfLines={1}>
            {t.tabs[config.label]}
          </Text>
        </Pressable>
      </FontCap>
    );
  };

  const index = (name: string) => state.routes.findIndex((r) => r.name === name);

  return (
    <FontCap max={FONT_SCALE.tight}>
      <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, spacing.sm) }]} accessibilityRole="tablist">
        {tab(index('index'))}
        {tab(index('friends'))}
        <Pressable
          onPress={() => {
            if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            router.push('/start');
          }}
          accessibilityRole="button"
          accessibilityLabel={t.feed.capture}
          testID="capture"
          style={styles.item}
        >
          {({ pressed }) => (
            <>
              <View style={[styles.ring, pressed && styles.pressed]}>
                <View style={styles.inner} />
              </View>
              <Text style={[styles.label, styles.labelFocused]}>{t.tabs.start}</Text>
            </>
          )}
        </Pressable>
        {tab(index('challenges'))}
        {tab(index('profile'))}
      </View>
    </FontCap>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: colors.bg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
  },
  item: { flex: 1, alignItems: 'center', gap: 3, minHeight: 48, justifyContent: 'flex-end' },
  label: { fontSize: 10.5, lineHeight: 13, fontWeight: '600', color: colors.textMuted },
  labelFocused: { color: colors.text, fontWeight: '800' },
  ring: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 3.5,
    borderColor: colors.text,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inner: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.text },
  pressed: { transform: [{ scale: 0.9 }] },
  badge: {
    position: 'absolute',
    top: -4,
    right: -10,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.bg,
  },
  badgeText: { color: colors.text, fontSize: 10, lineHeight: 12, fontWeight: '900' },
});
