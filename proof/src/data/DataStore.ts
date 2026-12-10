import type { FeedItem, Profile, PublicProfile, Sport } from './types';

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

export class DataStoreError extends Error {
  constructor(
    public readonly code:
      | 'notSignedIn'
      | 'usernameTaken'
      | 'usernameInvalid'
      | 'tooYoung'
      | 'birthdateInvalid'
      | 'notFound'
      | 'notAllowed',
    message?: string,
  ) {
    super(message ?? code);
    this.name = 'DataStoreError';
  }
}
