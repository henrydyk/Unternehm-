import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { BigNumber } from '@/components/BigNumber';
import { ProofPhoto } from '@/components/ProofPhoto';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SportIcon } from '@/components/SportIcon';
import { statsFor } from '@/components/StatCard';
import { dataStore } from '@/data';
import type { FeedItem } from '@/data/types';
import { useFocusData } from '@/hooks/useFocusData';
import { t } from '@/i18n';
import { colors, radius, spacing, sportColors, type } from '@/theme';
import { effectiveStreak } from '@/verification/streak';
import { berlinDate } from '@/verification/time';

async function loadProfile() {
  const me = await dataStore.getMyProfile();
  const posts = me ? await dataStore.getPostsOfUser(me.id) : [];
  return { me, posts };
}

export default function ProfileScreen() {
  const router = useRouter();
  const { data } = useFocusData(loadProfile);
  const me = data?.me;
  if (!me) return <Screen>{null}</Screen>;

  const streak = effectiveStreak(me.streakCurrent, me.lastProofDate, berlinDate(new Date()));

  return (
    <Screen scroll bottomInset={false}>
      <ScreenHeader
        title={me.username}
        right={
          <Pressable
            onPress={() => router.push('/settings')}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={t.profile.settings}
          >
            <Ionicons name="settings-outline" size={26} color={colors.text} />
          </Pressable>
        }
      />

      <View style={styles.hero}>
        <Avatar username={me.username} size={56} />
        <View style={styles.streakRow}>
          <Ionicons name="flame" size={56} color={streak > 0 ? colors.accent : colors.textDim} />
          <BigNumber value={streak} size="hero" color={streak > 0 ? colors.text : colors.textDim} />
        </View>
        <Text style={[type.label, styles.muted]}>{t.profile.streakDays(streak)}</Text>
      </View>

      <View style={styles.statsRow}>
        <View style={styles.statBox}>
          <BigNumber value={me.streakBest} label={t.profile.best} size="number" align="center" />
        </View>
        <View style={styles.statBox}>
          <BigNumber value={data.posts.length} label={t.profile.proofs} size="number" align="center" />
        </View>
      </View>

      <View style={styles.sports}>
        {me.favoriteSports.map((s) => (
          <View key={s} style={[styles.chip, { borderColor: sportColors[s] }]}>
            <SportIcon sport={s} size={16} />
            <Text style={[type.caption, { color: sportColors[s] }]}>{t.sports[s]}</Text>
          </View>
        ))}
      </View>

      {data.posts.length === 0 ? (
        <Text style={[type.body, styles.empty]}>{t.profile.noPosts}</Text>
      ) : (
        <View style={styles.grid}>
          {data.posts.map((item) => (
            <PostThumb key={item.post.id} item={item} />
          ))}
        </View>
      )}
    </Screen>
  );
}

function PostThumb({ item }: { item: FeedItem }) {
  const main = statsFor(item.activity)[0];
  return (
    <View style={styles.thumb}>
      <ProofPhoto backPath={item.post.photoBackPath} frontPath={item.post.photoFrontPath} />
      <View style={styles.thumbStat}>
        <SportIcon sport={item.activity.sport} size={14} />
        {main ? (
          <Text style={[type.caption, styles.thumbText]}>
            {main.value}
            {main.unit ? ` ${main.unit}` : ''}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', paddingVertical: spacing.xl, gap: spacing.sm },
  streakRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  muted: { color: colors.textMuted },
  statsRow: { flexDirection: 'row', gap: spacing.md },
  statBox: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingVertical: spacing.lg,
    alignItems: 'center',
  },
  sports: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.xl },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1.5,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
  },
  empty: { color: colors.textMuted, textAlign: 'center', marginTop: spacing.xl },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: spacing.lg },
  thumb: { width: '48%', gap: spacing.xs },
  thumbStat: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  thumbText: { color: colors.text },
});
