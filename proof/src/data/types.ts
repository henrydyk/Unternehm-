/**
 * Domain types. They mirror the tables in supabase/migrations (snake_case there,
 * camelCase here). Timestamps are ISO strings, calendar dates are YYYY-MM-DD.
 */
import type { RejectReason } from '@/verification/reasons';
import type { LatLng, LngLatRing, TrackPoint } from '@/verification/types';
import type { ChallengeMetric } from '@/verification/challenge';
import type { RecordKind } from '@/verification/records';

export type { RejectReason } from '@/verification/reasons';
export type { HealthWorkout, LatLng, LngLatRing, TrackPoint } from '@/verification/types';
export { CHALLENGE_METRICS, CHALLENGE_NAME_MAX, type ChallengeMetric } from '@/verification/challenge';
export { RECORD_KINDS, type RecordKind } from '@/verification/records';

/** In this order everywhere (start screen, profile, recap). */
export const SPORTS = ['run', 'ride', 'hike', 'gym', 'swim', 'team', 'climb'] as const;
export type Sport = (typeof SPORTS)[number];

export type ActivitySource = 'gps' | 'health' | 'checkin';
export type ActivityStatus = 'pending' | 'verified' | 'rejected';
export type FriendshipStatus = 'pending' | 'accepted';
export type ReportTargetType = 'post' | 'comment' | 'profile';

/** The reactions a post can get, each once per user. Same list as the check in the SQL schema. */
export const REACTION_EMOJIS = ['🔥', '💪', '👏', '⚡'] as const;
export type ReactionEmoji = (typeof REACTION_EMOJIS)[number];

/** Why something is reported. Stored as the code; moderation reads it (step 5). */
export const REPORT_REASONS = ['spam', 'harassment', 'nudity', 'violence', 'fake_activity', 'other'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export const SOURCE_BY_SPORT: Record<Sport, ActivitySource> = {
  run: 'gps',
  ride: 'gps',
  hike: 'gps',
  gym: 'health',
  swim: 'health',
  team: 'checkin',
  climb: 'checkin',
};

/**
 * Who sees a proof post (and its activity, route and photos):
 * - public: everyone who opens the profile (no blocks either way)
 * - friends: confirmed friends
 * - private: only the owner
 * The owner always sees it. Reacting and commenting stays with friends.
 */
export const POST_VISIBILITIES = ['public', 'friends', 'private'] as const;
export type PostVisibility = (typeof POST_VISIBILITIES)[number];

export function isPostVisibility(value: unknown): value is PostVisibility {
  return (POST_VISIBILITIES as readonly unknown[]).includes(value);
}

export interface Profile {
  id: string;
  username: string;
  /** YYYY-MM-DD. Private: only ever returned to the owner. */
  birthdate: string;
  /** Preselected for new posts. Private: only ever returned to the owner. */
  defaultPostVisibility: PostVisibility;
  favoriteSports: Sport[];
  streakCurrent: number;
  streakBest: number;
  /** YYYY-MM-DD in Europe/Berlin, or null if the user never posted. */
  lastProofDate: string | null;
  /**
   * Profile picture to show (file or signed URL); null shows the initial.
   * Follows the profile: me and friends, never strangers.
   */
  avatarUrl: string | null;
  createdAt: string;
}

/** A profile as the local prototype stores it: the picture as a relative path. */
export type StoredProfile = Omit<Profile, 'avatarUrl'> & { avatarPath?: string | null };

/** What friends may see of a profile (never the birthdate or settings). */
export type PublicProfile = Omit<Profile, 'birthdate' | 'defaultPostVisibility'>;

/** Enough to show who posted: strangers see a public post's author by name only (avatarUrl null). */
export type UserRef = Pick<PublicProfile, 'id' | 'username' | 'avatarUrl'>;

export interface Friendship {
  requesterId: string;
  addresseeId: string;
  status: FriendshipStatus;
  createdAt: string;
  /** When the addressee said yes (missing in data from before it was kept). */
  acceptedAt?: string;
}

export interface Block {
  blockerId: string;
  blockedId: string;
  createdAt: string;
}

export interface Activity {
  id: string;
  userId: string;
  sport: Sport;
  source: ActivitySource;
  startedAt: string;
  endedAt: string;
  durationS: number;
  distanceM: number | null;
  avgPaceSPerKm: number | null;
  /** Gym/health only. Not in the original model, added for the stats card. */
  avgHeartRateBpm: number | null;
  activeEnergyKcal: number | null;
  status: ActivityStatus;
  /** Empty unless rejected. Codes + numbers; the text comes from i18n. */
  rejectReasons: RejectReason[];
  verifiedAt: string | null;
  venueId: string | null;
}

/** Raw GPS / check-in fixes. Owner + server only, deleted after 7 days. */
export interface TrackRaw {
  activityId: string;
  points: TrackPoint[];
  createdAt: string;
  expiresAt: string;
}

/** Shortened route (300 m cut at both ends) that friends may see. */
export interface TrackPublic {
  activityId: string;
  polyline: LatLng[];
}

export interface Venue {
  id: string;
  osmId: string;
  name: string | null;
  sport: string | null;
  /** GeoJSON-style ring: [lng, lat][] */
  polygon: LngLatRing;
}

export interface Post {
  id: string;
  activityId: string;
  userId: string;
  photoBackPath: string;
  photoFrontPath: string;
  visibility: PostVisibility;
  /** Personal bests this proof set when it was posted (stamped by the server, never by the app). */
  records: RecordKind[];
  createdAt: string;
}

export interface Reaction {
  postId: string;
  userId: string;
  emoji: string;
  createdAt: string;
}

/** A live reaction: a selfie, taken live with the front camera, on someone's proof. One per person and post. */
export interface LiveReaction {
  postId: string;
  userId: string;
  /** Relative like post photos: <userId>/<postId>/<id>.jpg (bucket "reactions"). */
  photoPath: string;
  createdAt: string;
}

/** A live reaction as a post shows it (only by people I may see, like emojis). */
export interface LiveReactionItem {
  user: UserRef;
  /** Displayable URI of the selfie. */
  photoUrl: string;
  createdAt: string;
  /** Mine, or on my post. */
  canDelete: boolean;
}

export interface Comment {
  id: string;
  postId: string;
  userId: string;
  text: string;
  createdAt: string;
}

export interface Report {
  id: string;
  reporterId: string;
  targetType: ReportTargetType;
  targetId: string;
  reason: string;
  createdAt: string;
  /** Set by a moderator; missing or null while the report is open. */
  resolvedAt?: string | null;
  resolution?: ReportResolution | null;
  resolvedBy?: string | null;
}

/** 'removed': the content is gone. 'dismissed': no violation. */
export type ReportResolution = 'removed' | 'dismissed';

export interface Challenge {
  id: string;
  name: string;
  metric: ChallengeMetric;
  weekStart: string;
  weekEnd: string;
  /** null once the creator deleted their account; the challenge stays. */
  createdBy: string | null;
  createdAt: string;
}

export interface ChallengeMember {
  challengeId: string;
  userId: string;
  /** null while only invited; the leaderboard shows joined members only. */
  joinedAt: string | null;
}

/**
 * A challenge Proof sets up with a partner (a shop, a gym), open to everyone.
 * Reach the goal in the period, get the reward code. Never created in the app.
 */
export interface SponsoredChallenge {
  id: string;
  name: string;
  sponsorName: string;
  /** Hex colour of the sponsor's monogram (no logos yet). */
  sponsorColor: string;
  description: string | null;
  metric: ChallengeMetric;
  /** Only proofs of this sport count; null: every sport. */
  sport: Sport | null;
  /** Meters, seconds or proofs, like the leaderboard values. */
  goal: number;
  /** Berlin calendar days, both included. */
  startsOn: string;
  endsOn: string;
  reward: string;
  rewardTerms: string | null;
  createdAt: string;
}

/** Local prototype only: on the server the code is never readable directly. */
export interface StoredSponsoredChallenge extends SponsoredChallenge {
  rewardCode: string;
}

export interface SponsoredMember {
  challengeId: string;
  userId: string;
  joinedAt: string;
  /** When I first fetched the code; set by the server. */
  claimedAt: string | null;
}

/** Everything the local prototype persists. Same shape as the SQL schema. */
export interface Database {
  profiles: StoredProfile[];
  friendships: Friendship[];
  blocks: Block[];
  activities: Activity[];
  tracksRaw: TrackRaw[];
  tracksPublic: TrackPublic[];
  venues: Venue[];
  posts: Post[];
  reactions: Reaction[];
  liveReactions: LiveReaction[];
  comments: Comment[];
  reports: Report[];
  /** User ids that may moderate (Supabase: public.moderators). */
  moderators: string[];
  challenges: Challenge[];
  challengeMembers: ChallengeMember[];
  sponsoredChallenges: StoredSponsoredChallenge[];
  sponsoredMembers: SponsoredMember[];
}

/** How often an emoji was given to a post, by people the viewer may see. */
export interface ReactionCount {
  emoji: string;
  count: number;
  mine: boolean;
}

/** A comment with what the comment list needs. */
export interface CommentItem {
  comment: Comment;
  author: PublicProfile;
  /** The viewer wrote it or owns the post. */
  canDelete: boolean;
}

/** How the signed-in user relates to another user. */
export type FriendRelation = 'none' | 'friends' | 'outgoing' | 'incoming';

/** Result of the exact username search: nothing but the name (profiles are private). */
export interface UserSearchResult {
  id: string;
  username: string;
  relation: FriendRelation;
}

/** An open friend request, like public.friend_requests(): only id and username. */
export interface FriendRequest {
  userId: string;
  username: string;
  direction: 'incoming' | 'outgoing';
  createdAt: string;
}

export type ChallengeMembership = 'joined' | 'invited';

export interface LeaderboardRow {
  userId: string;
  username: string;
  /** Meters, seconds or number of proofs, depending on the metric. */
  value: number;
  /** 1 = first; equal values share a rank. */
  rank: number;
  isMe: boolean;
}

/** A challenge as the list and the detail screen show it. */
export interface ChallengeView {
  challenge: Challenge;
  /** Null if the creator is gone or not visible any more. */
  creatorUsername: string | null;
  isCreator: boolean;
  membership: ChallengeMembership;
  /** Joined members, best first. Empty while I am only invited. */
  leaderboard: LeaderboardRow[];
  /** Invited friends who have not joined (yet). */
  invitedCount: number;
}

/**
 * One reported thing in the moderation queue, with all its open reports.
 * Who reported stays hidden, also from moderators.
 */
export interface ModerationItem {
  targetType: ReportTargetType;
  targetId: string;
  reportCount: number;
  /** Most frequent first. Unknown codes count as 'other'. */
  reasons: { reason: ReportReason; count: number }[];
  firstReportedAt: string;
  lastReportedAt: string;
  /** Whose it is (for a profile: the profile). Null when it is gone already. */
  author: { id: string; username: string } | null;
  post: {
    sport: Sport | null;
    createdAt: string;
    visibility: PostVisibility;
    distanceM: number | null;
    durationS: number | null;
    /** Display URIs. */
    photos: { back: string; front: string };
  } | null;
  comment: { text: string; createdAt: string; postId: string } | null;
  profile: { avatarUrl: string | null; createdAt: string } | null;
}

/** What a moderator can do with a reported thing (same body as the Edge Function). */
export type ModerationAction =
  | { action: 'dismiss'; targetType: ReportTargetType; targetId: string }
  | { action: 'remove'; targetType: 'post' | 'comment'; targetId: string }
  | { action: 'deleteAccount'; userId: string };

/** A sponsored challenge as the list and the detail screen show it. */
export interface SponsoredView {
  challenge: SponsoredChallenge;
  /** Everyone who joined. Strangers stay a number. */
  participants: number;
  joined: boolean;
  /** Once joined: my meters, seconds or proofs in the period. */
  myValue: number | null;
  /** Once joined: 1 + the number of people with more. */
  myRank: number | null;
  /** I fetched the reward code before. */
  claimed: boolean;
  /** Me and friends who joined, best first. Only from getSponsoredChallenge, once joined. */
  friends: LeaderboardRow[];
}

/** A user's best proof of one kind, e.g. the longest run. */
export interface PersonalBestEntry {
  kind: RecordKind;
  /** Meters, seconds or seconds per km (lower is better for the fastest kinds). */
  value: number;
  postId: string;
  /** When the proof was posted. */
  createdAt: string;
}

/** A post with everything a feed card needs. */
export interface FeedItem {
  post: Post;
  /** Displayable URIs of the photos (local file, data URI or signed URL). */
  photos: { back: string; front: string };
  author: UserRef;
  activity: Activity;
  route: LatLng[] | null;
  reactions: ReactionCount[];
  /** Newest first. */
  liveReactions: LiveReactionItem[];
  commentCount: number;
  /** I may react and comment: my own post or a friend's. False on strangers' public posts. */
  canInteract: boolean;
}

/** What happened for me: on my proofs, and with my friend requests. */
export type InboxKind = 'reaction' | 'comment' | 'liveReaction' | 'friendRequest' | 'friendAccepted';

export interface InboxItem {
  /** Stable key for lists. */
  id: string;
  kind: InboxKind;
  /** Who did it. Someone asking to be friends is a stranger: no picture. */
  actor: UserRef;
  createdAt: string;
  /** My proof it is about (reactions, comments, selfies), else null. */
  postId: string | null;
  /** When that proof was posted (to open its day). */
  postCreatedAt: string | null;
  sport: Sport | null;
  emoji: ReactionEmoji | null;
  /** The comment. */
  text: string | null;
  /** The live selfie. */
  selfieUrl: string | null;
}
