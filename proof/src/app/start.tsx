import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SportTile, TileSpacer } from '@/components/SportTile';
import { StreakStatus } from '@/components/StreakStatus';
import { Text } from '@/components/Text';
import { dataStore } from '@/data';
import { SPORTS } from '@/data/types';
import { useFocusData } from '@/hooks/useFocusData';
import { t } from '@/i18n';
import { activityRoute } from '@/lib/activityRoutes';
import { showDevTools } from '@/lib/devTools';
import { colors, spacing, type } from '@/theme';

/** Pick a sport: GPS for run/ride/hike, Health for gym/swim, check-in for team sport and climbing. */
export default function StartScreen() {
  const router = useRouter();
  const { data: me } = useFocusData(() => dataStore.getMyProfile());

  return (
    <Screen scroll bottomInset={false}>
      <ScreenHeader back />
      <Text style={[type.title, styles.title]}>{t.start.title}</Text>
      <Text style={[type.body, styles.hint]}>{t.start.hint}</Text>
      {me ? (
        <View style={styles.status}>
          <StreakStatus profile={me} />
        </View>
      ) : null}
      <View style={styles.grid}>
        {SPORTS.map((sport) => (
          <SportTile
            key={sport}
            sport={sport}
            note={t.start.method[sport]}
            onPress={() => router.push(activityRoute(sport))}
          />
        ))}
        <TileSpacer count={SPORTS.length} />
      </View>
      {showDevTools ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/activity/result')}
          hitSlop={8}
          style={styles.dev}
        >
          <Text style={[type.caption, styles.devText]}>{t.start.devPlayback}</Text>
        </Pressable>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.text, marginTop: spacing.sm },
  hint: { color: colors.textMuted, marginTop: spacing.xs, marginBottom: spacing.xl },
  status: { marginBottom: spacing.lg },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  dev: { alignSelf: 'center', marginTop: spacing.xl, padding: spacing.sm },
  devText: { color: colors.warning },
});
