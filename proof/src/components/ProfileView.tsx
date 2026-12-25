import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, Text, View } from 'react-native';

import type { FeedItem, PublicProfile } from '@/data/types';
import { t } from '@/i18n';
import { colors, radius, spacing, sportColors, type } from '@/theme';
import { effectiveStreak } from '@/verification/streak';
import { berlinDate } from '@/verification/time';

import { Avatar } from './Avatar';
import { BigNumber } from './BigNumber';
import { ProofPhoto } from './ProofPhoto';
import { SportIcon } from './SportIcon';
import { statsFor } from './StatCard';
import { StreakStatus } from './StreakStatus';

interface ProfileViewProps {
  profile: PublicProfile;
  posts: FeedItem[];
  /** Own profile: also shows whether today's proof is still missing. */
  own?: boolean;
}

/** Streak as a huge number, best streak, proofs, sports and the posts. Own and friends' profiles. */
export function ProfileView({ profile, posts, own = false }: ProfileViewProps) {
  const streak = effectiveStreak(profile.streakCurrent, profile.lastProofDate, berlinDate(new Date()));

  return (
    <>
      <View style={styles.hero}>
        <Avatar username={profile.username} size={56} />
        <View style={styles.streakRow}>
          <Ionicons name="flame" size={56} color={streak > 0 ? colors.accent : colors.textDim} />
          <BigNumber value={streak} size="hero" color={streak > 0 ? colors.text : colors.textDim} />
        </View>
        <Text style={[type.label, styles.muted]}>{t.profile.streakDays(streak)}</Text>
      </View>

      {own ? (
        <View style={styles.status}>
          <StreakStatus profile={profile} />
        </View>
      ) : null}

      <View style={styles.statsRow}>
        <View style={styles.statBox}>
          <BigNumber value={profile.streakBest} label={t.profile.best} size="number" align="center" />
        </View>
        <View style={styles.statBox}>
          <BigNumber value={posts.length} label={t.profile.proofs} size="number" align="center" />
        </View>
      </View>

      <View style={styles.sports}>
        {profile.favoriteSports.map((s) => (
          <View key={s} style={[styles.chip, { borderColor: sportColors[s] }]}>
            <SportIcon sport={s} size={16} />
            <Text style={[type.caption, { color: sportColors[s] }]}>{t.sports[s]}</Text>
          </View>
        ))}
      </View>

      {posts.length === 0 ? (
        <Text style={[type.body, styles.empty]}>{t.profile.noPosts}</Text>
      ) : (
        <View style={styles.grid}>
          {posts.map((item) => (
            <PostThumb key={item.post.id} item={item} />
          ))}
        </View>
      )}
    </>
  );
}

function PostThumb({ item }: { item: FeedItem }) {
  const main = statsFor(item.activity)[0];
  return (
    <View style={styles.thumb}>
      <ProofPhoto back={item.photos.back} front={item.photos.front} thumb />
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
  status: { marginBottom: spacing.md },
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
