import type { VenueInput } from '@/verification/osm';
import type { ActivitySubmission } from '@/verification/submission';

import type {
  Activity,
  ChallengeMetric,
  ChallengeView,
  CommentItem,
  FeedItem,
  FriendRelation,
  InboxItem,
  FriendRequest,
  LatLng,
  LiveReactionItem,
  ModerationAction,
  ModerationItem,
  PersonalBestEntry,
  PostVisibility,
  Profile,
  PublicProfile,
  ReactionCount,
  ReactionEmoji,
  ReportReason,
  ReportTargetType,
  Sport,
  SponsoredView,
  UserSearchResult,
} from './types';

/**
 * The only way screens access data. Never import AsyncStorage or Supabase in
 * a screen. The signed-in user is implicit (like auth.uid() in Supabase), so
 * every read is already filtered to what that user may see.
 *
 * Implementations:
 * - LocalDataStore (prototype, AsyncStorage, EXPO_PUBLIC_DATA_BACKEND=local)
 * - SupabaseDataStore (step 5, EXPO_PUBLIC_DATA_BACKEND=supabase)
 */
export interface DataStore {
  readonly backend: 'local' | 'supabase';

  // --- Session ---------------------------------------------------------
  /** Loads persisted state. Call once before anything else. */
  init(): Promise<void>;
  getSessionUserId(): string | null;
  /** Fires whenever the signed-in user changes. Returns an unsubscribe fn. */
  onSessionChange(listener: (userId: string | null) => void): () => void;
  signOut(): Promise<void>;

  // --- Prototype only (replaced by Apple/Google sign-in in step 6) -----
  listTestUsers(): Promise<PublicProfile[]>;
  signInAsTestUser(userId: string): Promise<void>;
  /** Drops all local data and re-creates the seed relative to now. */
  resetPrototypeData(): Promise<void>;

  // --- Profiles ----------------------------------------------------------
  isUsernameAvailable(username: string): Promise<boolean>;
  /** Creates the profile of a new user and signs them in. Enforces 18+. */
  createProfile(input: NewProfileInput): Promise<Profile>;
  getMyProfile(): Promise<Profile | null>;
  /** Own profile or a friend's; null for strangers and blocked users. */
  getProfile(userId: string): Promise<PublicProfile | null>;
  /**
   * Name and relation of any user, like the username search (strangers see
   * no more). Null for unknown ids, myself and blocks in either direction.
   */
  getUser(userId: string): Promise<UserSearchResult | null>;
  /** Preselects the visibility of my next posts. */
  setDefaultPostVisibility(visibility: PostVisibility): Promise<void>;
  /**
   * Replaces my profile picture with a local square JPEG (see
   * services/avatarPicker). The old picture is deleted. Returns my profile.
   */
  setAvatar(imageUri: string): Promise<Profile>;
  /** Back to the initial; deletes the picture. */
  removeAvatar(): Promise<Profile>;

  // --- Friends ---------------------------------------------------------
  /**
   * Exact username search (like find_user_by_username): returns nothing but
   * id, name and how we are related. Null for no match, for myself and if a
   * block exists in either direction.
   */
  findUserByUsername(username: string): Promise<UserSearchResult | null>;
  /** Confirmed friends, sorted by username. */
  listFriends(): Promise<PublicProfile[]>;
  /** Open requests in both directions, newest first (like friend_requests()). */
  listFriendRequests(): Promise<FriendRequest[]>;
  /**
   * Asks someone to be friends. If they already asked me, this accepts their
   * request instead. Sending twice changes nothing. Returns the relation after.
   */
  sendFriendRequest(userId: string): Promise<FriendRelation>;
  /** Accepts an incoming request (only the addressee can). */
  acceptFriendRequest(userId: string): Promise<void>;
  /**
   * Prototype only: the test users who accept my request at once, so my own
   * profile can make friends on a single phone. Empty for test users
   * themselves and for the server.
   */
  getInstantFriends(): Promise<string[]>;
  /** Declines an incoming request, withdraws my own, or ends the friendship. */
  removeFriendship(userId: string): Promise<void>;

  // --- Challenges --------------------------------------------------------
  /** Weekly challenges I joined or am invited to, newest week first. */
  listChallenges(): Promise<ChallengeView[]>;
  /** A challenge I am in or invited to; null otherwise. */
  getChallenge(challengeId: string): Promise<ChallengeView | null>;
  /**
   * Creates a challenge for this week or a later one (Monday to Sunday,
   * Europe/Berlin), joins it and invites friends, who join themselves.
   * Name 1–40 characters and at least one friend, else `challengeInvalid`.
   */
  createChallenge(input: NewChallengeInput): Promise<ChallengeView>;
  /** Accepts an invitation. */
  joinChallenge(challengeId: string): Promise<void>;
  /** Leaves, or declines an invitation. The creator deletes instead. */
  leaveChallenge(challengeId: string): Promise<void>;
  /** Creator only: deletes the challenge for everyone. */
  deleteChallenge(challengeId: string): Promise<void>;

  // --- Sponsored challenges ------------------------------------------------
  /**
   * Running and upcoming sponsored challenges, and finished ones for 14 more
   * days (to fetch the reward). Running first. `friends` stays empty here.
   */
  listSponsoredChallenges(): Promise<SponsoredView[]>;
  /** One of the list, with the friends board; null if not (or no longer) listed. */
  getSponsoredChallenge(challengeId: string): Promise<SponsoredView | null>;
  /** Joins until the last day (`notAllowed` after). Joining twice is fine. */
  joinSponsoredChallenge(challengeId: string): Promise<void>;
  leaveSponsoredChallenge(challengeId: string): Promise<void>;
  /**
   * The reward code, once my proofs reach the goal (`goalNotReached` before,
   * `notAllowed` without joining). The server counts, not the app.
   */
  claimSponsoredReward(challengeId: string): Promise<string>;

  // --- Posts / feed ----------------------------------------------------
  /** Posts of me and my friends that I may see, newest first, without blocked users. */
  getFeed(): Promise<FeedItem[]>;
  /**
   * Discover: everyone's public posts except my own, newest first, without
   * blocked users. Friends' posts are in it too; only those allow reactions.
   */
  getDiscover(): Promise<FeedItem[]>;
  /** A user's posts that I may see: all of mine, friends' public and friends posts, strangers' public ones. */
  getPostsOfUser(userId: string): Promise<FeedItem[]>;
  /**
   * Best proof per kind (longest run, fastest ride, …) among the user's posts
   * that I may see: all of mine, for others only what their visibility allows.
   */
  getPersonalBests(userId: string): Promise<PersonalBestEntry[]>;
  /**
   * Berlin days (YYYY-MM-DD, ascending) from `from` on with at least one
   * proof, private ones included: they count for the streak, which friends
   * see too. Only dates, no content. Mine and friends'; anyone else gets [].
   */
  getProofDays(userId: string, from: string): Promise<string[]>;
  /**
   * The proof post of an own, verified activity: back + front photo straight
   * from the camera. At most one post per activity, and only within 1 h of
   * verification. Stores the photos and updates the streak (on the server the
   * trigger on posts does that).
   */
  createPost(input: NewPostInput): Promise<FeedItem>;
  /** Changes who sees one of my posts (`notAllowed` for others' posts). */
  setPostVisibility(postId: string, visibility: PostVisibility): Promise<void>;
  /** The post of a visible activity, or null if there is none (yet). */
  getPostOfActivity(activityId: string): Promise<FeedItem | null>;
  /** A post I may see; null otherwise (e.g. after a block). */
  getPost(postId: string): Promise<FeedItem | null>;
  /**
   * Calls `onNewPost` when a friend posts (Supabase Realtime). The prototype
   * has no other devices, so nothing ever arrives there. Returns an unsubscribe fn.
   */
  subscribeToFeed(onNewPost: () => void): () => void;

  /** False after a request failed for lack of network, until one gets through. Always true in the prototype. */
  isOnline(): boolean;
  /** Hears when that changes. */
  subscribeToConnection(listener: (online: boolean) => void): () => void;

  // --- Reactions and comments -------------------------------------------
  /**
   * Gives my reaction with this emoji, or takes it back if I already gave it
   * (one per user and emoji). Returns the post's reactions afterwards.
   * Reactions and comments are for the owner and friends (`notAllowed` on a
   * stranger's public post).
   */
  toggleReaction(postId: string, emoji: ReactionEmoji): Promise<ReactionCount[]>;
  /**
   * My live reaction: a selfie taken live with the front camera (never from
   * the gallery). Same rule as emojis (owner and friends). Replaces my earlier
   * one on that post. Returns the post's live reactions.
   */
  setLiveReaction(postId: string, photoUri: string): Promise<LiveReactionItem[]>;
  /** Removes a live reaction: my own, or anyone's on my post. */
  removeLiveReaction(postId: string, userId: string): Promise<LiveReactionItem[]>;
  /** Comments of a visible post, oldest first, only by people I may see. */
  getComments(postId: string): Promise<CommentItem[]>;
  /** Stores the trimmed text (1–500 characters, else `commentInvalid`). */
  addComment(postId: string, text: string): Promise<CommentItem>;
  /** The author deletes their comment; the post owner deletes any on their post. */
  deleteComment(commentId: string): Promise<void>;
  /**
   * What friends did on my proofs (reactions, comments, live selfies), who
   * asks to be friends and who said yes to me. Newest first, the last
   * `INBOX_DAYS` days, at most `INBOX_LIMIT`. Never my own doings, never
   * people I may no longer see.
   */
  getInbox(): Promise<InboxItem[]>;

  // --- Activities --------------------------------------------------------
  /**
   * Verifies and stores an activity of the signed-in user and returns it
   * (status verified or rejected, with reasons). The prototype verifies on
   * the phone; with Supabase the Edge Function `verify-activity` does it with
   * the same code from src/verification (step 5). Raw fixes are kept for
   * 7 days, owner only.
   */
  submitActivity(input: ActivitySubmission): Promise<Activity>;
  /** Own activity, or one whose post I may see; null otherwise. */
  getActivity(activityId: string): Promise<Activity | null>;
  /**
   * The route others may see (300 m cut at both ends). Null for activities
   * without GPS, for routes under 1 km, and for activities one may not see.
   */
  getPublicRoute(activityId: string): Promise<LatLng[] | null>;

  // --- Safety ------------------------------------------------------------
  /**
   * Reports a post, comment or profile for moderation. Only moderators see
   * it, and not even they see who reported.
   */
  report(input: NewReport): Promise<void>;
  /**
   * Ends the friendship (and open requests) and hides all content in both
   * directions. Unblocking does not restore the friendship.
   */
  blockUser(userId: string): Promise<void>;
  unblockUser(userId: string): Promise<void>;
  listBlockedUsers(): Promise<PublicProfile[]>;

  // --- Moderation --------------------------------------------------------
  /** Whether I may moderate (Supabase: public.moderators; prototype: lena.laeuft). */
  isModerator(): Promise<boolean>;
  /** Open reports grouped per target, most reported first. Moderators only (else notAllowed). */
  getModerationQueue(): Promise<ModerationItem[]>;
  /**
   * Dismisses the reports, removes the post or comment, or deletes the
   * account. Only for targets with open reports (else notFound), never one's
   * own account (notAllowed).
   */
  moderate(action: ModerationAction): Promise<void>;

  // --- Account -----------------------------------------------------------
  /** Deletes the signed-in user and all their data, then signs out. */
  deleteAccount(): Promise<void>;
}

/** Discover shows at most this many posts (newest first). */
export const DISCOVER_LIMIT = 50;

export interface NewProfileInput {
  username: string;
  /** YYYY-MM-DD */
  birthdate: string;
  favoriteSports: Sport[];
}

export interface NewPostInput {
  activityId: string;
  /** Photos as the camera returned them (temporary file URIs, data URIs on web). */
  photoBackUri: string;
  photoFrontUri: string;
  visibility: PostVisibility;
}

export interface NewChallengeInput {
  name: string;
  metric: ChallengeMetric;
  /** Monday, YYYY-MM-DD (Europe/Berlin). */
  weekStart: string;
  /** Friends to invite (at least one). */
  inviteIds: string[];
}

export interface NewReport {
  targetType: ReportTargetType;
  targetId: string;
  reason: ReportReason;
}

/** A pitch from OpenStreetMap, before it has a row id. */
export type NewVenue = VenueInput;

/** What the app sends when an activity ends (same shape the server parses). */
export type { ActivitySubmission };

export class DataStoreError extends Error {
  constructor(
    public readonly code:
      | 'notSignedIn'
      | 'usernameTaken'
      | 'usernameInvalid'
      | 'tooYoung'
      | 'birthdateInvalid'
      | 'notFound'
      | 'notAllowed'
      | 'notVerified'
      | 'postWindowClosed'
      | 'alreadyPosted'
      | 'commentInvalid'
      | 'challengeInvalid'
      | 'goalNotReached'
      /** The server did not answer: no network or too slow. Worth trying again. */
      | 'offline',
    message?: string,
  ) {
    super(message ?? code);
    this.name = 'DataStoreError';
  }
}
