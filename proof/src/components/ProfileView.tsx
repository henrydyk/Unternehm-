import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useMemo, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { FONT_SCALE, FontCap, Text } from '@/components/Text';
import type { FeedItem, PersonalBestEntry, PublicProfile } from '@/data/types';
import { useProofLock } from '@/hooks/useProofLock';
import { t } from '@/i18n';
import { postsByDay, streakDays } from '@/lib/calendar';
import { colors, radius, spacing, type } from '@/theme';
import { effectiveStreak } from '@/verification/streak';
import { berlinDate } from '@/verification/time';

import { Avatar } from './Avatar';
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
  /** Own profile: tapping the picture changes it. */
  onPressAvatar?: () => void;
  avatarBusy?: boolean;
  /** A problem with the picture (permission, upload), under the name. */
  avatarMessage?: string | null;
}

/** Streak as a huge number, best streak, proofs, sports and the posts. Own and friends' profiles. */
export function ProfileView({
  profile,
  posts,
  bests = [],
  proofDays = [],
  own = false,
  onPressPost,
  onPressAvatar,
  avatarBusy = false,
  avatarMessage = null,
}: ProfileViewProps) {
  const today = berlinDate(new Date());
  const streak = effectiveStreak(profile.streakCurrent, profile.lastProofDate, today);
  const calendarDays = [...proofDays, ...streakDays(profile.streakCurrent, profile.lastProofDate, today)];
  const byDay = useMemo(() => postsByDay(posts), [posts]);
  const router = useRouter();

  return (
    <>
      <View style={styles.hero}>
        {onPressAvatar ? (
          <Pressable
            onPress={onPressAvatar}
            disabled={avatarBusy}
            accessibilityRole="button"
            accessibilityLabel={avatarBusy ? t.avatar.saving : t.avatar.a11y}
            style={({ pressed }) => pressed && styles.pressed}
            testID="profile-avatar"
          >
            <Avatar username={profile.username} uri={profile.avatarUrl} size={96} />
            {avatarBusy ? (
              <View style={styles.avatarBusy}>
                <ActivityIndicator color={colors.text} />
              </View>
            ) : null}
            <View style={styles.avatarEdit}>
              <Ionicons name="camera" size={16} color={colors.onPrimary} />
            </View>
          </Pressable>
        ) : (
          <Avatar username={profile.username} uri={profile.avatarUrl} size={96} />
        )}
        <Text style={[type.title, styles.text]} numberOfLines={1}>
          {profile.username}
        </Text>
        {avatarMessage ? <Text style={[type.caption, styles.avatarMessage]}>{avatarMessage}</Text> : null}
        <View style={styles.sports}>
          {profile.favoriteSports.map((s) => (
            <View key={s} style={styles.chip}>
              <SportIcon sport={s} size={15} color={colors.text} />
              <Text style={[type.caption, styles.chipText]}>{t.sports[s]}</Text>
            </View>
          ))}
        </View>
      </View>

      <FontCap max={FONT_SCALE.tight}>
        <View style={styles.statsRow} testID="profile-stats">
          <Stat
            value={streak}
            label={t.profile.streakDays(streak)}
            icon={<Ionicons name="flame" size={26} color={streak > 0 ? colors.accent : colors.textDim} />}
          />
          <View style={styles.divider} />
          <Stat value={profile.streakBest} label={t.profile.best} />
          <View style={styles.divider} />
          <Stat value={posts.length} label={t.profile.proofs} />
        </View>
      </FontCap>

      {own ? (
        <View style={styles.status}>
          <StreakStatus profile={profile} />
        </View>
      ) : null}

      <View style={styles.sections}>
        <ProofCalendar
          days={calendarDays}
          posts={byDay}
          today={today}
          onPressDay={(date) => router.push({ pathname: '/day/[userId]/[date]', params: { userId: profile.id, date } })}
          onShareMonth={own ? (month) => router.push({ pathname: '/recap/[month]', params: { month } }) : undefined}
        />
        <StreakBadges streakBest={profile.streakBest} streak={streak} />
        <PersonalBests bests={bests} />
        <PostGrid posts={posts} showVisibility={own} onPressPost={onPressPost} emptyText={t.profile.noPosts} />
      </View>
    </>
  );
}

function Stat({ value, label, icon }: { value: number; label: string; icon?: ReactNode }) {
  return (
    <View style={styles.stat}>
      <View style={styles.statValue}>
        {icon}
        <Text style={[type.number, styles.text]}>{value}</Text>
      </View>
      <Text style={[type.caption, styles.muted]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

interface PostGridProps {
  posts: FeedItem[];
  emptyText: string;
  /** Icon for who sees each post (own posts only). */
  showVisibility?: boolean;
  onPressPost?: (item: FeedItem) => void;
}

/** Three columns of double-photo thumbnails with the main number. */
export function PostGrid({ posts, emptyText, showVisibility = false, onPressPost }: PostGridProps) {
  const isLocked = useProofLock();
  if (posts.length === 0) return <Text style={[type.body, styles.empty]}>{emptyText}</Text>;
  return (
    <View style={styles.grid}>
      {posts.map((item) => (
        <PostThumb
          key={item.post.id}
          item={item}
          showVisibility={showVisibility}
          onPress={onPressPost}
          locked={isLocked(item)}
        />
      ))}
    </View>
  );
}

function PostThumb({
  item,
  showVisibility,
  onPress,
  locked,
}: {
  item: FeedItem;
  showVisibility: boolean;
  onPress?: (item: FeedItem) => void;
  locked: boolean;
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
      <ProofPhoto back={item.photos.back} front={item.photos.front} thumb locked={locked}>
        {showVisibility ? (
          <View style={styles.thumbVisibility}>
            <Ionicons name={VISIBILITY_ICONS[visibility]} size={12} color={colors.text} />
          </View>
        ) : null}
        <View style={styles.thumbStat}>
          {locked ? <Ionicons name="lock-closed" size={12} color={colors.text} /> : null}
          <SportIcon sport={item.activity.sport} size={12} color={colors.text} />
          {main && !locked ? (
            <Text style={styles.thumbText} numberOfLines={1}>
              {main.value}
              {main.unit ? ` ${main.unit}` : ''}
            </Text>
          ) : null}
        </View>
      </ProofPhoto>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', paddingTop: spacing.lg, paddingBottom: spacing.xl, gap: spacing.md },
  avatarBusy: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 48,
    backgroundColor: colors.scrim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarEdit: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarMessage: { color: colors.danger, textAlign: 'center', paddingHorizontal: spacing.xl },
  text: { color: colors.text },
  muted: { color: colors.textMuted },
  sports: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 5,
    backgroundColor: colors.surface,
  },
  chipText: { color: colors.text, fontWeight: '600' },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  stat: { flex: 1, alignItems: 'center', gap: 2 },
  statValue: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  divider: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch', backgroundColor: colors.border },
  status: { marginTop: spacing.lg },
  sections: { marginTop: spacing.xl, gap: spacing.xxl },
  empty: { color: colors.textMuted, textAlign: 'center', marginTop: spacing.xl },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 3 },
  thumb: { width: '32.6%' },
  pressed: { opacity: 0.8 },
  thumbVisibility: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.scrim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbStat: {
    position: 'absolute',
    left: 6,
    bottom: 6,
    right: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  thumbText: {
    color: colors.text,
    fontSize: 12,
    lineHeight: 15,
    fontWeight: '800',
    textShadowColor: 'rgba(0,0,0,0.6)',
    textShadowRadius: 4,
  },
});
