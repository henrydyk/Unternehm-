import { normalizeComment } from '@/lib/comment';
import { newId } from '@/lib/id';
import { validateUsername, normalizeUsername } from '@/lib/username';
import { checkBirthdate } from '@/verification/age';
import { challengeValue, rankLeaderboard } from '@/verification/challenge';
import { checkPostAllowed, type PostRefusal } from '@/verification/post';
import { newRecords, personalBests } from '@/verification/records';
import { RULES } from '@/verification/rules';
import { effectiveStreak, streakAfterProof } from '@/verification/streak';
import {
  sponsoredListed,
  sponsoredPhase,
  sponsoredRank,
  sponsoredValue,
  type SponsoredProof,
} from '@/verification/sponsored';
import { evaluateSubmission } from '@/verification/submission';
import { addDays, berlinDate, daysBetween, weekStartOf } from '@/verification/time';

import {
  DataStoreError,
  DISCOVER_LIMIT,
  type ActivitySubmission,
  type DataStore,
  type NewChallengeInput,
  type NewPostInput,
  type NewProfileInput,
  type NewReport,
  type NewVenue,
} from '../DataStore';
import { finishInbox } from '../inbox';
import { isOpenReport, knownReasons, moderationGroups } from '../moderation';
import { isPlaceholderPhoto, type PhotoStore } from '../photos';
import { createSeed, emptyDatabase, SEED_USER_IDS, seedModeration, seedSponsored } from '../seed';
import {
  CHALLENGE_METRICS,
  CHALLENGE_NAME_MAX,
  isPostVisibility,
  REACTION_EMOJIS,
  REPORT_REASONS,
  SPORTS,
  type Activity,
  type Challenge,
  type ChallengeView,
  type Comment,
  type CommentItem,
  type Database,
  type FeedItem,
  type LiveReactionItem,
  type ModerationAction,
  type ModerationItem,
  type Report,
  type ReportResolution,
  type ReportTargetType,
  type FriendRelation,
  type FriendRequest,
  type InboxItem,
  type LatLng,
  type LeaderboardRow,
  type PersonalBestEntry,
  type Post,
  type PostVisibility,
  type Profile,
  type SponsoredView,
  type StoredProfile,
  type StoredSponsoredChallenge,
  type PublicProfile,
  type ReactionCount,
  type ReactionEmoji,
  type UserSearchResult,
} from '../types';
import {
  areFriends,
  canInteractWithPost,
  canSeeActivity,
  canSeeContentOf,
  canSeePost,
  friendIdsOf,
  isBlockedEitherWay,
} from '../visibility';

/** Subset of AsyncStorage, so tests can pass an in-memory map. */
export interface KeyValueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export interface LocalDataStoreOptions {
  clock?: () => Date;
  /** Where post photos are kept (files on the phone). */
  photos?: PhotoStore;
}

const REFUSAL_ERROR: Record<PostRefusal, DataStoreError['code']> = {
  not_verified: 'notVerified',
  post_window_closed: 'postWindowClosed',
  already_posted: 'alreadyPosted',
};

const TEST_USER_IDS: ReadonlySet<string> = new Set(Object.values(SEED_USER_IDS));
const isTestUser = (userId: string) => TEST_USER_IDS.has(userId);

const DB_KEY = 'proof:db:v1';
const SESSION_KEY = 'proof:session:v1';

const SEED_IDS = new Set<string>(Object.values(SEED_USER_IDS));
const DAY_MS = 86_400_000;

function toPublic(profile: Profile): PublicProfile {
  const { birthdate: _birthdate, defaultPostVisibility: _visibility, ...rest } = profile;
  return rest;
}

/**
 * Prototype backend: everything lives in AsyncStorage on the phone.
 * Reads apply the same friend/block rules as the Supabase RLS policies.
 */
export class LocalDataStore implements DataStore {
  readonly backend = 'local' as const;

  private db: Database = emptyDatabase();
  private sessionUserId: string | null = null;
  private readonly listeners = new Set<(userId: string | null) => void>();
  private initPromise: Promise<void> | null = null;
  private readonly clock: () => Date;

  constructor(
    private readonly storage: KeyValueStorage,
    private readonly options: LocalDataStoreOptions = {},
  ) {
    this.clock = options.clock ?? (() => new Date());
  }

  // --- Session ---------------------------------------------------------

  init(): Promise<void> {
    this.initPromise ??= this.load();
    return this.initPromise;
  }

  private async load(): Promise<void> {
    const raw = await this.storage.getItem(DB_KEY);
    let loaded: Database | null = null;
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as Partial<Database>;
        loaded = { ...emptyDatabase(), ...parsed };
        // Data from before sponsored challenges: they come from Proof, not from users.
        if (!parsed.sponsoredChallenges) Object.assign(loaded, seedSponsored(this.clock()));
        // Data from before moderation: Lena moderates, a few reports wait.
        if (!parsed.moderators) Object.assign(loaded, seedModeration(loaded, this.clock()));
      } catch {
        loaded = null;
      }
    }
    if (loaded) {
      this.db = loaded;
      // Data from before post visibility existed: everything was for friends.
      for (const post of this.db.posts) post.visibility ??= 'friends';
      // Data from before personal bests: no badges afterwards.
      for (const post of this.db.posts) post.records ??= [];
      for (const profile of this.db.profiles) profile.defaultPostVisibility ??= 'friends';
      // Data from before invitations existed: everybody counted as joined.
      for (const m of this.db.challengeMembers) {
        if (m.joinedAt === undefined) {
          m.joinedAt = this.db.challenges.find((c) => c.id === m.challengeId)?.createdAt ?? null;
        }
      }
      // Same jobs as pg_cron on the server: raw fixes live 7 days, broken streaks drop to 0.
      const purged = this.purgeExpiredTracks();
      const reset = this.resetBrokenStreaks();
      if (purged || reset) await this.persist();
    } else {
      this.db = createSeed(this.clock());
      this.resetBrokenStreaks();
      await this.persist();
    }
    const session = await this.storage.getItem(SESSION_KEY);
    this.sessionUserId = session && this.findProfile(session) ? session : null;
  }

  getSessionUserId(): string | null {
    return this.sessionUserId;
  }

  onSessionChange(listener: (userId: string | null) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  async signOut(): Promise<void> {
    await this.setSession(null);
  }

  // --- Prototype -------------------------------------------------------

  async listTestUsers(): Promise<PublicProfile[]> {
    return this.db.profiles.filter((p) => SEED_IDS.has(p.id)).map((p) => this.publicOf(p));
  }

  async signInAsTestUser(userId: string): Promise<void> {
    if (!SEED_IDS.has(userId) || !this.findProfile(userId)) {
      throw new DataStoreError('notFound');
    }
    await this.setSession(userId);
  }

  async resetPrototypeData(): Promise<void> {
    await this.deletePhotos(this.db.posts);
    await this.deleteFiles(this.db.liveReactions.map((r) => r.photoPath));
    await this.options.photos?.remove(this.db.profiles.flatMap((p) => (p.avatarPath ? [p.avatarPath] : [])));
    this.db = createSeed(this.clock());
    this.resetBrokenStreaks();
    await this.persist();
    await this.setSession(null);
  }

  // --- Profiles --------------------------------------------------------

  async isUsernameAvailable(username: string): Promise<boolean> {
    const name = normalizeUsername(username);
    if (validateUsername(name)) return false;
    return !this.db.profiles.some((p) => p.username === name);
  }

  async createProfile(input: NewProfileInput): Promise<Profile> {
    const username = normalizeUsername(input.username);
    if (validateUsername(username)) throw new DataStoreError('usernameInvalid');
    if (!(await this.isUsernameAvailable(username))) throw new DataStoreError('usernameTaken');

    const now = this.clock();
    const age = checkBirthdate(input.birthdate, berlinDate(now));
    if (!age.ok) {
      throw new DataStoreError(age.reason === 'tooYoung' ? 'tooYoung' : 'birthdateInvalid');
    }

    const favoriteSports = SPORTS.filter((s) => input.favoriteSports.includes(s));
    const profile: StoredProfile = {
      id: newId(),
      username,
      birthdate: input.birthdate,
      defaultPostVisibility: 'friends',
      favoriteSports,
      streakCurrent: 0,
      streakBest: 0,
      lastProofDate: null,
      avatarPath: null,
      createdAt: now.toISOString(),
    };
    this.db.profiles.push(profile);
    await this.persist();
    await this.setSession(profile.id);
    return this.present(profile);
  }

  async getMyProfile(): Promise<Profile | null> {
    const profile = this.sessionUserId ? this.findProfile(this.sessionUserId) : undefined;
    return profile ? this.present(profile) : null;
  }

  async getProfile(userId: string): Promise<PublicProfile | null> {
    const viewer = this.requireUser();
    const profile = this.findProfile(userId);
    if (!profile || !canSeeContentOf(this.db, viewer, userId)) return null;
    return this.publicOf(profile);
  }

  async getUser(userId: string): Promise<UserSearchResult | null> {
    const me = this.requireUser();
    const profile = this.findProfile(userId);
    if (!profile || profile.id === me || isBlockedEitherWay(this.db, me, profile.id)) return null;
    return { id: profile.id, username: profile.username, relation: this.relationTo(me, profile.id) };
  }

  async setDefaultPostVisibility(visibility: PostVisibility): Promise<void> {
    const me = this.requireUser();
    if (!isPostVisibility(visibility)) throw new DataStoreError('notAllowed');
    const profile = this.findProfile(me);
    if (!profile) throw new DataStoreError('notSignedIn');
    profile.defaultPostVisibility = visibility;
    await this.persist();
  }

  async setAvatar(imageUri: string): Promise<Profile> {
    const me = this.requireUser();
    const profile = this.findProfile(me);
    if (!profile) throw new DataStoreError('notSignedIn');
    if (!this.options.photos) throw new Error('LocalDataStore: no photo store configured');
    // A new file per change, like the bucket "avatars" (<user>/<uuid>.jpg).
    const path = `avatars/${me}/${newId()}.jpg`;
    await this.options.photos.save(path, imageUri);
    const old = profile.avatarPath;
    profile.avatarPath = path;
    await this.persist();
    if (old) await this.options.photos.remove([old]);
    return this.present(profile);
  }

  async removeAvatar(): Promise<Profile> {
    const me = this.requireUser();
    const profile = this.findProfile(me);
    if (!profile) throw new DataStoreError('notSignedIn');
    const old = profile.avatarPath;
    profile.avatarPath = null;
    await this.persist();
    if (old) await this.options.photos?.remove([old]);
    return this.present(profile);
  }

  // --- Friends -----------------------------------------------------------

  async findUserByUsername(username: string): Promise<UserSearchResult | null> {
    const me = this.requireUser();
    const name = normalizeUsername(username);
    if (validateUsername(name)) return null;
    const profile = this.db.profiles.find((p) => p.username === name);
    if (!profile || profile.id === me || isBlockedEitherWay(this.db, me, profile.id)) return null;
    return { id: profile.id, username: profile.username, relation: this.relationTo(me, profile.id) };
  }

  async listFriends(): Promise<PublicProfile[]> {
    const me = this.requireUser();
    return friendIdsOf(this.db, me)
      .filter((id) => canSeeContentOf(this.db, me, id))
      .map((id) => this.findProfile(id))
      .filter((p): p is StoredProfile => p !== undefined)
      .map((p) => this.publicOf(p))
      .sort((a, b) => a.username.localeCompare(b.username));
  }

  async listFriendRequests(): Promise<FriendRequest[]> {
    const me = this.requireUser();
    const requests: FriendRequest[] = [];
    for (const f of this.db.friendships) {
      if (f.status !== 'pending' || (f.requesterId !== me && f.addresseeId !== me)) continue;
      const otherId = f.requesterId === me ? f.addresseeId : f.requesterId;
      const other = this.findProfile(otherId);
      if (!other) continue;
      requests.push({
        userId: other.id,
        username: other.username,
        direction: f.requesterId === me ? 'outgoing' : 'incoming',
        createdAt: f.createdAt,
      });
    }
    return requests.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async sendFriendRequest(userId: string): Promise<FriendRelation> {
    const me = this.requireUser();
    if (userId === me) throw new DataStoreError('notAllowed');
    // A block looks like "nobody there", just like the server's search does.
    if (!this.findProfile(userId) || isBlockedEitherWay(this.db, me, userId)) throw new DataStoreError('notFound');

    const relation = this.relationTo(me, userId);
    if (relation === 'incoming') {
      await this.acceptFriendRequest(userId);
      return 'friends';
    }
    if (relation === 'none') {
      // Nobody else is on this phone to answer: test users say yes right away
      // to a profile of my own (not to each other, the seed keeps its requests).
      const instant = isTestUser(userId) && !isTestUser(me);
      const now = this.clock().toISOString();
      this.db.friendships.push({
        requesterId: me,
        addresseeId: userId,
        status: instant ? 'accepted' : 'pending',
        createdAt: now,
        ...(instant ? { acceptedAt: now } : {}),
      });
      await this.persist();
      return instant ? 'friends' : 'outgoing';
    }
    return relation;
  }

  async getInstantFriends(): Promise<string[]> {
    const me = this.requireUser();
    if (isTestUser(me)) return [];
    return Object.values(SEED_USER_IDS)
      .filter((id) => this.relationTo(me, id) === 'none' && !isBlockedEitherWay(this.db, me, id))
      .map((id) => this.findProfile(id)?.username)
      .filter((name): name is string => !!name);
  }

  async acceptFriendRequest(userId: string): Promise<void> {
    const me = this.requireUser();
    const request = this.db.friendships.find(
      (f) => f.status === 'pending' && f.requesterId === userId && f.addresseeId === me,
    );
    if (!request || isBlockedEitherWay(this.db, me, userId)) throw new DataStoreError('notFound');
    request.status = 'accepted';
    request.acceptedAt = this.clock().toISOString();
    await this.persist();
  }

  async removeFriendship(userId: string): Promise<void> {
    const me = this.requireUser();
    this.db.friendships = this.db.friendships.filter((f) => !this.isPair(f, me, userId));
    await this.persist();
  }

  private relationTo(me: string, other: string): FriendRelation {
    const f = this.db.friendships.find((x) => this.isPair(x, me, other));
    if (!f) return 'none';
    if (f.status === 'accepted') return 'friends';
    return f.requesterId === me ? 'outgoing' : 'incoming';
  }

  private isPair(f: { requesterId: string; addresseeId: string }, a: string, b: string): boolean {
    return (f.requesterId === a && f.addresseeId === b) || (f.requesterId === b && f.addresseeId === a);
  }

  // --- Challenges --------------------------------------------------------

  async listChallenges(): Promise<ChallengeView[]> {
    const me = this.requireUser();
    return this.db.challenges
      .filter((c) => this.membershipOf(me, c.id))
      .sort((a, b) => b.weekStart.localeCompare(a.weekStart) || a.name.localeCompare(b.name))
      .map((c) => this.toChallengeView(me, c))
      .filter((v): v is ChallengeView => v !== null);
  }

  async getChallenge(challengeId: string): Promise<ChallengeView | null> {
    const me = this.requireUser();
    const challenge = this.db.challenges.find((c) => c.id === challengeId);
    return challenge ? this.toChallengeView(me, challenge) : null;
  }

  async createChallenge(input: NewChallengeInput): Promise<ChallengeView> {
    const me = this.requireUser();
    const name = input.name.trim();
    const length = [...name].length; // like char_length() in Postgres
    const thisWeek = weekStartOf(berlinDate(this.clock()));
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
    // Only friends can be invited (same as the RLS policy).
    if (invites.some((id) => id === me || !areFriends(this.db, me, id) || isBlockedEitherWay(this.db, me, id))) {
      throw new DataStoreError('notAllowed');
    }

    const now = this.clock().toISOString();
    const challenge: Challenge = {
      id: newId(),
      name,
      metric: input.metric,
      weekStart: input.weekStart,
      weekEnd: addDays(input.weekStart, 6),
      createdBy: me,
      createdAt: now,
    };
    this.db.challenges.push(challenge);
    this.db.challengeMembers.push({ challengeId: challenge.id, userId: me, joinedAt: now });
    for (const id of invites) this.db.challengeMembers.push({ challengeId: challenge.id, userId: id, joinedAt: null });
    await this.persist();
    const view = this.toChallengeView(me, challenge);
    if (!view) throw new DataStoreError('notFound');
    return view;
  }

  async joinChallenge(challengeId: string): Promise<void> {
    const me = this.requireUser();
    const member = this.db.challengeMembers.find((m) => m.challengeId === challengeId && m.userId === me);
    if (!member) throw new DataStoreError('notFound');
    member.joinedAt ??= this.clock().toISOString();
    await this.persist();
  }

  async leaveChallenge(challengeId: string): Promise<void> {
    const me = this.requireUser();
    const challenge = this.db.challenges.find((c) => c.id === challengeId);
    if (!challenge || !this.membershipOf(me, challengeId)) throw new DataStoreError('notFound');
    if (challenge.createdBy === me) throw new DataStoreError('notAllowed');
    this.db.challengeMembers = this.db.challengeMembers.filter(
      (m) => !(m.challengeId === challengeId && m.userId === me),
    );
    await this.persist();
  }

  async deleteChallenge(challengeId: string): Promise<void> {
    const me = this.requireUser();
    const challenge = this.db.challenges.find((c) => c.id === challengeId);
    if (!challenge || !this.membershipOf(me, challengeId)) throw new DataStoreError('notFound');
    if (challenge.createdBy !== me) throw new DataStoreError('notAllowed');
    this.db.challenges = this.db.challenges.filter((c) => c.id !== challengeId);
    this.db.challengeMembers = this.db.challengeMembers.filter((m) => m.challengeId !== challengeId);
    await this.persist();
  }

  private membershipOf(userId: string, challengeId: string): 'joined' | 'invited' | null {
    const m = this.db.challengeMembers.find((x) => x.challengeId === challengeId && x.userId === userId);
    if (!m) return null;
    return m.joinedAt ? 'joined' : 'invited';
  }

  private toChallengeView(viewer: string, challenge: Challenge): ChallengeView | null {
    const membership = this.membershipOf(viewer, challenge.id);
    if (!membership) return null;
    const leaderboard = membership === 'joined' ? this.leaderboardOf(viewer, challenge) : [];
    const creator = challenge.createdBy ? this.findProfile(challenge.createdBy) : undefined;
    const creatorVisible =
      creator && (leaderboard.some((r) => r.userId === creator.id) || canSeeContentOf(this.db, viewer, creator.id));
    return {
      challenge,
      creatorUsername: creatorVisible ? creator.username : null,
      isCreator: challenge.createdBy === viewer,
      membership,
      leaderboard,
      invitedCount: this.db.challengeMembers.filter((m) => m.challengeId === challenge.id && m.joinedAt === null)
        .length,
    };
  }

  /** Like public.challenge_leaderboard(): joined members, no blocks, proofs dated by Berlin day. */
  private leaderboardOf(viewer: string, challenge: Challenge): LeaderboardRow[] {
    const rows = this.db.challengeMembers
      .filter((m) => m.challengeId === challenge.id && m.joinedAt !== null)
      .filter((m) => m.userId === viewer || !isBlockedEitherWay(this.db, viewer, m.userId))
      .map((m) => {
        const profile = this.findProfile(m.userId);
        if (!profile) return null;
        const proofs = this.db.posts
          .filter((post) => post.userId === m.userId)
          .flatMap((post) => {
            const day = berlinDate(new Date(post.createdAt));
            if (day < challenge.weekStart || day > challenge.weekEnd) return [];
            const a = this.db.activities.find((x) => x.id === post.activityId);
            return a && a.status === 'verified' ? [{ distanceM: a.distanceM, durationS: a.durationS, day }] : [];
          });
        return { userId: m.userId, username: profile.username, value: challengeValue(challenge.metric, proofs) };
      })
      .filter((r): r is { userId: string; username: string; value: number } => r !== null);
    return rankLeaderboard(rows).map((r) => ({ ...r, isMe: r.userId === viewer }));
  }

  // --- Sponsored challenges --------------------------------------------

  async listSponsoredChallenges(): Promise<SponsoredView[]> {
    const me = this.requireUser();
    const today = berlinDate(this.clock());
    const order = { running: 0, upcoming: 1, ended: 2 } as const;
    return this.db.sponsoredChallenges
      .filter((c) => sponsoredListed(c, today))
      .sort(
        (a, b) =>
          order[sponsoredPhase(a, today)] - order[sponsoredPhase(b, today)] ||
          a.endsOn.localeCompare(b.endsOn) ||
          a.name.localeCompare(b.name),
      )
      .map((c) => this.toSponsoredView(me, c, false));
  }

  async getSponsoredChallenge(challengeId: string): Promise<SponsoredView | null> {
    const me = this.requireUser();
    const challenge = this.listedSponsored(challengeId);
    return challenge ? this.toSponsoredView(me, challenge, true) : null;
  }

  async joinSponsoredChallenge(challengeId: string): Promise<void> {
    const me = this.requireUser();
    const challenge = this.listedSponsored(challengeId);
    if (!challenge) throw new DataStoreError('notFound');
    if (sponsoredPhase(challenge, berlinDate(this.clock())) === 'ended') throw new DataStoreError('notAllowed');
    if (this.sponsoredMember(me, challengeId)) return;
    this.db.sponsoredMembers.push({ challengeId, userId: me, joinedAt: this.clock().toISOString(), claimedAt: null });
    await this.persist();
  }

  async leaveSponsoredChallenge(challengeId: string): Promise<void> {
    const me = this.requireUser();
    this.db.sponsoredMembers = this.db.sponsoredMembers.filter(
      (m) => !(m.challengeId === challengeId && m.userId === me),
    );
    await this.persist();
  }

  async claimSponsoredReward(challengeId: string): Promise<string> {
    const me = this.requireUser();
    const challenge = this.db.sponsoredChallenges.find((c) => c.id === challengeId);
    const member = this.sponsoredMember(me, challengeId);
    if (!challenge || !member) throw new DataStoreError('notAllowed');
    if (this.sponsoredValueOf(me, challenge) < challenge.goal) throw new DataStoreError('goalNotReached');
    member.claimedAt ??= this.clock().toISOString();
    await this.persist();
    return challenge.rewardCode;
  }

  private listedSponsored(challengeId: string): StoredSponsoredChallenge | undefined {
    const today = berlinDate(this.clock());
    return this.db.sponsoredChallenges.find((c) => c.id === challengeId && sponsoredListed(c, today));
  }

  private sponsoredMember(userId: string, challengeId: string) {
    return this.db.sponsoredMembers.find((m) => m.challengeId === challengeId && m.userId === userId);
  }

  /** Like private.sponsored_value(): my proofs in the period, any visibility. */
  private sponsoredValueOf(userId: string, challenge: StoredSponsoredChallenge): number {
    const proofs: SponsoredProof[] = this.db.posts
      .filter((post) => post.userId === userId)
      .flatMap((post) => {
        const a = this.db.activities.find((x) => x.id === post.activityId);
        if (!a || a.status !== 'verified') return [];
        return [{ sport: a.sport, day: berlinDate(new Date(post.createdAt)), distanceM: a.distanceM, durationS: a.durationS }];
      });
    return sponsoredValue(challenge, proofs);
  }

  /** Like sponsored_overview() and sponsored_friends(): strangers stay a count. */
  private toSponsoredView(viewer: string, stored: StoredSponsoredChallenge, withFriends: boolean): SponsoredView {
    const { rewardCode: _code, ...challenge } = stored;
    const members = this.db.sponsoredMembers.filter((m) => m.challengeId === stored.id);
    const values = members.map((m) => ({ userId: m.userId, value: this.sponsoredValueOf(m.userId, stored) }));
    const mine = members.find((m) => m.userId === viewer);
    const myValue = mine ? (values.find((v) => v.userId === viewer)?.value ?? 0) : null;
    const friends: LeaderboardRow[] =
      withFriends && mine
        ? rankLeaderboard(
            values
              .filter((v) => v.userId === viewer || canSeeContentOf(this.db, viewer, v.userId))
              .map((v) => ({ ...v, username: this.findProfile(v.userId)?.username ?? '' }))
              .filter((v) => v.username !== ''),
          ).map((r) => ({ ...r, isMe: r.userId === viewer }))
        : [];
    return {
      challenge,
      participants: members.length,
      joined: mine !== undefined,
      myValue,
      myRank:
        myValue === null
          ? null
          : sponsoredRank(
              myValue,
              values.map((v) => v.value),
            ),
      claimed: Boolean(mine?.claimedAt),
      friends,
    };
  }

  // --- Feed ------------------------------------------------------------

  async getFeed(): Promise<FeedItem[]> {
    const viewer = this.requireUser();
    // Only me and friends: strangers' public posts are not part of the feed.
    return this.db.posts
      .filter((post) => canSeeContentOf(this.db, viewer, post.userId) && canSeePost(this.db, viewer, post))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((post) => this.toFeedItem(viewer, post))
      .filter((item): item is FeedItem => item !== null);
  }

  async getDiscover(): Promise<FeedItem[]> {
    const viewer = this.requireUser();
    return this.db.posts
      .filter((post) => post.visibility === 'public' && post.userId !== viewer && canSeePost(this.db, viewer, post))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, DISCOVER_LIMIT)
      .map((post) => this.toFeedItem(viewer, post))
      .filter((item): item is FeedItem => item !== null);
  }

  async getPostsOfUser(userId: string): Promise<FeedItem[]> {
    const viewer = this.requireUser();
    return this.db.posts
      .filter((post) => post.userId === userId && canSeePost(this.db, viewer, post))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((post) => this.toFeedItem(viewer, post))
      .filter((item): item is FeedItem => item !== null);
  }

  async createPost(input: NewPostInput): Promise<FeedItem> {
    const me = this.requireUser();
    const activity = this.db.activities.find((a) => a.id === input.activityId);
    if (!activity || !canSeeContentOf(this.db, me, activity.userId)) throw new DataStoreError('notFound');
    if (activity.userId !== me) throw new DataStoreError('notAllowed');
    if (!isPostVisibility(input.visibility)) throw new DataStoreError('notAllowed');
    this.assertMayPost(activity);

    const postId = newId();
    const saved: string[] = [];
    let post: Post;
    try {
      const photoBackPath = await this.storePhoto(me, postId, 'back', input.photoBackUri, saved);
      const photoFrontPath = await this.storePhoto(me, postId, 'front', input.photoFrontUri, saved);
      // Checked again: a second tap may have posted while the photos were copied.
      this.assertMayPost(activity);
      post = {
        id: postId,
        activityId: activity.id,
        userId: me,
        photoBackPath,
        photoFrontPath,
        visibility: input.visibility,
        // Like the trigger on posts: against all my earlier proofs, private ones too.
        records: newRecords(this.proofActivitiesOf(me), activity),
        createdAt: this.clock().toISOString(),
      };
    } catch (error) {
      await this.options.photos?.remove(saved);
      throw error;
    }

    this.db.posts.push(post);
    const profile = this.findProfile(me);
    if (profile) Object.assign(profile, streakAfterProof(profile, berlinDate(new Date(post.createdAt))));
    await this.persist();
    const item = this.toFeedItem(me, post);
    if (!item) throw new DataStoreError('notFound');
    return item;
  }

  async getPersonalBests(userId: string): Promise<PersonalBestEntry[]> {
    const viewer = this.requireUser();
    const proofs = this.db.posts
      .filter((post) => post.userId === userId && canSeePost(this.db, viewer, post))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .flatMap((post) => {
        const activity = this.db.activities.find((a) => a.id === post.activityId);
        return activity && activity.status === 'verified' ? [{ post, activity }] : [];
      });
    return personalBests(proofs, (p) => p.activity).map((best) => ({
      kind: best.kind,
      value: best.value,
      postId: best.item.post.id,
      createdAt: best.item.post.createdAt,
    }));
  }

  async getProofDays(userId: string, from: string): Promise<string[]> {
    const viewer = this.requireUser();
    if (!canSeeContentOf(this.db, viewer, userId)) return [];
    const days = new Set(
      this.db.posts
        .filter((post) => post.userId === userId)
        .map((post) => berlinDate(new Date(post.createdAt)))
        .filter((day) => daysBetween(from, day) >= 0),
    );
    return [...days].sort();
  }

  /** Verified activities of all of a user's posts, whatever their visibility. */
  private proofActivitiesOf(userId: string): Activity[] {
    return this.db.posts
      .filter((post) => post.userId === userId)
      .map((post) => this.db.activities.find((a) => a.id === post.activityId))
      .filter((a): a is Activity => a !== undefined && a.status === 'verified');
  }

  async setPostVisibility(postId: string, visibility: PostVisibility): Promise<void> {
    const me = this.requireUser();
    const post = this.visiblePost(me, postId);
    if (!post) throw new DataStoreError('notFound');
    if (post.userId !== me || !isPostVisibility(visibility)) throw new DataStoreError('notAllowed');
    post.visibility = visibility;
    await this.persist();
  }

  async getPostOfActivity(activityId: string): Promise<FeedItem | null> {
    const viewer = this.requireUser();
    const post = this.db.posts.find((p) => p.activityId === activityId);
    if (!post || !canSeePost(this.db, viewer, post)) return null;
    return this.toFeedItem(viewer, post);
  }

  private assertMayPost(activity: Activity): void {
    const posted = this.db.posts.some((p) => p.activityId === activity.id);
    const refusal = checkPostAllowed(activity, posted, this.clock().getTime());
    if (refusal) throw new DataStoreError(REFUSAL_ERROR[refusal]);
  }

  /** Copies a captured photo into the photo store; returns the stored path. */
  private async storePhoto(
    userId: string,
    postId: string,
    side: 'back' | 'front',
    sourceUri: string,
    saved: string[],
  ): Promise<string> {
    // Dev "test photos" in the prototype are placeholders, not files.
    if (isPlaceholderPhoto(sourceUri)) return sourceUri;
    if (!this.options.photos) throw new Error('LocalDataStore: no photo store configured');
    const path = `${userId}/${postId}/${side}.jpg`;
    await this.options.photos.save(path, sourceUri);
    saved.push(path);
    return path;
  }

  private photoUri(path: string): string {
    if (isPlaceholderPhoto(path)) return path;
    return this.options.photos?.uri(path) ?? '';
  }

  private toFeedItem(viewer: string, post: Post): FeedItem | null {
    const author = this.findProfile(post.userId);
    const activity = this.db.activities.find((a) => a.id === post.activityId);
    if (!author || !activity) return null;
    const track = this.db.tracksPublic.find((tp) => tp.activityId === activity.id);

    return {
      post,
      photos: { back: this.photoUri(post.photoBackPath), front: this.photoUri(post.photoFrontPath) },
      author: {
        id: author.id,
        username: author.username,
        // Strangers see a public post's author by name only (private profiles).
        avatarUrl: canSeeContentOf(this.db, viewer, author.id) ? this.present(author).avatarUrl : null,
      },
      activity,
      route: track?.polyline ?? null,
      reactions: this.reactionsOf(viewer, post.id),
      liveReactions: this.liveReactionsOf(viewer, post),
      commentCount: this.visibleComments(viewer, post.id).length,
      canInteract: canInteractWithPost(this.db, viewer, post),
    };
  }

  /** Only this phone writes here, so no friend's post can arrive from elsewhere. */
  subscribeToFeed(): () => void {
    return () => {};
  }

  /** Everything is on this phone. */
  isOnline(): boolean {
    return true;
  }

  subscribeToConnection(): () => void {
    return () => {};
  }

  // --- Reactions and comments --------------------------------------------

  async getPost(postId: string): Promise<FeedItem | null> {
    const viewer = this.requireUser();
    const post = this.visiblePost(viewer, postId);
    return post ? this.toFeedItem(viewer, post) : null;
  }

  async toggleReaction(postId: string, emoji: ReactionEmoji): Promise<ReactionCount[]> {
    const me = this.requireUser();
    if (!(REACTION_EMOJIS as readonly string[]).includes(emoji)) throw new DataStoreError('notAllowed');
    const post = this.visiblePost(me, postId);
    if (!post) throw new DataStoreError('notFound');
    if (!canInteractWithPost(this.db, me, post)) throw new DataStoreError('notAllowed');

    const index = this.db.reactions.findIndex((r) => r.postId === postId && r.userId === me && r.emoji === emoji);
    if (index >= 0) this.db.reactions.splice(index, 1);
    else this.db.reactions.push({ postId, userId: me, emoji, createdAt: this.clock().toISOString() });
    await this.persist();
    return this.reactionsOf(me, postId);
  }

  async setLiveReaction(postId: string, photoUri: string): Promise<LiveReactionItem[]> {
    const me = this.requireUser();
    const post = this.visiblePost(me, postId);
    if (!post) throw new DataStoreError('notFound');
    if (!canInteractWithPost(this.db, me, post)) throw new DataStoreError('notAllowed');
    let path = photoUri; // dev "test photos" are placeholders, not files
    if (!isPlaceholderPhoto(photoUri)) {
      if (!this.options.photos) throw new Error('LocalDataStore: no photo store configured');
      // A new file per retake, like the bucket "reactions" (<user>/<post>/<uuid>.jpg).
      path = `reactions/${me}/${postId}/${newId()}.jpg`;
      await this.options.photos.save(path, photoUri);
    }
    const old = this.db.liveReactions.filter((r) => r.postId === postId && r.userId === me);
    this.db.liveReactions = this.db.liveReactions.filter((r) => !(r.postId === postId && r.userId === me));
    this.db.liveReactions.push({ postId, userId: me, photoPath: path, createdAt: this.clock().toISOString() });
    await this.persist();
    await this.deleteFiles(old.map((r) => r.photoPath));
    return this.liveReactionsOf(me, post);
  }

  async removeLiveReaction(postId: string, userId: string): Promise<LiveReactionItem[]> {
    const me = this.requireUser();
    const post = this.visiblePost(me, postId);
    if (!post) throw new DataStoreError('notFound');
    // Like comments: the author, or the owner of the post.
    if (userId !== me && post.userId !== me) throw new DataStoreError('notAllowed');
    const removed = this.db.liveReactions.filter((r) => r.postId === postId && r.userId === userId);
    if (removed.length > 0) {
      this.db.liveReactions = this.db.liveReactions.filter((r) => !(r.postId === postId && r.userId === userId));
      await this.persist();
      await this.deleteFiles(removed.map((r) => r.photoPath));
    }
    return this.liveReactionsOf(me, post);
  }

  async getComments(postId: string): Promise<CommentItem[]> {
    const viewer = this.requireUser();
    const post = this.visiblePost(viewer, postId);
    if (!post) throw new DataStoreError('notFound');
    return this.visibleComments(viewer, postId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map((comment) => this.toCommentItem(viewer, post, comment))
      .filter((item): item is CommentItem => item !== null);
  }

  async addComment(postId: string, text: string): Promise<CommentItem> {
    const me = this.requireUser();
    const post = this.visiblePost(me, postId);
    if (!post) throw new DataStoreError('notFound');
    if (!canInteractWithPost(this.db, me, post)) throw new DataStoreError('notAllowed');
    const normalized = normalizeComment(text);
    if (normalized === null) throw new DataStoreError('commentInvalid');

    const comment: Comment = {
      id: newId(),
      postId,
      userId: me,
      text: normalized,
      createdAt: this.clock().toISOString(),
    };
    this.db.comments.push(comment);
    await this.persist();
    const item = this.toCommentItem(me, post, comment);
    if (!item) throw new DataStoreError('notFound');
    return item;
  }

  async deleteComment(commentId: string): Promise<void> {
    const me = this.requireUser();
    const comment = this.db.comments.find((c) => c.id === commentId);
    const post = comment ? this.visiblePost(me, comment.postId) : undefined;
    if (!comment || !post || !canSeeContentOf(this.db, me, comment.userId)) throw new DataStoreError('notFound');
    if (comment.userId !== me && post.userId !== me) throw new DataStoreError('notAllowed');
    this.db.comments = this.db.comments.filter((c) => c.id !== commentId);
    await this.persist();
  }

  async getInbox(): Promise<InboxItem[]> {
    const me = this.requireUser();
    const mine = new Map(this.db.posts.filter((p) => p.userId === me).map((p) => [p.id, p] as const));
    const about = (postId: string) => {
      const post = mine.get(postId);
      return post
        ? {
            postId,
            postCreatedAt: post.createdAt,
            sport: this.db.activities.find((a) => a.id === post.activityId)?.sport ?? null,
          }
        : null;
    };
    // Like the policies: only people I may see (friends, no blocks), never me.
    const actor = (userId: string) => {
      const profile = userId !== me && canSeeContentOf(this.db, me, userId) ? this.findProfile(userId) : undefined;
      return profile
        ? { id: profile.id, username: profile.username, avatarUrl: this.present(profile).avatarUrl }
        : null;
    };
    const base = { emoji: null, text: null, selfieUrl: null };
    const events: InboxItem[] = [];
    for (const r of this.db.reactions) {
      const post = about(r.postId);
      const who = post ? actor(r.userId) : null;
      if (!post || !who || !(REACTION_EMOJIS as readonly string[]).includes(r.emoji)) continue;
      events.push({
        ...base,
        ...post,
        id: `reaction:${r.postId}:${r.userId}:${r.emoji}`,
        kind: 'reaction',
        actor: who,
        createdAt: r.createdAt,
        emoji: r.emoji as ReactionEmoji,
      });
    }
    for (const c of this.db.comments) {
      const post = about(c.postId);
      const who = post ? actor(c.userId) : null;
      if (!post || !who) continue;
      events.push({
        ...base,
        ...post,
        id: `comment:${c.id}`,
        kind: 'comment',
        actor: who,
        createdAt: c.createdAt,
        text: c.text,
      });
    }
    for (const l of this.db.liveReactions) {
      const post = about(l.postId);
      const who = post ? actor(l.userId) : null;
      if (!post || !who) continue;
      events.push({
        ...base,
        ...post,
        id: `liveReaction:${l.postId}:${l.userId}`,
        kind: 'liveReaction',
        actor: who,
        createdAt: l.createdAt,
        selfieUrl: this.photoUri(l.photoPath),
      });
    }
    for (const f of this.db.friendships) {
      const who = f.requesterId === me && f.status === 'accepted' && f.acceptedAt ? actor(f.addresseeId) : null;
      if (!who || !f.acceptedAt) continue;
      events.push({
        ...base,
        id: `friendAccepted:${f.addresseeId}`,
        kind: 'friendAccepted',
        actor: who,
        createdAt: f.acceptedAt,
        postId: null,
        postCreatedAt: null,
        sport: null,
      });
    }
    return finishInbox(events, await this.listFriendRequests(), this.clock());
  }

  /** A post the viewer may see (see canSeePost). */
  private visiblePost(viewer: string, postId: string): Post | undefined {
    const post = this.db.posts.find((p) => p.id === postId);
    return post && canSeePost(this.db, viewer, post) ? post : undefined;
  }

  /** Like the RLS policy: reactions only of people the viewer may see. */
  /** Like emojis: only by people I may see (me and friends, no blocks). Newest first. */
  private liveReactionsOf(viewer: string, post: Post): LiveReactionItem[] {
    return this.db.liveReactions
      .filter((r) => r.postId === post.id && canSeeContentOf(this.db, viewer, r.userId))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .flatMap((r) => {
        const profile = this.findProfile(r.userId);
        if (!profile) return [];
        return [
          {
            user: { id: profile.id, username: profile.username, avatarUrl: this.present(profile).avatarUrl },
            photoUrl: this.photoUri(r.photoPath),
            createdAt: r.createdAt,
            canDelete: r.userId === viewer || post.userId === viewer,
          },
        ];
      });
  }

  private reactionsOf(viewer: string, postId: string): ReactionCount[] {
    const counts = new Map<string, { count: number; mine: boolean }>();
    for (const r of this.db.reactions) {
      if (r.postId !== postId || !canSeeContentOf(this.db, viewer, r.userId)) continue;
      const entry = counts.get(r.emoji) ?? { count: 0, mine: false };
      entry.count += 1;
      entry.mine ||= r.userId === viewer;
      counts.set(r.emoji, entry);
    }
    return [...counts.entries()].map(([emoji, v]) => ({ emoji, ...v })).sort((a, b) => b.count - a.count);
  }

  /** Like the RLS policy: comments only of people the viewer may see. */
  private visibleComments(viewer: string, postId: string): Comment[] {
    return this.db.comments.filter((c) => c.postId === postId && canSeeContentOf(this.db, viewer, c.userId));
  }

  private toCommentItem(viewer: string, post: Post, comment: Comment): CommentItem | null {
    const author = this.findProfile(comment.userId);
    if (!author) return null;
    return { comment, author: this.publicOf(author), canDelete: comment.userId === viewer || post.userId === viewer };
  }

  // --- Activities ------------------------------------------------------

  async submitActivity(input: ActivitySubmission): Promise<Activity> {
    const userId = this.requireUser();
    const now = this.clock();
    const id = newId();
    // Same judge as the Edge Function verify-activity, but with the phone's clock.
    const v = evaluateSubmission(input, now.getTime());
    const activity: Activity = {
      id,
      userId,
      sport: v.sport,
      source: v.source,
      startedAt: new Date(v.startedAt).toISOString(),
      endedAt: new Date(v.endedAt).toISOString(),
      durationS: v.durationS,
      distanceM: v.distanceM,
      avgPaceSPerKm: v.avgPaceSPerKm,
      avgHeartRateBpm: v.avgHeartRateBpm,
      activeEnergyKcal: v.activeEnergyKcal,
      status: v.ok ? 'verified' : 'rejected',
      rejectReasons: v.reasons,
      verifiedAt: v.ok ? now.toISOString() : null,
      venueId: input.source === 'checkin' ? this.upsertVenue(input.venue) : null,
    };

    this.purgeExpiredTracks();
    this.db.activities.push(activity);
    if (v.rawFixes) {
      this.db.tracksRaw.push({
        activityId: id,
        points: v.rawFixes,
        createdAt: now.toISOString(),
        expiresAt: new Date(now.getTime() + RULES.privacy.rawTrackRetentionDays * DAY_MS).toISOString(),
      });
    }
    if (v.route) this.db.tracksPublic.push({ activityId: id, polyline: v.route });
    await this.persist();
    return activity;
  }

  async getActivity(activityId: string): Promise<Activity | null> {
    const viewer = this.requireUser();
    const activity = this.db.activities.find((a) => a.id === activityId);
    if (!activity || !canSeeActivity(this.db, viewer, activity)) return null;
    return activity;
  }

  async getPublicRoute(activityId: string): Promise<LatLng[] | null> {
    const activity = await this.getActivity(activityId);
    if (!activity) return null;
    return this.db.tracksPublic.find((t) => t.activityId === activity.id)?.polyline ?? null;
  }

  /** Venues are OpenStreetMap data: one row per OSM object. */
  private upsertVenue(venue: NewVenue): string {
    const existing = this.db.venues.find((v) => v.osmId === venue.osmId);
    if (existing) {
      Object.assign(existing, venue);
      return existing.id;
    }
    const id = newId();
    this.db.venues.push({ id, ...venue });
    return id;
  }

  /** Like public.reset_broken_streaks(): no proof today or yesterday ends the streak. */
  private resetBrokenStreaks(): boolean {
    const today = berlinDate(this.clock());
    let changed = false;
    for (const p of this.db.profiles) {
      if (p.streakCurrent > 0 && effectiveStreak(p.streakCurrent, p.lastProofDate, today) === 0) {
        p.streakCurrent = 0;
        changed = true;
      }
    }
    return changed;
  }

  /** Deletes raw fixes older than 7 days. Returns true if anything was removed. */
  private purgeExpiredTracks(): boolean {
    const now = this.clock().toISOString();
    const before = this.db.tracksRaw.length;
    this.db.tracksRaw = this.db.tracksRaw.filter((t) => t.expiresAt > now);
    return this.db.tracksRaw.length !== before;
  }

  // --- Safety ----------------------------------------------------------

  async report(input: NewReport): Promise<void> {
    const me = this.requireUser();
    if (!(REPORT_REASONS as readonly string[]).includes(input.reason)) throw new DataStoreError('notAllowed');
    const ownerId = this.reportTargetOwner(me, input);
    if (ownerId === me) throw new DataStoreError('notAllowed');

    this.db.reports.push({
      id: newId(),
      reporterId: me,
      targetType: input.targetType,
      targetId: input.targetId,
      reason: input.reason,
      createdAt: this.clock().toISOString(),
    });
    await this.persist();
  }

  /**
   * Who the reported thing belongs to. Posts and comments must be visible to
   * the reporter; a profile only has to exist (friend requests come from
   * strangers too).
   */
  private reportTargetOwner(viewer: string, { targetType, targetId }: NewReport): string {
    if (targetType === 'profile') {
      if (!this.findProfile(targetId)) throw new DataStoreError('notFound');
      return targetId;
    }
    if (targetType === 'post') {
      const post = this.visiblePost(viewer, targetId);
      if (!post) throw new DataStoreError('notFound');
      return post.userId;
    }
    const comment = this.db.comments.find((c) => c.id === targetId);
    if (!comment || !this.visiblePost(viewer, comment.postId) || !canSeeContentOf(this.db, viewer, comment.userId)) {
      throw new DataStoreError('notFound');
    }
    return comment.userId;
  }

  async blockUser(userId: string): Promise<void> {
    const me = this.requireUser();
    if (userId === me) throw new DataStoreError('notAllowed');
    if (!this.findProfile(userId)) throw new DataStoreError('notFound');
    const exists = this.db.blocks.some((b) => b.blockerId === me && b.blockedId === userId);
    if (!exists) {
      this.db.blocks.push({ blockerId: me, blockedId: userId, createdAt: this.clock().toISOString() });
    }
    // Blocking ends any friendship or open request in both directions.
    this.db.friendships = this.db.friendships.filter((f) => !this.isPair(f, me, userId));
    await this.persist();
  }

  async unblockUser(userId: string): Promise<void> {
    const me = this.requireUser();
    this.db.blocks = this.db.blocks.filter((b) => !(b.blockerId === me && b.blockedId === userId));
    await this.persist();
  }

  async listBlockedUsers(): Promise<PublicProfile[]> {
    const me = this.requireUser();
    return this.db.blocks
      .filter((b) => b.blockerId === me)
      .map((b) => this.findProfile(b.blockedId))
      .filter((p): p is StoredProfile => p !== undefined)
      // Blocked users are no friends any more: no picture (like Storage).
      .map((p) => ({ ...this.publicOf(p), avatarUrl: null }));
  }

  // --- Moderation ------------------------------------------------------

  async isModerator(): Promise<boolean> {
    const me = this.requireUser();
    return this.db.moderators.includes(me);
  }

  async getModerationQueue(): Promise<ModerationItem[]> {
    this.requireModerator();
    return moderationGroups(this.db.reports).map((group): ModerationItem => {
      const post = group.targetType === 'post' ? this.db.posts.find((p) => p.id === group.targetId) : undefined;
      const comment = group.targetType === 'comment' ? this.db.comments.find((c) => c.id === group.targetId) : undefined;
      const profile = group.targetType === 'profile' ? this.findProfile(group.targetId) : undefined;
      const author = this.findProfile(post?.userId ?? comment?.userId ?? profile?.id ?? '');
      const activity = post ? this.db.activities.find((a) => a.id === post.activityId) : undefined;
      return {
        targetType: group.targetType,
        targetId: group.targetId,
        reportCount: group.count,
        reasons: knownReasons(group.reasons),
        firstReportedAt: group.firstReportedAt,
        lastReportedAt: group.lastReportedAt,
        author: author ? { id: author.id, username: author.username } : null,
        post: post
          ? {
              sport: activity?.sport ?? null,
              createdAt: post.createdAt,
              visibility: post.visibility,
              distanceM: activity?.distanceM ?? null,
              durationS: activity?.durationS ?? null,
              photos: { back: this.photoUri(post.photoBackPath), front: this.photoUri(post.photoFrontPath) },
            }
          : null,
        comment: comment ? { text: comment.text, createdAt: comment.createdAt, postId: comment.postId } : null,
        profile: profile ? { avatarUrl: this.present(profile).avatarUrl, createdAt: profile.createdAt } : null,
      };
    });
  }

  async moderate(input: ModerationAction): Promise<void> {
    const me = this.requireModerator();
    if (input.action === 'deleteAccount') {
      if (input.userId === me) throw new DataStoreError('notAllowed');
      if (!this.db.reports.some((r) => isOpenReport(r) && this.reportIsAbout(r, input.userId))) {
        throw new DataStoreError('notFound');
      }
      await this.deleteUserData(input.userId);
      await this.persist();
      return;
    }
    const { targetType, targetId } = input;
    if (!this.db.reports.some((r) => isOpenReport(r) && r.targetType === targetType && r.targetId === targetId)) {
      throw new DataStoreError('notFound');
    }
    if (input.action === 'dismiss') {
      this.closeReports(me, 'dismissed', targetType, [targetId]);
    } else if (input.targetType === 'post') {
      const post = this.db.posts.find((p) => p.id === targetId);
      const commentIds = this.db.comments.filter((c) => c.postId === targetId).map((c) => c.id);
      if (post) {
        await this.deletePhotos([post]);
        await this.deleteFiles(this.db.liveReactions.filter((r) => r.postId === targetId).map((r) => r.photoPath));
      }
      this.closeReports(me, 'removed', 'post', [targetId]);
      this.closeReports(me, 'removed', 'comment', commentIds);
      this.db.posts = this.db.posts.filter((p) => p.id !== targetId);
      this.db.comments = this.db.comments.filter((c) => c.postId !== targetId);
      this.db.reactions = this.db.reactions.filter((r) => r.postId !== targetId);
      this.db.liveReactions = this.db.liveReactions.filter((r) => r.postId !== targetId);
    } else if (input.targetType === 'comment') {
      this.closeReports(me, 'removed', 'comment', [targetId]);
      this.db.comments = this.db.comments.filter((c) => c.id !== targetId);
    } else {
      // A profile is not removed on its own: that is deleteAccount.
      throw new DataStoreError('notAllowed');
    }
    await this.persist();
  }

  private requireModerator(): string {
    const me = this.requireUser();
    if (!this.db.moderators.includes(me)) throw new DataStoreError('notAllowed');
    return me;
  }

  /** About the user, one of their posts or one of their comments (like open_reports_about_user). */
  private reportIsAbout(report: Report, userId: string): boolean {
    if (report.targetType === 'profile') return report.targetId === userId;
    if (report.targetType === 'post') return this.db.posts.some((p) => p.id === report.targetId && p.userId === userId);
    return this.db.comments.some((c) => c.id === report.targetId && c.userId === userId);
  }

  private closeReports(moderatorId: string, resolution: ReportResolution, targetType: ReportTargetType, ids: string[]): void {
    const now = this.clock().toISOString();
    const targets = new Set(ids);
    this.db.reports = this.db.reports.map((r) =>
      isOpenReport(r) && r.targetType === targetType && targets.has(r.targetId)
        ? { ...r, resolvedAt: now, resolution, resolvedBy: moderatorId }
        : r,
    );
  }

  // --- Account ---------------------------------------------------------

  async deleteAccount(): Promise<void> {
    const me = this.requireUser();
    await this.deleteUserData(me);
    await this.persist();
    await this.setSession(null);
  }

  /** Removes a user with everything they made (own account, or a reported one by a moderator). */
  private async deleteUserData(me: string): Promise<void> {
    const db = this.db;

    const myPosts = db.posts.filter((p) => p.userId === me);
    const myPostIds = new Set(myPosts.map((p) => p.id));
    const myActivityIds = new Set(db.activities.filter((a) => a.userId === me).map((a) => a.id));
    const myCommentIds = new Set(db.comments.filter((c) => c.userId === me).map((c) => c.id));

    await this.deletePhotos(myPosts);
    const avatar = this.findProfile(me)?.avatarPath;
    if (avatar) await this.options.photos?.remove([avatar]);
    // My selfies, and friends' selfies on my posts.
    const goneLive = db.liveReactions.filter((r) => r.userId === me || myPostIds.has(r.postId));
    await this.deleteFiles(goneLive.map((r) => r.photoPath));

    this.db = {
      ...db,
      profiles: db.profiles.filter((p) => p.id !== me),
      friendships: db.friendships.filter((f) => f.requesterId !== me && f.addresseeId !== me),
      blocks: db.blocks.filter((b) => b.blockerId !== me && b.blockedId !== me),
      activities: db.activities.filter((a) => a.userId !== me),
      tracksRaw: db.tracksRaw.filter((t) => !myActivityIds.has(t.activityId)),
      tracksPublic: db.tracksPublic.filter((t) => !myActivityIds.has(t.activityId)),
      posts: db.posts.filter((p) => p.userId !== me),
      reactions: db.reactions.filter((r) => r.userId !== me && !myPostIds.has(r.postId)),
      liveReactions: db.liveReactions.filter((r) => r.userId !== me && !myPostIds.has(r.postId)),
      sponsoredMembers: db.sponsoredMembers.filter((m) => m.userId !== me),
      comments: db.comments.filter((c) => c.userId !== me && !myPostIds.has(c.postId)),
      reports: db.reports.filter(
        (r) =>
          r.reporterId !== me &&
          !(r.targetType === 'profile' && r.targetId === me) &&
          !(r.targetType === 'post' && myPostIds.has(r.targetId)) &&
          !(r.targetType === 'comment' && myCommentIds.has(r.targetId)),
      ),
      moderators: db.moderators.filter((id) => id !== me),
      challenges: db.challenges.map((c) => (c.createdBy === me ? { ...c, createdBy: null } : c)),
      challengeMembers: db.challengeMembers.filter((m) => m.userId !== me),
    };
  }

  // --- Internals -------------------------------------------------------

  private requireUser(): string {
    if (!this.sessionUserId) throw new DataStoreError('notSignedIn');
    return this.sessionUserId;
  }

  private findProfile(userId: string): StoredProfile | undefined {
    return this.db.profiles.find((p) => p.id === userId);
  }

  /** The stored profile with a picture URI instead of the path. */
  private present(profile: StoredProfile): Profile {
    const { avatarPath, ...rest } = profile;
    return { ...rest, avatarUrl: avatarPath ? this.photoUri(avatarPath) || null : null };
  }

  private publicOf(profile: StoredProfile): PublicProfile {
    return toPublic(this.present(profile));
  }

  /** Removes stored files; placeholders are no files. */
  private async deleteFiles(paths: string[]): Promise<void> {
    const files = paths.filter((p) => !isPlaceholderPhoto(p));
    if (!this.options.photos || files.length === 0) return;
    await this.options.photos.remove(files);
  }

  private async deletePhotos(posts: Post[]): Promise<void> {
    const paths = posts.flatMap((p) => [p.photoBackPath, p.photoFrontPath]).filter((p) => !isPlaceholderPhoto(p));
    if (!this.options.photos || paths.length === 0) return;
    await this.options.photos.remove(paths);
  }

  private async persist(): Promise<void> {
    await this.storage.setItem(DB_KEY, JSON.stringify(this.db));
  }

  private async setSession(userId: string | null): Promise<void> {
    this.sessionUserId = userId;
    if (userId) await this.storage.setItem(SESSION_KEY, userId);
    else await this.storage.removeItem(SESSION_KEY);
    for (const listener of this.listeners) listener(userId);
  }
}
