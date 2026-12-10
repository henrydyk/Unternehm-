/**
 * Domain types. They mirror the tables in supabase/migrations (snake_case there,
 * camelCase here). Timestamps are ISO strings, calendar dates are YYYY-MM-DD.
 */

export const SPORTS = ['run', 'ride', 'gym', 'team'] as const;
export type Sport = (typeof SPORTS)[number];

export type ActivitySource = 'gps' | 'health' | 'checkin';
export type ActivityStatus = 'pending' | 'verified' | 'rejected';
export type FriendshipStatus = 'pending' | 'accepted';
export type ReportTargetType = 'post' | 'comment' | 'profile';
export type ChallengeMetric = 'distance' | 'minutes' | 'proofs';

export const SOURCE_BY_SPORT: Record<Sport, ActivitySource> = {
  run: 'gps',
  ride: 'gps',
  gym: 'health',
  team: 'checkin',
};

export interface Profile {
  id: string;
  username: string;
  /** YYYY-MM-DD. Private: only ever returned to the owner. */
  birthdate: string;
  favoriteSports: Sport[];
  streakCurrent: number;
  streakBest: number;
  /** YYYY-MM-DD in Europe/Berlin, or null if the user never posted. */
  lastProofDate: string | null;
  createdAt: string;
}

/** What other users may see of a profile (never the birthdate). */
export type PublicProfile = Omit<Profile, 'birthdate'>;

export interface Friendship {
  requesterId: string;
  addresseeId: string;
  status: FriendshipStatus;
  createdAt: string;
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
  rejectReasons: string[];
  verifiedAt: string | null;
  venueId: string | null;
}

export interface TrackPoint {
  lat: number;
  lng: number;
  /** Unix epoch milliseconds. */
  ts: number;
  accuracy: number | null;
  speed: number | null;
  mocked: boolean;
}

/** Raw GPS. Owner + server only, deleted after 7 days. */
export interface TrackRaw {
  activityId: string;
  points: TrackPoint[];
  createdAt: string;
  expiresAt: string;
}

export interface LatLng {
  lat: number;
  lng: number;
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
  polygon: [number, number][];
}

export interface Post {
  id: string;
  activityId: string;
  userId: string;
  photoBackPath: string;
  photoFrontPath: string;
  createdAt: string;
}

export interface Reaction {
  postId: string;
  userId: string;
  emoji: string;
  createdAt: string;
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
}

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
}

/** Everything the local prototype persists. Same shape as the SQL schema. */
export interface Database {
  profiles: Profile[];
  friendships: Friendship[];
  blocks: Block[];
  activities: Activity[];
  tracksRaw: TrackRaw[];
  tracksPublic: TrackPublic[];
  venues: Venue[];
  posts: Post[];
  reactions: Reaction[];
  comments: Comment[];
  reports: Report[];
  challenges: Challenge[];
  challengeMembers: ChallengeMember[];
}

/** A post with everything a feed card needs. */
export interface FeedItem {
  post: Post;
  author: PublicProfile;
  activity: Activity;
  route: LatLng[] | null;
  reactions: { emoji: string; count: number; mine: boolean }[];
  commentCount: number;
}
