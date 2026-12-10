import type {
  Activity,
  FeedItem,
  HealthWorkout,
  LatLng,
  Profile,
  PublicProfile,
  Sport,
  TrackPoint,
  Venue,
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

  // --- Posts / feed ----------------------------------------------------
  /** Posts of me and my friends, newest first, without blocked users. */
  getFeed(): Promise<FeedItem[]>;
  getPostsOfUser(userId: string): Promise<FeedItem[]>;
  /**
   * The proof post of an own, verified activity: back + front photo straight
   * from the camera. At most one post per activity, and only within 1 h of
   * verification. Stores the photos and updates the streak (on the server the
   * trigger on posts does that).
   */
  createPost(input: NewPostInput): Promise<FeedItem>;
  /** The post of a visible activity, or null if there is none (yet). */
  getPostOfActivity(activityId: string): Promise<FeedItem | null>;

  // --- Activities --------------------------------------------------------
  /**
   * Verifies and stores an activity of the signed-in user and returns it
   * (status verified or rejected, with reasons). The prototype verifies on
   * the phone; with Supabase the Edge Function `verify-activity` does it with
   * the same code from src/verification (step 5). Raw fixes are kept for
   * 7 days, owner only.
   */
  submitActivity(input: ActivitySubmission): Promise<Activity>;
  /** Own or a friend's activity; null otherwise. */
  getActivity(activityId: string): Promise<Activity | null>;
  /**
   * The route friends may see (300 m cut at both ends). Null for activities
   * without GPS, for routes under 1 km, and for activities one may not see.
   */
  getPublicRoute(activityId: string): Promise<LatLng[] | null>;

  // --- Safety ------------------------------------------------------------
  blockUser(userId: string): Promise<void>;
  unblockUser(userId: string): Promise<void>;
  listBlockedUsers(): Promise<PublicProfile[]>;

  // --- Account -----------------------------------------------------------
  /** Deletes the signed-in user and all their data, then signs out. */
  deleteAccount(): Promise<void>;
}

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
}

/** A sports pitch as found on OpenStreetMap (the store assigns the id). */
export type NewVenue = Omit<Venue, 'id'>;

/** Raw input for verification. Times are Unix epoch milliseconds. */
export type ActivitySubmission =
  | { source: 'gps'; sport: 'run' | 'ride'; startedAt: number; endedAt: number; points: TrackPoint[] }
  | { source: 'health'; sport: 'gym'; workout: HealthWorkout }
  | {
      source: 'checkin';
      sport: 'team';
      venue: NewVenue;
      startedAt: number;
      endedAt: number;
      /** Location queries every 3 min; the first one is the check-in. */
      pings: TrackPoint[];
    };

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
      | 'alreadyPosted',
    message?: string,
  ) {
    super(message ?? code);
    this.name = 'DataStoreError';
  }
}
