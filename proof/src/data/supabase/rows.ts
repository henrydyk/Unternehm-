import { isRecordKind } from '@/verification/records';

import { knownReasons } from '../moderation';
import {
  isPostVisibility,
  SPORTS,
  type Activity,
  type Challenge,
  type Comment,
  type LatLng,
  type ModerationItem,
  type Post,
  type PostVisibility,
  type Profile,
  type PublicProfile,
  type ReactionCount,
  type RejectReason,
  type Sport,
  type SponsoredChallenge,
} from '../types';

/**
 * Rows as PostgREST returns them (snake_case) and their app types
 * (camelCase). Column lists are explicit: the column grants on profiles hide
 * the birthdate, so "*" is refused there.
 */

export const PROFILE_COLUMNS =
  'id, username, favorite_sports, streak_current, streak_best, last_proof_date, avatar_path, created_at';

/**
 * The author embed follows the profiles policy: strangers' public posts come
 * without it (SupabaseDataStore then asks find_user_by_id for the name).
 */
export const POST_SELECT = `id, activity_id, user_id, photo_back_path, photo_front_path, visibility, records, created_at,
  author:profiles!posts_user_id_fkey(id, username, avatar_path),
  activity:activities!posts_activity_id_fkey(*, tracks_public(polyline)),
  reactions(emoji, user_id),
  live_reactions(user_id, photo_path, created_at, reactor:profiles!live_reactions_user_id_fkey(id, username, avatar_path)),
  comments(count)`;

export interface ProfileRow {
  id: string;
  username: string;
  favorite_sports: Sport[];
  streak_current: number;
  streak_best: number;
  last_proof_date: string | null;
  /** In the bucket "avatars"; shown via a signed URL. */
  avatar_path: string | null;
  created_at: string;
}

export interface MyProfileRow extends ProfileRow {
  birthdate: string;
  default_post_visibility: PostVisibility;
}

export interface ActivityRow {
  id: string;
  user_id: string;
  sport: Activity['sport'];
  source: Activity['source'];
  started_at: string;
  ended_at: string;
  duration_s: number;
  distance_m: number | null;
  avg_pace_s_per_km: number | null;
  avg_heart_rate_bpm: number | null;
  active_energy_kcal: number | null;
  status: Activity['status'];
  reject_reasons: RejectReason[];
  verified_at: string | null;
  venue_id: string | null;
}

export interface PostRow {
  id: string;
  activity_id: string;
  user_id: string;
  photo_back_path: string;
  photo_front_path: string;
  visibility: PostVisibility;
  records: string[];
  created_at: string;
  author: { id: string; username: string; avatar_path: string | null } | null;
  activity: (ActivityRow & { tracks_public: { polyline: LatLng[] } | null }) | null;
  reactions: { emoji: string; user_id: string }[];
  /** Only visible ones (RLS: me and friends, like emojis). */
  live_reactions: LiveReactionRow[];
  comments: { count: number }[];
}

export interface LiveReactionRow {
  user_id: string;
  photo_path: string;
  created_at: string;
  reactor: { id: string; username: string; avatar_path: string | null } | null;
}

export interface CommentRow {
  id: string;
  post_id: string;
  user_id: string;
  text: string;
  created_at: string;
}

export interface ChallengeRow {
  id: string;
  name: string;
  metric: Challenge['metric'];
  week_start: string;
  week_end: string;
  created_by: string | null;
  created_at: string;
}

/** Every column but reward_code, which the API never hands out. */
export const SPONSORED_COLUMNS =
  'id, name, sponsor_name, sponsor_color, description, metric, sport, goal, starts_on, ends_on, reward, reward_terms, created_at';

export interface SponsoredRow {
  id: string;
  name: string;
  sponsor_name: string;
  sponsor_color: string;
  description: string | null;
  metric: SponsoredChallenge['metric'];
  sport: SponsoredChallenge['sport'];
  goal: number;
  starts_on: string;
  ends_on: string;
  reward: string;
  reward_terms: string | null;
  created_at: string;
}

export interface SponsoredOverviewRow {
  challenge_id: string;
  participants: number;
  joined: boolean;
  my_value: number | string | null;
  my_rank: number | null;
  claimed: boolean;
}

export function toSponsoredChallenge(row: SponsoredRow): SponsoredChallenge {
  return {
    id: row.id,
    name: row.name,
    sponsorName: row.sponsor_name,
    sponsorColor: row.sponsor_color,
    description: row.description,
    metric: row.metric,
    sport: row.sport,
    goal: row.goal,
    startsOn: row.starts_on,
    endsOn: row.ends_on,
    reward: row.reward,
    rewardTerms: row.reward_terms,
    createdAt: row.created_at,
  };
}

/** `avatarUrl`: the signed URL of `avatar_path`, if any (see SupabaseDataStore.avatarUrls). */
export function toPublicProfile(row: ProfileRow, avatarUrl: string | null = null): PublicProfile {
  return {
    id: row.id,
    username: row.username,
    favoriteSports: row.favorite_sports ?? [],
    streakCurrent: row.streak_current,
    streakBest: row.streak_best,
    lastProofDate: row.last_proof_date,
    avatarUrl,
    createdAt: row.created_at,
  };
}

export function toProfile(row: MyProfileRow, avatarUrl: string | null = null): Profile {
  return {
    ...toPublicProfile(row, avatarUrl),
    birthdate: row.birthdate,
    defaultPostVisibility: row.default_post_visibility,
  };
}

export function toActivity(row: ActivityRow): Activity {
  return {
    id: row.id,
    userId: row.user_id,
    sport: row.sport,
    source: row.source,
    startedAt: row.started_at,
    endedAt: row.ended_at,
    durationS: row.duration_s,
    distanceM: row.distance_m,
    avgPaceSPerKm: row.avg_pace_s_per_km,
    avgHeartRateBpm: row.avg_heart_rate_bpm,
    activeEnergyKcal: row.active_energy_kcal,
    status: row.status,
    rejectReasons: row.reject_reasons ?? [],
    verifiedAt: row.verified_at,
    venueId: row.venue_id,
  };
}

export function toPost(row: Omit<PostRow, 'author' | 'activity' | 'reactions' | 'live_reactions' | 'comments'>): Post {
  return {
    id: row.id,
    activityId: row.activity_id,
    userId: row.user_id,
    photoBackPath: row.photo_back_path,
    photoFrontPath: row.photo_front_path,
    visibility: row.visibility,
    records: (row.records ?? []).filter(isRecordKind),
    createdAt: row.created_at,
  };
}

export function toComment(row: CommentRow): Comment {
  return { id: row.id, postId: row.post_id, userId: row.user_id, text: row.text, createdAt: row.created_at };
}

export function toChallenge(row: ChallengeRow): Challenge {
  return {
    id: row.id,
    name: row.name,
    metric: row.metric,
    weekStart: row.week_start,
    weekEnd: row.week_end,
    createdBy: row.created_by,
    createdAt: row.created_at,
  };
}

/** Reactions the viewer may see (RLS already filtered them), most given first. */
export function countReactions(rows: { emoji: string; user_id: string }[], viewer: string): ReactionCount[] {
  const counts = new Map<string, { count: number; mine: boolean }>();
  for (const r of rows) {
    const entry = counts.get(r.emoji) ?? { count: 0, mine: false };
    entry.count += 1;
    entry.mine ||= r.user_id === viewer;
    counts.set(r.emoji, entry);
  }
  return [...counts.entries()].map(([emoji, v]) => ({ emoji, ...v })).sort((a, b) => b.count - a.count);
}

/** A queue entry as the Edge Function moderation sends it (photo URLs without origin). */
export interface ModerationItemJson extends Omit<ModerationItem, 'reasons' | 'post'> {
  reasons: { reason: string; count: number }[];
  post:
    | (Omit<NonNullable<ModerationItem['post']>, 'sport' | 'visibility'> & { sport: string | null; visibility: string })
    | null;
}

/** `projectUrl` goes in front of the signed paths ("/storage/v1/object/sign/…"). */
export function toModerationItem(json: ModerationItemJson, projectUrl: string): ModerationItem {
  const url = (path: string) => (path ? `${projectUrl}${path}` : '');
  const { post, profile } = json;
  return {
    ...json,
    reasons: knownReasons(json.reasons),
    post: post
      ? {
          ...post,
          sport: (SPORTS as readonly string[]).includes(post.sport ?? '') ? (post.sport as Sport) : null,
          visibility: isPostVisibility(post.visibility) ? post.visibility : 'friends',
          photos: { back: url(post.photos.back), front: url(post.photos.front) },
        }
      : null,
    profile: profile ? { ...profile, avatarUrl: profile.avatarUrl ? url(profile.avatarUrl) : null } : null,
  };
}
