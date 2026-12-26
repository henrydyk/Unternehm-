import { FunctionsHttpError, type PostgrestError, type SupabaseClient } from '@supabase/supabase-js';

import { normalizeComment } from '@/lib/comment';
import { newId } from '@/lib/id';
import { normalizeUsername, validateUsername } from '@/lib/username';
import { checkBirthdate } from '@/verification/age';
import { rankLeaderboard } from '@/verification/challenge';
import { checkPostAllowed, type PostRefusal } from '@/verification/post';
import { personalBests, type RecordSport } from '@/verification/records';
import { SPONSORED_LIST_DAYS } from '@/verification/sponsored';
import type { ActivitySubmission } from '@/verification/submission';
import { addDays, berlinDate, weekStartOf } from '@/verification/time';

import {
  DataStoreError,
  DISCOVER_LIMIT,
  type DataStore,
  type NewChallengeInput,
  type NewPostInput,
  type NewProfileInput,
  type NewReport,
} from '../DataStore';
import { finishInbox } from '../inbox';
import { isPlaceholderPhoto } from '../photos';
import type { Connection } from './connection';
import { isNetworkError } from './networkFetch';
import {
  CHALLENGE_METRICS,
  CHALLENGE_NAME_MAX,
  isPostVisibility,
  REACTION_EMOJIS,
  REPORT_REASONS,
  SPORTS,
  type Activity,
  type ChallengeView,
  type CommentItem,
  type FeedItem,
  type LiveReactionItem,
  type ModerationAction,
  type ModerationItem,
  type FriendRelation,
  type FriendRequest,
  type InboxItem,
  type LatLng,
  type LeaderboardRow,
  type PersonalBestEntry,
  type PostVisibility,
  type Profile,
  type PublicProfile,
  type ReactionCount,
  type ReactionEmoji,
  type Sport,
  type SponsoredView,
  type UserRef,
  type UserSearchResult,
} from '../types';
import {
  countReactions,
  POST_SELECT,
  PROFILE_COLUMNS,
  SPONSORED_COLUMNS,
  toActivity,
  toChallenge,
  toComment,
  toPost,
  toProfile,
  toPublicProfile,
  toModerationItem,
  toSponsoredChallenge,
  type ModerationItemJson,
  type ActivityRow,
  type ChallengeRow,
  type CommentRow,
  type MyProfileRow,
  type PostRow,
  type ProfileRow,
  type SponsoredOverviewRow,
  type SponsoredRow,
} from './rows';

export interface SupabaseDataStoreOptions {
  /** Bytes of a photo the camera took (file URI on the phone, data URI on the web). */
  readPhoto: (uri: string) => Promise<ArrayBuffer>;
  /** Fed by the client's networkFetch; without one the store counts as always online (tests). */
  connection?: Connection;
}

/** One row of public.my_inbox(). */
interface InboxRow {
  kind: string;
  actor_id: string;
  actor_username: string;
  actor_avatar_path: string | null;
  post_id: string | null;
  post_created_at: string | null;
  sport: Sport | null;
  emoji: string | null;
  body: string | null;
  selfie_path: string | null;
  created_at: string;
}
const INBOX_KINDS: ReadonlySet<string> = new Set(['reaction', 'comment', 'liveReaction', 'friendAccepted']);

const BUCKET = 'proofs';
/** Profile pictures: <user>/<uuid>.jpg, readable by me and friends (like the profile). */
const AVATAR_BUCKET = 'avatars';
/** Live reaction selfies: <reactor>/<post>/<uuid>.jpg, readable like the reaction. */
const REACTION_BUCKET = 'reactions';
const SIGNED_URL_TTL_S = 60 * 60;
/** Reuse a signed URL while it is valid for at least this long. */
const SIGNED_URL_MIN_LEFT_MS = 10 * 60 * 1000;
const FEED_LIMIT = 100;

const REFUSAL_ERROR: Record<PostRefusal, DataStoreError['code']> = {
  not_verified: 'notVerified',
  post_window_closed: 'postWindowClosed',
  already_posted: 'alreadyPosted',
};

/** Postgres error codes the app turns into DataStoreErrors. */
const PG = {
  uniqueViolation: '23505',
  foreignKeyViolation: '23503',
  checkViolation: '23514',
  insufficientPrivilege: '42501',
} as const;

/** Unexpected database or network trouble: not a user mistake. No network is its own code, worth a retry. */
function failure(error: PostgrestError | Error): Error {
  if (isNetworkError(error)) return new DataStoreError('offline');
  return new Error(`Supabase: ${error.message}`);
}

/**
 * Production backend. Supabase Auth (anonymous until Apple/Google sign-in in
 * step 6), Postgres with the RLS policies from supabase/migrations, Storage
 * bucket "proofs" with signed URLs, and the Edge Functions verify-activity,
 * delete-account and moderation. RLS decides what a user sees; this class only maps.
 */
interface BestRow {
  id: string;
  created_at: string;
  activity: {
    sport: RecordSport;
    status: string;
    distance_m: number | null;
    duration_s: number;
    avg_pace_s_per_km: number | null;
  } | null;
}

export class SupabaseDataStore implements DataStore {
  readonly backend = 'supabase' as const;

  /** Signed in AND onboarded (has a profile). */
  private userId: string | null = null;
  private readonly listeners = new Set<(userId: string | null) => void>();
  private initPromise: Promise<void> | null = null;
  private readonly signedUrls = new Map<string, { url: string; expiresAt: number }>();

  constructor(
    private readonly client: SupabaseClient,
    private readonly options: SupabaseDataStoreOptions,
  ) {}

  // --- Session ---------------------------------------------------------

  init(): Promise<void> {
    this.initPromise ??= this.load();
    return this.initPromise;
  }

  private async load(): Promise<void> {
    const { data } = await this.client.auth.getSession();
    const sessionUser = data.session?.user.id ?? null;
    if (sessionUser) {
      try {
        // A session without a profile is an onboarding that never finished.
        this.userId = (await this.fetchMyProfile()) ? sessionUser : null;
      } catch {
        // Offline at start: trust the stored session rather than sending an
        // existing user back into onboarding.
        this.userId = sessionUser;
      }
    }
    this.client.auth.onAuthStateChange((event) => {
      // No Supabase calls in here (they would wait for this callback).
      if (event === 'SIGNED_OUT') this.setUser(null);
    });
  }

  getSessionUserId(): string | null {
    return this.userId;
  }

  onSessionChange(listener: (userId: string | null) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  async signOut(): Promise<void> {
    await this.client.auth.signOut();
    this.setUser(null);
  }

  // --- Prototype only: there are no test users on a real server ----------

  async listTestUsers(): Promise<PublicProfile[]> {
    return [];
  }

  async signInAsTestUser(): Promise<void> {
    throw new DataStoreError('notAllowed');
  }

  async resetPrototypeData(): Promise<void> {
    throw new DataStoreError('notAllowed');
  }

  // --- Profiles --------------------------------------------------------

  async isUsernameAvailable(username: string): Promise<boolean> {
    const name = normalizeUsername(username);
    if (validateUsername(name)) return false;
    const { data, error } = await this.client.rpc('username_available', { p_username: name });
    if (error) throw failure(error);
    return data === true;
  }

  async createProfile(input: NewProfileInput): Promise<Profile> {
    const username = normalizeUsername(input.username);
    if (validateUsername(username)) throw new DataStoreError('usernameInvalid');
    const age = checkBirthdate(input.birthdate, berlinDate(new Date()));
    if (!age.ok) throw new DataStoreError(age.reason === 'tooYoung' ? 'tooYoung' : 'birthdateInvalid');

    // Reuse the session of an onboarding that broke off, else start a new account.
    let authUser = (await this.client.auth.getSession()).data.session?.user.id ?? null;
    if (!authUser) {
      const { data, error } = await this.client.auth.signInAnonymously();
      if (error || !data.user) throw failure(error ?? new Error('no user'));
      authUser = data.user.id;
    }

    const favoriteSports = SPORTS.filter((s) => input.favoriteSports.includes(s));
    const { error } = await this.client
      .from('profiles')
      .insert({ id: authUser, username, birthdate: input.birthdate, favorite_sports: favoriteSports });
    if (error) {
      if (error.code === PG.uniqueViolation && error.message.includes('username')) {
        throw new DataStoreError('usernameTaken');
      }
      if (error.code === PG.checkViolation) {
        if (error.message.includes('too young')) throw new DataStoreError('tooYoung');
        if (error.message.includes('birthdate')) throw new DataStoreError('birthdateInvalid');
        throw new DataStoreError('usernameInvalid');
      }
      // A retry after a lost answer: the profile is already there.
      if (error.code !== PG.uniqueViolation) throw failure(error);
    }
    const profile = await this.fetchMyProfile();
    if (!profile) throw new DataStoreError('notFound');
    this.setUser(profile.id);
    return profile;
  }

  async getMyProfile(): Promise<Profile | null> {
    if (!this.userId) return null;
    return this.fetchMyProfile();
  }

  private async fetchMyProfile(): Promise<Profile | null> {
    const { data, error } = await this.client.rpc('my_profile').maybeSingle<MyProfileRow>();
    if (error) throw failure(error);
    if (!data) return null;
    const urls = await this.avatarUrls([data.avatar_path]);
    return toProfile(data, data.avatar_path ? (urls.get(data.avatar_path) ?? null) : null);
  }

  async getProfile(userId: string): Promise<PublicProfile | null> {
    const me = this.requireUser();
    const [profile, blocked] = await Promise.all([
      this.client.from('profiles').select(PROFILE_COLUMNS).eq('id', userId).maybeSingle<ProfileRow>(),
      this.blockedIds(me),
    ]);
    if (profile.error) throw failure(profile.error);
    // RLS also shows whom I blocked (for the block list); that is not "visible".
    if (!profile.data || blocked.has(userId)) return null;
    const [result] = await this.withAvatars([profile.data]);
    return result ?? null;
  }

  async getUser(userId: string): Promise<UserSearchResult | null> {
    const me = this.requireUser();
    const user = await this.findUserById(userId);
    return user ? { id: user.id, username: user.username, relation: await this.relationTo(me, user.id) } : null;
  }

  /** Name of anyone not blocked either way (not me), like the username search. */
  private async findUserById(userId: string): Promise<UserRef | null> {
    if (!/^[0-9a-f-]{36}$/i.test(userId)) return null;
    const { data, error } = await this.client
      .rpc('find_user_by_id', { p_user_id: userId })
      .maybeSingle<{ id: string; username: string }>();
    if (error) throw failure(error);
    // Strangers see a name only (private profiles): no picture.
    return data ? { id: data.id, username: data.username, avatarUrl: null } : null;
  }

  async setDefaultPostVisibility(visibility: PostVisibility): Promise<void> {
    const me = this.requireUser();
    if (!isPostVisibility(visibility)) throw new DataStoreError('notAllowed');
    const { error } = await this.client.from('profiles').update({ default_post_visibility: visibility }).eq('id', me);
    if (error) throw failure(error);
  }

  async setAvatar(imageUri: string): Promise<Profile> {
    const me = this.requireUser();
    const before = await this.fetchMyProfileRow();
    if (!before) throw new DataStoreError('notSignedIn');
    // A new file per change: cached signed URLs of the old one simply expire.
    const path = `${me}/${newId()}.jpg`;
    const bytes = await this.options.readPhoto(imageUri);
    const upload = await this.client.storage
      .from(AVATAR_BUCKET)
      .upload(path, bytes, { contentType: 'image/jpeg', upsert: false });
    if (upload.error) throw failure(upload.error);
    const { error } = await this.client.from('profiles').update({ avatar_path: path }).eq('id', me);
    if (error) {
      await this.client.storage.from(AVATAR_BUCKET).remove([path]);
      throw failure(error);
    }
    if (before.avatar_path) await this.client.storage.from(AVATAR_BUCKET).remove([before.avatar_path]);
    const profile = await this.fetchMyProfile();
    if (!profile) throw new DataStoreError('notFound');
    return profile;
  }

  async removeAvatar(): Promise<Profile> {
    const me = this.requireUser();
    const before = await this.fetchMyProfileRow();
    if (!before) throw new DataStoreError('notSignedIn');
    const { error } = await this.client.from('profiles').update({ avatar_path: null }).eq('id', me);
    if (error) throw failure(error);
    if (before.avatar_path) await this.client.storage.from(AVATAR_BUCKET).remove([before.avatar_path]);
    const profile = await this.fetchMyProfile();
    if (!profile) throw new DataStoreError('notFound');
    return profile;
  }

  private async fetchMyProfileRow(): Promise<MyProfileRow | null> {
    const { data, error } = await this.client.rpc('my_profile').maybeSingle<MyProfileRow>();
    if (error) throw failure(error);
    return data;
  }

  /** Profiles with their pictures (signed URLs; Storage allows me and friends). */
  private async withAvatars(rows: ProfileRow[]): Promise<PublicProfile[]> {
    const urls = await this.avatarUrls(rows.map((r) => r.avatar_path));
    return rows.map((row) => toPublicProfile(row, row.avatar_path ? (urls.get(row.avatar_path) ?? null) : null));
  }

  private avatarUrls(paths: (string | null | undefined)[]): Promise<Map<string, string>> {
    return this.signedUrlsFor(
      paths.filter((p): p is string => !!p),
      AVATAR_BUCKET,
    );
  }

  // --- Friends -----------------------------------------------------------

  async findUserByUsername(username: string): Promise<UserSearchResult | null> {
    const me = this.requireUser();
    const name = normalizeUsername(username);
    if (validateUsername(name)) return null;
    const { data, error } = await this.client
      .rpc('find_user_by_username', { p_username: name })
      .maybeSingle<{ id: string; username: string }>();
    if (error) throw failure(error);
    if (!data) return null;
    return { id: data.id, username: data.username, relation: await this.relationTo(me, data.id) };
  }

  async listFriends(): Promise<PublicProfile[]> {
    const me = this.requireUser();
    // Visible profiles are me, my friends and whom I blocked (no longer friends).
    const [profiles, blocked] = await Promise.all([
      this.client.from('profiles').select(PROFILE_COLUMNS).neq('id', me).returns<ProfileRow[]>(),
      this.blockedIds(me),
    ]);
    if (profiles.error) throw failure(profiles.error);
    const visible = (profiles.data ?? []).filter((p) => !blocked.has(p.id));
    return (await this.withAvatars(visible)).sort((a, b) => a.username.localeCompare(b.username));
  }

  async listFriendRequests(): Promise<FriendRequest[]> {
    this.requireUser();
    const { data, error } = await this.client.rpc('friend_requests');
    if (error) throw failure(error);
    const rows = (data ?? []) as {
      user_id: string;
      username: string;
      direction: 'incoming' | 'outgoing';
      created_at: string;
    }[];
    return rows
      .map((r) => ({ userId: r.user_id, username: r.username, direction: r.direction, createdAt: r.created_at }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async sendFriendRequest(userId: string): Promise<FriendRelation> {
    const me = this.requireUser();
    if (userId === me) throw new DataStoreError('notAllowed');
    const relation = await this.relationTo(me, userId);
    if (relation === 'incoming') {
      await this.acceptFriendRequest(userId);
      return 'friends';
    }
    if (relation !== 'none') return relation;

    const { error } = await this.client.from('friendships').insert({ requester_id: me, addressee_id: userId });
    if (error) {
      // Blocked (either way) or no such user: both look like "nobody there".
      if (error.code === PG.insufficientPrivilege || error.code === PG.foreignKeyViolation) {
        throw new DataStoreError('notFound');
      }
      // They asked me at the same moment.
      if (error.code === PG.uniqueViolation) return this.relationTo(me, userId);
      throw failure(error);
    }
    return 'outgoing';
  }

  async getInstantFriends(): Promise<string[]> {
    // Real people answer for themselves.
    return [];
  }

  async acceptFriendRequest(userId: string): Promise<void> {
    const me = this.requireUser();
    const { data, error } = await this.client
      .from('friendships')
      .update({ status: 'accepted' })
      .eq('requester_id', userId)
      .eq('addressee_id', me)
      .eq('status', 'pending')
      .select('requester_id');
    if (error) throw failure(error);
    if (!data || data.length === 0) throw new DataStoreError('notFound');
  }

  async removeFriendship(userId: string): Promise<void> {
    const me = this.requireUser();
    const { error } = await this.client.from('friendships').delete().or(this.pairFilter(me, userId));
    if (error) throw failure(error);
  }

  private async relationTo(me: string, other: string): Promise<FriendRelation> {
    const { data, error } = await this.client
      .from('friendships')
      .select('requester_id, status')
      .or(this.pairFilter(me, other))
      .maybeSingle<{ requester_id: string; status: 'pending' | 'accepted' }>();
    if (error) throw failure(error);
    if (!data) return 'none';
    if (data.status === 'accepted') return 'friends';
    return data.requester_id === me ? 'outgoing' : 'incoming';
  }

  /** PostgREST filter for the friendship row of two users, in either direction. */
  private pairFilter(a: string, b: string): string {
    const uuid = /^[0-9a-f-]{36}$/i;
    if (!uuid.test(a) || !uuid.test(b)) throw new DataStoreError('notFound');
    return `and(requester_id.eq.${a},addressee_id.eq.${b}),and(requester_id.eq.${b},addressee_id.eq.${a})`;
  }

  // --- Challenges --------------------------------------------------------

  async listChallenges(): Promise<ChallengeView[]> {
    const me = this.requireUser();
    const views = await this.challengeViews(me);
    return views.sort(
      (a, b) =>
        b.challenge.weekStart.localeCompare(a.challenge.weekStart) || a.challenge.name.localeCompare(b.challenge.name),
    );
  }

  async getChallenge(challengeId: string): Promise<ChallengeView | null> {
    const me = this.requireUser();
    return (await this.challengeViews(me, challengeId))[0] ?? null;
  }

  async createChallenge(input: NewChallengeInput): Promise<ChallengeView> {
    this.requireUser();
    const name = input.name.trim();
    const length = [...name].length;
    const thisWeek = weekStartOf(berlinDate(new Date()));
    const invites = [...new Set(input.inviteIds)];
    if (
      length < 1 ||
      length > CHALLENGE_NAME_MAX ||
      !(CHALLENGE_METRICS as readonly string[]).includes(input.metric) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(input.weekStart) ||
      weekStartOf(input.weekStart) !== input.weekStart ||
      input.weekStart < thisWeek ||
      invites.length === 0
    ) {
      throw new DataStoreError('challengeInvalid');
    }
    const { data, error } = await this.client.rpc('create_challenge', {
      p_name: name,
      p_metric: input.metric,
      p_week_start: input.weekStart,
      p_invite_ids: invites,
    });
    if (error) {
      // An invite for someone who is not (or no longer) a friend.
      if (error.code === PG.insufficientPrivilege) throw new DataStoreError('notAllowed');
      if (error.code === PG.checkViolation) throw new DataStoreError('challengeInvalid');
      throw failure(error);
    }
    const view = await this.getChallenge(data as string);
    if (!view) throw new DataStoreError('notFound');
    return view;
  }

  async joinChallenge(challengeId: string): Promise<void> {
    const me = this.requireUser();
    const { data, error } = await this.client
      .from('challenge_members')
      .update({ joined_at: new Date().toISOString() })
      .eq('challenge_id', challengeId)
      .eq('user_id', me)
      .is('joined_at', null)
      .select('user_id');
    if (error) throw failure(error);
    if (data && data.length > 0) return;
    // Nothing to update: already joined is fine, not invited is not.
    const member = await this.client
      .from('challenge_members')
      .select('user_id')
      .eq('challenge_id', challengeId)
      .eq('user_id', me)
      .maybeSingle();
    if (member.error) throw failure(member.error);
    if (!member.data) throw new DataStoreError('notFound');
  }

  async leaveChallenge(challengeId: string): Promise<void> {
    const me = this.requireUser();
    const view = await this.getChallenge(challengeId);
    if (!view) throw new DataStoreError('notFound');
    if (view.isCreator) throw new DataStoreError('notAllowed');
    const { error } = await this.client
      .from('challenge_members')
      .delete()
      .eq('challenge_id', challengeId)
      .eq('user_id', me);
    if (error) throw failure(error);
  }

  async deleteChallenge(challengeId: string): Promise<void> {
    this.requireUser();
    const view = await this.getChallenge(challengeId);
    if (!view) throw new DataStoreError('notFound');
    if (!view.isCreator) throw new DataStoreError('notAllowed');
    const { error } = await this.client.from('challenges').delete().eq('id', challengeId);
    if (error) throw failure(error);
  }

  private async challengeViews(me: string, onlyId?: string): Promise<ChallengeView[]> {
    let query = this.client.from('challenges').select('*, challenge_members(user_id, joined_at)');
    if (onlyId) query = query.eq('id', onlyId);
    const { data, error } =
      await query.returns<(ChallengeRow & { challenge_members: { user_id: string; joined_at: string | null }[] })[]>();
    if (error) throw failure(error);

    const rows = (data ?? []).filter((c) => c.challenge_members.some((m) => m.user_id === me));
    const creatorIds = [...new Set(rows.map((c) => c.created_by).filter((id): id is string => id !== null))];
    const [creators, blocked] = await Promise.all([this.profilesById(creatorIds), this.blockedIds(me)]);

    return Promise.all(
      rows.map(async (row): Promise<ChallengeView> => {
        const mine = row.challenge_members.find((m) => m.user_id === me)!;
        const membership = mine.joined_at ? 'joined' : 'invited';
        const leaderboard = membership === 'joined' ? await this.leaderboard(me, row.id) : [];
        const creator = row.created_by ? creators.get(row.created_by) : undefined;
        const creatorUsername =
          leaderboard.find((r) => r.userId === row.created_by)?.username ??
          (creator && !blocked.has(creator.id) ? creator.username : null);
        return {
          challenge: toChallenge(row),
          creatorUsername,
          isCreator: row.created_by === me,
          membership,
          leaderboard,
          invitedCount: row.challenge_members.filter((m) => m.joined_at === null).length,
        };
      }),
    );
  }

  private async leaderboard(me: string, challengeId: string): Promise<LeaderboardRow[]> {
    const { data, error } = await this.client.rpc('challenge_leaderboard', { p_challenge_id: challengeId });
    if (error) throw failure(error);
    const rows = ((data ?? []) as { user_id: string; username: string; value: number | string }[]).map((r) => ({
      userId: r.user_id,
      username: r.username,
      value: Number(r.value),
    }));
    return rankLeaderboard(rows).map((r) => ({ ...r, isMe: r.userId === me }));
  }

  // --- Sponsored challenges --------------------------------------------

  async listSponsoredChallenges(): Promise<SponsoredView[]> {
    this.requireUser();
    const today = berlinDate(new Date());
    const views = await this.sponsoredViews();
    const rank = (v: SponsoredView) =>
      v.challenge.startsOn > today ? 1 : v.challenge.endsOn < today ? 2 : 0; // running, upcoming, ended
    return views.sort(
      (a, b) =>
        rank(a) - rank(b) ||
        a.challenge.endsOn.localeCompare(b.challenge.endsOn) ||
        a.challenge.name.localeCompare(b.challenge.name),
    );
  }

  async getSponsoredChallenge(challengeId: string): Promise<SponsoredView | null> {
    const me = this.requireUser();
    const view = (await this.sponsoredViews(challengeId))[0];
    if (!view) return null;
    if (!view.joined) return view;
    const { data, error } = await this.client.rpc('sponsored_friends', { p_challenge_id: challengeId });
    if (error) throw failure(error);
    const rows = ((data ?? []) as { user_id: string; username: string; value: number | string }[]).map((r) => ({
      userId: r.user_id,
      username: r.username,
      value: Number(r.value),
    }));
    return { ...view, friends: rankLeaderboard(rows).map((r) => ({ ...r, isMe: r.userId === me })) };
  }

  async joinSponsoredChallenge(challengeId: string): Promise<void> {
    const me = this.requireUser();
    const { error } = await this.client.from('sponsored_members').insert({ challenge_id: challengeId, user_id: me });
    if (!error || error.code === PG.uniqueViolation) return;
    // The policy refuses finished challenges; an unknown id fails the foreign key.
    if (error.code === PG.insufficientPrivilege) throw new DataStoreError('notAllowed');
    if (error.code === PG.foreignKeyViolation) throw new DataStoreError('notFound');
    throw failure(error);
  }

  async leaveSponsoredChallenge(challengeId: string): Promise<void> {
    const me = this.requireUser();
    const { error } = await this.client
      .from('sponsored_members')
      .delete()
      .eq('challenge_id', challengeId)
      .eq('user_id', me);
    if (error) throw failure(error);
  }

  async claimSponsoredReward(challengeId: string): Promise<string> {
    this.requireUser();
    const { data, error } = await this.client.rpc('claim_sponsored_reward', { p_challenge_id: challengeId });
    if (error) {
      if (error.code === PG.insufficientPrivilege) throw new DataStoreError('notAllowed');
      if (error.code === PG.checkViolation) throw new DataStoreError('goalNotReached');
      throw failure(error);
    }
    return data as string;
  }

  /** The challenges (no reward code) joined with sponsored_overview() (counts, my value and rank). */
  private async sponsoredViews(onlyId?: string): Promise<SponsoredView[]> {
    let query = this.client
      .from('sponsored_challenges')
      .select(SPONSORED_COLUMNS)
      .gte('ends_on', addDays(berlinDate(new Date()), -SPONSORED_LIST_DAYS));
    if (onlyId) query = query.eq('id', onlyId);
    const [challenges, overview] = await Promise.all([
      query.returns<SponsoredRow[]>(),
      this.client.rpc('sponsored_overview'),
    ]);
    if (challenges.error) throw failure(challenges.error);
    if (overview.error) throw failure(overview.error);
    const stats = new Map(((overview.data ?? []) as SponsoredOverviewRow[]).map((r) => [r.challenge_id, r]));
    return (challenges.data ?? []).flatMap((row): SponsoredView[] => {
      const s = stats.get(row.id);
      if (!s) return [];
      return [
        {
          challenge: toSponsoredChallenge(row),
          participants: s.participants,
          joined: s.joined,
          myValue: s.my_value === null ? null : Number(s.my_value),
          myRank: s.my_rank,
          claimed: s.claimed,
          friends: [],
        },
      ];
    });
  }

  // --- Feed ------------------------------------------------------------

  async getFeed(): Promise<FeedItem[]> {
    const me = this.requireUser();
    // feed_posts(): me and friends only; the posts policy still applies.
    const { data, error } = await this.client
      .rpc('feed_posts')
      .select(POST_SELECT)
      .order('created_at', { ascending: false })
      .limit(FEED_LIMIT);
    if (error) throw failure(error);
    // Untyped client: rpc() cannot know that feed_posts returns a set of posts.
    return this.toFeedItems(me, (data ?? []) as unknown as PostRow[]);
  }

  async getDiscover(): Promise<FeedItem[]> {
    const me = this.requireUser();
    // discover_posts(): public posts of everyone but me; the posts policy removes blocks.
    const { data, error } = await this.client
      .rpc('discover_posts')
      .select(POST_SELECT)
      .order('created_at', { ascending: false })
      .limit(DISCOVER_LIMIT);
    if (error) throw failure(error);
    return this.toFeedItems(me, (data ?? []) as unknown as PostRow[]);
  }

  async getPostsOfUser(userId: string): Promise<FeedItem[]> {
    const me = this.requireUser();
    const { data, error } = await this.client
      .from('posts')
      .select(POST_SELECT)
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(FEED_LIMIT)
      .returns<PostRow[]>();
    if (error) throw failure(error);
    return this.toFeedItems(me, data ?? []);
  }

  async getPersonalBests(userId: string): Promise<PersonalBestEntry[]> {
    this.requireUser();
    // Light: no photos, no reactions. The posts and activities policies leave
    // out what I may not see. Up to 1000 proofs (the API's row limit).
    const { data, error } = await this.client
      .from('posts')
      .select(
        'id, created_at, activity:activities!posts_activity_id_fkey(sport, status, distance_m, duration_s, avg_pace_s_per_km)',
      )
      .eq('user_id', userId)
      .order('created_at', { ascending: true })
      .limit(1000)
      .returns<BestRow[]>();
    if (error) throw failure(error);
    const proofs = (data ?? []).flatMap((row) =>
      row.activity && row.activity.status === 'verified'
        ? [
            {
              id: row.id,
              createdAt: row.created_at,
              activity: {
                sport: row.activity.sport,
                distanceM: row.activity.distance_m,
                durationS: row.activity.duration_s,
                avgPaceSPerKm: row.activity.avg_pace_s_per_km,
              },
            },
          ]
        : [],
    );
    return personalBests(proofs, (p) => p.activity).map((best) => ({
      kind: best.kind,
      value: best.value,
      postId: best.item.id,
      createdAt: best.item.createdAt,
    }));
  }

  async getProofDays(userId: string, from: string): Promise<string[]> {
    this.requireUser();
    const { data, error } = await this.client.rpc('proof_days', { p_user_id: userId, p_from: from });
    if (error) throw failure(error);
    return ((data ?? []) as { day: string }[]).map((row) => row.day);
  }

  async createPost(input: NewPostInput): Promise<FeedItem> {
    const me = this.requireUser();
    const activity = await this.getActivity(input.activityId);
    if (!activity) throw new DataStoreError('notFound');
    if (activity.userId !== me) throw new DataStoreError('notAllowed');
    if (!isPostVisibility(input.visibility)) throw new DataStoreError('notAllowed');
    await this.assertMayPost(activity);
    // Dev "test photos" are placeholders; a real post needs real camera photos.
    if (isPlaceholderPhoto(input.photoBackUri) || isPlaceholderPhoto(input.photoFrontUri)) {
      throw new DataStoreError('notAllowed');
    }

    const postId = newId();
    const paths = { back: `${me}/${postId}/back.jpg`, front: `${me}/${postId}/front.jpg` };
    const uploaded: string[] = [];
    try {
      for (const side of ['back', 'front'] as const) {
        const bytes = await this.options.readPhoto(side === 'back' ? input.photoBackUri : input.photoFrontUri);
        const { error } = await this.client.storage
          .from(BUCKET)
          .upload(paths[side], bytes, { contentType: 'image/jpeg', upsert: false });
        if (error) throw failure(error);
        uploaded.push(paths[side]);
      }
      const { error } = await this.client.from('posts').insert({
        id: postId,
        activity_id: activity.id,
        user_id: me,
        photo_back_path: paths.back,
        photo_front_path: paths.front,
        visibility: input.visibility,
      });
      if (error) {
        if (error.code === PG.uniqueViolation) throw new DataStoreError('alreadyPosted');
        if (error.code === PG.insufficientPrivilege) {
          // The insert policy said no: find out which rule (usually the 1-h window).
          await this.assertMayPost(activity);
          throw new DataStoreError('notAllowed');
        }
        throw failure(error);
      }
    } catch (error) {
      if (uploaded.length > 0) await this.client.storage.from(BUCKET).remove(uploaded);
      throw error;
    }

    const item = await this.getPost(postId);
    if (!item) throw new DataStoreError('notFound');
    return item;
  }

  async setPostVisibility(postId: string, visibility: PostVisibility): Promise<void> {
    const me = this.requireUser();
    if (!isPostVisibility(visibility)) throw new DataStoreError('notAllowed');
    const post = await this.requireVisiblePost(postId);
    if (post.userId !== me) throw new DataStoreError('notAllowed');
    const { data, error } = await this.client.from('posts').update({ visibility }).eq('id', postId).select('id');
    if (error) throw failure(error);
    if (!data || data.length === 0) throw new DataStoreError('notFound');
  }

  async getPostOfActivity(activityId: string): Promise<FeedItem | null> {
    const me = this.requireUser();
    const { data, error } = await this.client
      .from('posts')
      .select(POST_SELECT)
      .eq('activity_id', activityId)
      .maybeSingle<PostRow>();
    if (error) throw failure(error);
    return data ? ((await this.toFeedItems(me, [data]))[0] ?? null) : null;
  }

  async getPost(postId: string): Promise<FeedItem | null> {
    const me = this.requireUser();
    const { data, error } = await this.client.from('posts').select(POST_SELECT).eq('id', postId).maybeSingle<PostRow>();
    if (error) throw failure(error);
    return data ? ((await this.toFeedItems(me, [data]))[0] ?? null) : null;
  }

  /** The client-side preview of the insert policy (the server decides). */
  private async assertMayPost(activity: Activity): Promise<void> {
    const { count, error } = await this.client
      .from('posts')
      .select('id', { count: 'exact', head: true })
      .eq('activity_id', activity.id);
    if (error) throw failure(error);
    const refusal = checkPostAllowed(activity, (count ?? 0) > 0, Date.now());
    if (refusal) throw new DataStoreError(REFUSAL_ERROR[refusal]);
  }

  private async toFeedItems(me: string, rows: PostRow[]): Promise<FeedItem[]> {
    // Strangers' public posts come without the author (profiles policy): ask for the name.
    const strangers = new Map<string, UserRef | null>();
    for (const row of rows) if (!row.author) strangers.set(row.user_id, null);
    await Promise.all([...strangers.keys()].map(async (id) => strangers.set(id, await this.findUserById(id))));

    const complete = rows.flatMap((row) => {
      const author = row.author ?? strangers.get(row.user_id) ?? null;
      return author && row.activity ? [{ row, author, activity: row.activity }] : [];
    });
    const live = complete.flatMap(({ row }) => row.live_reactions ?? []);
    const [urls, avatars, selfies] = await Promise.all([
      this.signedUrlsFor(complete.flatMap(({ row }) => [row.photo_back_path, row.photo_front_path])),
      // Only the author embed (me and friends) carries a picture.
      this.avatarUrls([...complete.map(({ row }) => row.author?.avatar_path), ...live.map((r) => r.reactor?.avatar_path)]),
      this.signedUrlsFor(
        live.map((r) => r.photo_path),
        REACTION_BUCKET,
      ),
    ]);
    return complete.map(({ row, author, activity }) => ({
      post: toPost(row),
      photos: { back: urls.get(row.photo_back_path) ?? '', front: urls.get(row.photo_front_path) ?? '' },
      author: {
        id: author.id,
        username: author.username,
        avatarUrl: row.author?.avatar_path ? (avatars.get(row.author.avatar_path) ?? null) : null,
      },
      activity: toActivity(activity),
      route: activity.tracks_public?.polyline ?? null,
      reactions: countReactions(row.reactions ?? [], me),
      liveReactions: (row.live_reactions ?? [])
        .flatMap((r) =>
          r.reactor && selfies.has(r.photo_path)
            ? [
                {
                  user: {
                    id: r.reactor.id,
                    username: r.reactor.username,
                    avatarUrl: r.reactor.avatar_path ? (avatars.get(r.reactor.avatar_path) ?? null) : null,
                  },
                  photoUrl: selfies.get(r.photo_path) ?? '',
                  createdAt: r.created_at,
                  canDelete: r.user_id === me || row.user_id === me,
                },
              ]
            : [],
        )
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      commentCount: row.comments?.[0]?.count ?? 0,
      // The author embed follows the profiles policy (me and friends, no blocks):
      // exactly the people whose posts I may react to and comment on.
      canInteract: row.author !== null,
    }));
  }

  /**
   * Signed URLs (1 h) for photos; Storage checks the same rule as the post
   * (profile pictures: as the profile). Cached per bucket and path.
   */
  private async signedUrlsFor(paths: string[], bucket: string = BUCKET): Promise<Map<string, string>> {
    const now = Date.now();
    const result = new Map<string, string>();
    const missing: string[] = [];
    for (const path of new Set(paths)) {
      const cached = this.signedUrls.get(`${bucket}:${path}`);
      if (cached && cached.expiresAt - now > SIGNED_URL_MIN_LEFT_MS) result.set(path, cached.url);
      else missing.push(path);
    }
    if (missing.length > 0) {
      const { data, error } = await this.client.storage.from(bucket).createSignedUrls(missing, SIGNED_URL_TTL_S);
      if (error) throw failure(error);
      for (const entry of data ?? []) {
        if (!entry.path || entry.error || !entry.signedUrl) continue;
        this.signedUrls.set(`${bucket}:${entry.path}`, {
          url: entry.signedUrl,
          expiresAt: now + SIGNED_URL_TTL_S * 1000,
        });
        result.set(entry.path, entry.signedUrl);
      }
    }
    return result;
  }

  // --- Reactions and comments --------------------------------------------

  async toggleReaction(postId: string, emoji: ReactionEmoji): Promise<ReactionCount[]> {
    const me = this.requireUser();
    if (!(REACTION_EMOJIS as readonly string[]).includes(emoji)) throw new DataStoreError('notAllowed');
    await this.requireVisiblePost(postId);

    const removed = await this.client
      .from('reactions')
      .delete()
      .eq('post_id', postId)
      .eq('user_id', me)
      .eq('emoji', emoji)
      .select('emoji');
    if (removed.error) throw failure(removed.error);
    if (!removed.data || removed.data.length === 0) {
      const { error } = await this.client.from('reactions').insert({ post_id: postId, user_id: me, emoji });
      if (error && error.code !== PG.uniqueViolation) {
        // The post is visible, so a refusal means: a stranger's public post.
        if (error.code === PG.insufficientPrivilege) throw new DataStoreError('notAllowed');
        throw failure(error);
      }
    }

    const { data, error } = await this.client.from('reactions').select('emoji, user_id').eq('post_id', postId);
    if (error) throw failure(error);
    return countReactions(data ?? [], me);
  }

  async setLiveReaction(postId: string, photoUri: string): Promise<LiveReactionItem[]> {
    const me = this.requireUser();
    if (isPlaceholderPhoto(photoUri)) throw new DataStoreError('notAllowed');
    const post = await this.getPost(postId);
    if (!post) throw new DataStoreError('notFound');
    if (!post.canInteract) throw new DataStoreError('notAllowed');
    const before = await this.client
      .from('live_reactions')
      .select('photo_path')
      .eq('post_id', postId)
      .eq('user_id', me)
      .maybeSingle<{ photo_path: string }>();
    if (before.error) throw failure(before.error);

    const path = `${me}/${postId}/${newId()}.jpg`;
    const bytes = await this.options.readPhoto(photoUri);
    const upload = await this.client.storage
      .from(REACTION_BUCKET)
      .upload(path, bytes, { contentType: 'image/jpeg', upsert: false });
    if (upload.error) throw failure(upload.error);
    try {
      if (before.data) {
        const removed = await this.client.from('live_reactions').delete().eq('post_id', postId).eq('user_id', me);
        if (removed.error) throw failure(removed.error);
      }
      const { error } = await this.client.from('live_reactions').insert({ post_id: postId, user_id: me, photo_path: path });
      if (error) {
        if (error.code === PG.insufficientPrivilege) throw new DataStoreError('notAllowed');
        throw failure(error);
      }
    } catch (error) {
      await this.client.storage.from(REACTION_BUCKET).remove([path]);
      throw error;
    }
    if (before.data) await this.client.storage.from(REACTION_BUCKET).remove([before.data.photo_path]);
    return (await this.getPost(postId))?.liveReactions ?? [];
  }

  async removeLiveReaction(postId: string, userId: string): Promise<LiveReactionItem[]> {
    const me = this.requireUser();
    const post = await this.requireVisiblePost(postId);
    if (userId !== me && post.userId !== me) throw new DataStoreError('notAllowed');
    const row = await this.client
      .from('live_reactions')
      .select('photo_path')
      .eq('post_id', postId)
      .eq('user_id', userId)
      .maybeSingle<{ photo_path: string }>();
    if (row.error) throw failure(row.error);
    if (row.data) {
      // File first: Storage deletes only what I can still see, and the post
      // owner sees a friend's selfie only while the reaction exists.
      const removed = await this.client.storage.from(REACTION_BUCKET).remove([row.data.photo_path]);
      if (removed.error) throw failure(removed.error);
      const { error } = await this.client.from('live_reactions').delete().eq('post_id', postId).eq('user_id', userId);
      if (error) throw failure(error);
    }
    return (await this.getPost(postId))?.liveReactions ?? [];
  }

  async getComments(postId: string): Promise<CommentItem[]> {
    const me = this.requireUser();
    const post = await this.requireVisiblePost(postId);
    const { data, error } = await this.client
      .from('comments')
      .select(`id, post_id, user_id, text, created_at, author:profiles!comments_user_id_fkey(${PROFILE_COLUMNS})`)
      .eq('post_id', postId)
      .order('created_at', { ascending: true })
      .returns<(CommentRow & { author: ProfileRow | null })[]>();
    if (error) throw failure(error);
    const rows = (data ?? []).filter((row): row is CommentRow & { author: ProfileRow } => row.author !== null);
    const authors = await this.withAvatars(rows.map((row) => row.author));
    return rows.map((row, i) => ({
      comment: toComment(row),
      author: authors[i] ?? toPublicProfile(row.author),
      canDelete: row.user_id === me || post.userId === me,
    }));
  }

  async addComment(postId: string, text: string): Promise<CommentItem> {
    const me = this.requireUser();
    await this.requireVisiblePost(postId);
    const normalized = normalizeComment(text);
    if (normalized === null) throw new DataStoreError('commentInvalid');
    const { data, error } = await this.client
      .from('comments')
      .insert({ post_id: postId, user_id: me, text: normalized })
      .select(`id, post_id, user_id, text, created_at, author:profiles!comments_user_id_fkey(${PROFILE_COLUMNS})`)
      .single<CommentRow & { author: ProfileRow }>();
    if (error) {
      // The post is visible, so a refusal means: a stranger's public post.
      if (error.code === PG.insufficientPrivilege) throw new DataStoreError('notAllowed');
      if (error.code === PG.checkViolation) throw new DataStoreError('commentInvalid');
      throw failure(error);
    }
    // My own comment: I can always delete it.
    const [author] = await this.withAvatars([data.author]);
    return { comment: toComment(data), author: author ?? toPublicProfile(data.author), canDelete: true };
  }

  async deleteComment(commentId: string): Promise<void> {
    const me = this.requireUser();
    const { data, error } = await this.client
      .from('comments')
      .select('id, user_id, post:posts!comments_post_id_fkey(user_id)')
      .eq('id', commentId)
      .maybeSingle<{ id: string; user_id: string; post: { user_id: string } | null }>();
    if (error) throw failure(error);
    if (!data || !data.post) throw new DataStoreError('notFound');
    if (data.user_id !== me && data.post.user_id !== me) throw new DataStoreError('notAllowed');
    const removed = await this.client.from('comments').delete().eq('id', commentId);
    if (removed.error) throw failure(removed.error);
  }

  async getInbox(): Promise<InboxItem[]> {
    this.requireUser();
    const [{ data, error }, requests] = await Promise.all([this.client.rpc('my_inbox'), this.listFriendRequests()]);
    if (error) throw failure(error);
    const rows = (data ?? []) as InboxRow[];
    const [avatars, selfies] = await Promise.all([
      this.avatarUrls(rows.map((r) => r.actor_avatar_path)),
      this.signedUrlsFor(
        rows.flatMap((r) => (r.selfie_path ? [r.selfie_path] : [])),
        REACTION_BUCKET,
      ),
    ]);
    const events = rows.flatMap((r): InboxItem[] => {
      if (!INBOX_KINDS.has(r.kind)) return [];
      const emoji = (REACTION_EMOJIS as readonly string[]).includes(r.emoji ?? '') ? (r.emoji as ReactionEmoji) : null;
      const createdAt = new Date(r.created_at).toISOString();
      return [
        {
          id: [r.kind, r.post_id ?? '', r.actor_id, r.emoji ?? '', createdAt].join(':'),
          kind: r.kind as InboxItem['kind'],
          actor: {
            id: r.actor_id,
            username: r.actor_username,
            avatarUrl: r.actor_avatar_path ? (avatars.get(r.actor_avatar_path) ?? null) : null,
          },
          createdAt,
          postId: r.post_id,
          postCreatedAt: r.post_created_at ? new Date(r.post_created_at).toISOString() : null,
          sport: r.sport && (SPORTS as readonly string[]).includes(r.sport) ? r.sport : null,
          emoji,
          text: r.body,
          selfieUrl: r.selfie_path ? (selfies.get(r.selfie_path) ?? null) : null,
        },
      ];
    });
    const asks = requests.map((r) => ({ ...r, createdAt: new Date(r.createdAt).toISOString() }));
    return finishInbox(events, asks, new Date());
  }

  private async requireVisiblePost(postId: string): Promise<{ userId: string }> {
    const { data, error } = await this.client
      .from('posts')
      .select('user_id')
      .eq('id', postId)
      .maybeSingle<{ user_id: string }>();
    if (error) throw failure(error);
    if (!data) throw new DataStoreError('notFound');
    return { userId: data.user_id };
  }

  // --- Activities ------------------------------------------------------

  async submitActivity(input: ActivitySubmission): Promise<Activity> {
    this.requireUser();
    const { data, error } = await this.client.functions.invoke<{ activity: ActivityRow }>('verify-activity', {
      body: input,
    });
    if (error) {
      if (error instanceof FunctionsHttpError) {
        const status = (error.context as Response).status;
        if (status === 401 || status === 403) throw new DataStoreError('notSignedIn');
      }
      throw failure(error);
    }
    if (!data?.activity) throw new Error('Supabase: verify-activity returned no activity');
    return toActivity(data.activity);
  }

  async getActivity(activityId: string): Promise<Activity | null> {
    this.requireUser();
    const { data, error } = await this.client
      .from('activities')
      .select('*')
      .eq('id', activityId)
      .maybeSingle<ActivityRow>();
    if (error) throw failure(error);
    return data ? toActivity(data) : null;
  }

  async getPublicRoute(activityId: string): Promise<LatLng[] | null> {
    this.requireUser();
    const { data, error } = await this.client
      .from('tracks_public')
      .select('polyline')
      .eq('activity_id', activityId)
      .maybeSingle<{ polyline: LatLng[] }>();
    if (error) throw failure(error);
    return data?.polyline ?? null;
  }

  // --- Safety ----------------------------------------------------------

  async report(input: NewReport): Promise<void> {
    const me = this.requireUser();
    if (!(REPORT_REASONS as readonly string[]).includes(input.reason)) throw new DataStoreError('notAllowed');
    const ownerId = await this.reportTargetOwner(input);
    if (ownerId === me) throw new DataStoreError('notAllowed');
    const { error } = await this.client.from('reports').insert({
      reporter_id: me,
      target_type: input.targetType,
      target_id: input.targetId,
      reason: input.reason,
    });
    if (error) throw failure(error);
  }

  /** Posts and comments must be visible; profiles of strangers can be reported (requests). */
  private async reportTargetOwner({ targetType, targetId }: NewReport): Promise<string> {
    if (targetType === 'profile') return targetId;
    const table = targetType === 'post' ? 'posts' : 'comments';
    const { data, error } = await this.client
      .from(table)
      .select('user_id')
      .eq('id', targetId)
      .maybeSingle<{ user_id: string }>();
    if (error) throw failure(error);
    if (!data) throw new DataStoreError('notFound');
    return data.user_id;
  }

  async blockUser(userId: string): Promise<void> {
    const me = this.requireUser();
    if (userId === me) throw new DataStoreError('notAllowed');
    // The trigger blocks_end_friendship removes friendship and open requests.
    const { error } = await this.client.from('blocks').insert({ blocker_id: me, blocked_id: userId });
    if (error) {
      if (error.code === PG.uniqueViolation) return;
      if (error.code === PG.foreignKeyViolation) throw new DataStoreError('notFound');
      throw failure(error);
    }
  }

  async unblockUser(userId: string): Promise<void> {
    const me = this.requireUser();
    const { error } = await this.client.from('blocks').delete().eq('blocker_id', me).eq('blocked_id', userId);
    if (error) throw failure(error);
  }

  async listBlockedUsers(): Promise<PublicProfile[]> {
    const me = this.requireUser();
    const { data, error } = await this.client
      .from('blocks')
      .select(`created_at, profile:profiles!blocks_blocked_id_fkey(${PROFILE_COLUMNS})`)
      .eq('blocker_id', me)
      .order('created_at', { ascending: true })
      .returns<{ created_at: string; profile: ProfileRow | null }[]>();
    if (error) throw failure(error);
    return (data ?? []).flatMap((row) => (row.profile ? [toPublicProfile(row.profile)] : []));
  }

  private async blockedIds(me: string): Promise<Set<string>> {
    const { data, error } = await this.client.from('blocks').select('blocked_id').eq('blocker_id', me);
    if (error) throw failure(error);
    return new Set((data ?? []).map((b: { blocked_id: string }) => b.blocked_id));
  }

  private async profilesById(ids: string[]): Promise<Map<string, PublicProfile>> {
    if (ids.length === 0) return new Map();
    const { data, error } = await this.client
      .from('profiles')
      .select(PROFILE_COLUMNS)
      .in('id', ids)
      .returns<ProfileRow[]>();
    if (error) throw failure(error);
    return new Map((await this.withAvatars(data ?? [])).map((profile) => [profile.id, profile]));
  }

  // --- Moderation ------------------------------------------------------

  async isModerator(): Promise<boolean> {
    this.requireUser();
    const { data, error } = await this.client.rpc('is_moderator');
    if (error) throw failure(error);
    return data === true;
  }

  async getModerationQueue(): Promise<ModerationItem[]> {
    const { items } = await this.invokeModeration<{ items: ModerationItemJson[] }>({ action: 'queue' });
    const projectUrl = this.projectUrl();
    return items.map((item) => toModerationItem(item, projectUrl));
  }

  async moderate(action: ModerationAction): Promise<void> {
    await this.invokeModeration(action);
  }

  private async invokeModeration<T>(body: object): Promise<T> {
    this.requireUser();
    const { data, error } = await this.client.functions.invoke<T>('moderation', { body });
    if (error) {
      if (error instanceof FunctionsHttpError) {
        const status = (error.context as Response).status;
        if (status === 401) throw new DataStoreError('notSignedIn');
        if (status === 403) throw new DataStoreError('notAllowed');
        if (status === 404) throw new DataStoreError('notFound');
      }
      throw failure(error);
    }
    return data as T;
  }

  /** The project URL the client talks to (Storage URLs start with it). */
  private projectUrl(): string {
    const probe = this.client.storage.from('proofs').getPublicUrl('x').data.publicUrl;
    return probe.slice(0, probe.indexOf('/storage/v1/'));
  }

  // --- Account ---------------------------------------------------------

  async deleteAccount(): Promise<void> {
    this.requireUser();
    const { error } = await this.client.functions.invoke('delete-account', { body: {} });
    if (error) throw failure(error);
    // The server session is gone with the user; drop the stored one too.
    await this.client.auth.signOut({ scope: 'local' });
    this.signedUrls.clear();
    this.setUser(null);
  }

  // --- Realtime --------------------------------------------------------

  isOnline(): boolean {
    return this.options.connection?.isOnline() ?? true;
  }

  subscribeToConnection(listener: (online: boolean) => void): () => void {
    return this.options.connection?.subscribe(listener) ?? (() => {});
  }

  subscribeToFeed(onNewPost: () => void): () => void {
    const me = this.userId;
    if (!me) return () => {};
    // Realtime applies the posts select policy: friends' posts and strangers'
    // public ones arrive. Only friends' belong in the feed.
    const channel = this.client
      .channel(`feed:${me}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'posts' }, (payload) => {
        const author = (payload.new as { user_id?: string }).user_id;
        if (!author || author === me) return;
        void this.relationTo(me, author)
          .then((relation) => {
            if (relation === 'friends') onNewPost();
          })
          .catch(() => {});
      })
      .subscribe();
    return () => {
      void this.client.removeChannel(channel);
    };
  }

  // --- Internals -------------------------------------------------------

  private requireUser(): string {
    if (!this.userId) throw new DataStoreError('notSignedIn');
    return this.userId;
  }

  private setUser(userId: string | null): void {
    if (this.userId === userId) return;
    this.userId = userId;
    for (const listener of this.listeners) listener(userId);
  }
}
