import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { FeedItem, PersonalBestEntry, PublicProfile } from '@/data/types';
import { t } from '@/i18n';
import { streakDays } from '@/lib/calendar';
import { colors, radius, spacing, sportColors, type } from '@/theme';
import { effectiveStreak } from '@/verification/streak';
import { berlinDate } from '@/verification/time';

import { Avatar } from './Avatar';
import { BigNumber } from './BigNumber';
import { PersonalBests } from './PersonalBests';
import { ProofCalendar } from './ProofCalendar';
import { StreakBadges } from './StreakBadges';
import { ProofPhoto } from './ProofPhoto';
import { SportIcon } from './SportIcon';
import { statsFor } from './StatCard';
import { StreakStatus } from './StreakStatus';
import { VISIBILITY_ICONS } from './VisibilityPicker';

interface ProfileViewProps {
  profile: PublicProfile;
  posts: FeedItem[];
  /** Best proof per kind, see DataStore.getPersonalBests. */
  bests?: PersonalBestEntry[];
  /** Days with a proof for the calendar, see DataStore.getProofDays. */
  proofDays?: string[];
  /** Own profile: also shows whether today's proof is still missing, and who sees each post. */
  own?: boolean;
  /** Own profile: tapping a post changes who sees it. */
  onPressPost?: (item: FeedItem) => void;
}

/** Streak as a huge number, best streak, proofs, sports and the posts. Own and friends' profiles. */
export function ProfileView({
  profile,
  posts,
  bests = [],
  proofDays = [],
  own = false,
  onPressPost,
}: ProfileViewProps) {
  const today = berlinDate(new Date());
  const streak = effectiveStreak(profile.streakCurrent, profile.lastProofDate, today);
  const calendarDays = [...proofDays, ...streakDays(profile.streakCurrent, profile.lastProofDate, today)];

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

      <View style={styles.calendar}>
        <ProofCalendar days={calendarDays} today={today} />
        <StreakBadges streakBest={profile.streakBest} streak={streak} />
      </View>

      <View style={styles.sports}>
        {profile.favoriteSports.map((s) => (
          <View key={s} style={[styles.chip, { borderColor: sportColors[s] }]}>
            <SportIcon sport={s} size={16} />
            <Text style={[type.caption, { color: sportColors[s] }]}>{t.sports[s]}</Text>
          </View>
        ))}
      </View>

      <PersonalBests bests={bests} />

      <PostGrid posts={posts} showVisibility={own} onPressPost={onPressPost} emptyText={t.profile.noPosts} />
    </>
  );
}

interface PostGridProps {
  posts: FeedItem[];
  emptyText: string;
  /** Icon for who sees each post (own posts only). */
  showVisibility?: boolean;
  onPressPost?: (item: FeedItem) => void;
}

/** Two columns of double-photo thumbnails with the main number. */
export function PostGrid({ posts, emptyText, showVisibility = false, onPressPost }: PostGridProps) {
  if (posts.length === 0) return <Text style={[type.body, styles.empty]}>{emptyText}</Text>;
  return (
    <View style={styles.grid}>
      {posts.map((item) => (
        <PostThumb key={item.post.id} item={item} showVisibility={showVisibility} onPress={onPressPost} />
      ))}
    </View>
  );
}

function PostThumb({
  item,
  showVisibility,
  onPress,
}: {
  item: FeedItem;
  showVisibility: boolean;
  onPress?: (item: FeedItem) => void;
}) {
  const main = statsFor(item.activity)[0];
  const { visibility } = item.post;
  return (
    <Pressable
      style={({ pressed }) => [styles.thumb, pressed && styles.pressed]}
      onPress={onPress ? () => onPress(item) : undefined}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={showVisibility ? t.visibility.a11y(t.visibility.options[visibility]) : undefined}
      testID="profile-post"
    >
      <ProofPhoto back={item.photos.back} front={item.photos.front} thumb>
        {showVisibility ? (
          <View style={styles.thumbVisibility}>
            <Ionicons name={VISIBILITY_ICONS[visibility]} size={14} color={colors.text} />
          </View>
        ) : null}
      </ProofPhoto>
      <View style={styles.thumbStat}>
        <SportIcon sport={item.activity.sport} size={14} />
        {main ? (
          <Text style={[type.caption, styles.thumbText]}>
            {main.value}
            {main.unit ? ` ${main.unit}` : ''}
          </Text>
        ) : null}
      </View>
    </Pressable>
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
  calendar: { marginTop: spacing.md, gap: spacing.md },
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
  pressed: { opacity: 0.8 },
  thumbVisibility: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbStat: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  thumbText: { color: colors.text },
});
