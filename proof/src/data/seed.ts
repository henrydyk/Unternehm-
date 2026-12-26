import { newRecords } from '@/verification/records';
import { addDays, berlinDate, weekStartOf } from '@/verification/time';

import type {
  Activity,
  Challenge,
  ChallengeMember,
  Comment,
  Database,
  Friendship,
  LatLng,
  Post,
  PostVisibility,
  StoredProfile,
  LiveReaction,
  Reaction,
  Report,
  SponsoredMember,
  Sport,
  StoredSponsoredChallenge,
  TrackPublic,
  Venue,
} from './types';
import { SOURCE_BY_SPORT } from './types';

/**
 * Prototype seed: 5 test users with different sports, friendships, 2–3 posts
 * each (placeholder photos), reactions, comments, streaks and challenges.
 * All timestamps are relative to `now`, so a fresh seed always looks alive.
 */

export const SEED_USER_IDS = {
  lena: '00000000-0000-4000-8000-000000000001',
  jonas: '00000000-0000-4000-8000-000000000002',
  mia: '00000000-0000-4000-8000-000000000003',
  can: '00000000-0000-4000-8000-000000000004',
  sophie: '00000000-0000-4000-8000-000000000005',
} as const;

type SeedUserKey = keyof typeof SEED_USER_IDS;

/** Placeholder photo paths start with this scheme. */
export const SEED_PHOTO_SCHEME = 'seed://';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

function seedId(group: number, n: number): string {
  return `00000000-0000-4000-${String(8000 + group)}-${String(n).padStart(12, '0')}`;
}

/** Small deterministic PRNG so the seed routes look the same every time. */
function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let r = Math.imul(a ^ (a >>> 15), 1 | a);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/** A wobbly, open loop around a center (already "trimmed" for display). */
function makeRoute(center: LatLng, radiusM: number, stretch: number, seed: number): LatLng[] {
  const rand = mulberry32(seed);
  const points: LatLng[] = [];
  const steps = 60;
  const mPerDegLat = 111_320;
  const mPerDegLng = 111_320 * Math.cos((center.lat * Math.PI) / 180);
  const startAngle = rand() * Math.PI * 2;
  let wobble = 0;
  for (let i = 0; i <= steps; i++) {
    // 330° instead of 360°: start and end must not meet (looks like a real, trimmed route)
    const angle = startAngle + (i / steps) * Math.PI * 2 * (330 / 360);
    wobble += (rand() - 0.5) * 0.08;
    wobble *= 0.9;
    const r = radiusM * (1 + wobble);
    const dx = Math.cos(angle) * r * stretch;
    const dy = Math.sin(angle) * r;
    points.push({ lat: center.lat + dy / mPerDegLat, lng: center.lng + dx / mPerDegLng });
  }
  return points;
}

interface SeedPostSpec {
  user: SeedUserKey;
  sport: Sport;
  hoursAgo: number;
  durationS: number;
  distanceM?: number;
  avgHeartRateBpm?: number;
  activeEnergyKcal?: number;
  route?: { center: LatLng; radiusM: number; stretch: number };
  venue?: boolean;
  /** Default: friends. */
  visibility?: PostVisibility;
}

const PLACES = {
  tempelhof: { lat: 52.4735, lng: 13.4015 },
  grunewald: { lat: 52.4705, lng: 13.2512 },
  friedrichshain: { lat: 52.5285, lng: 13.4335 },
  hasenheide: { lat: 52.4855, lng: 13.417 },
} satisfies Record<string, LatLng>;

const POSTS: SeedPostSpec[] = [
  // Lena: runner, streak 12
  { user: 'lena', sport: 'run', hoursAgo: 0.8, durationS: 44 * 60 + 31, distanceM: 8420,
    route: { center: PLACES.tempelhof, radiusM: 1050, stretch: 1.3 } },
  { user: 'lena', sport: 'run', hoursAgo: 27, durationS: 26 * 60 + 40, distanceM: 5100,
    route: { center: PLACES.tempelhof, radiusM: 640, stretch: 1.1 } },
  { user: 'lena', sport: 'run', hoursAgo: 50, durationS: 55 * 60 + 2, distanceM: 10300,
    route: { center: PLACES.tempelhof, radiusM: 1300, stretch: 1.4 }, visibility: 'public' },
  // Jonas: cyclist, streak 4
  { user: 'jonas', sport: 'ride', hoursAgo: 3, durationS: 72 * 60 + 40, distanceM: 32600,
    route: { center: PLACES.grunewald, radiusM: 3600, stretch: 1.6 } },
  { user: 'jonas', sport: 'ride', hoursAgo: 29, durationS: 49 * 60 + 10, distanceM: 21400,
    route: { center: PLACES.grunewald, radiusM: 2500, stretch: 1.2 }, visibility: 'public' },
  // Mia: gym, streak 27
  { user: 'mia', sport: 'gym', hoursAgo: 2, durationS: 62 * 60, avgHeartRateBpm: 128, activeEnergyKcal: 410 },
  { user: 'mia', sport: 'gym', hoursAgo: 25, durationS: 48 * 60, avgHeartRateBpm: 121, activeEnergyKcal: 320 },
  { user: 'mia', sport: 'gym', hoursAgo: 52, durationS: 55 * 60, avgHeartRateBpm: 133, activeEnergyKcal: 385,
    visibility: 'private' },
  // Can: football, streak 2
  { user: 'can', sport: 'team', hoursAgo: 5, durationS: 88 * 60, venue: true },
  { user: 'can', sport: 'team', hoursAgo: 30, durationS: 75 * 60, venue: true, visibility: 'public' },
  // Sophie: runs + gym, last proof 3 days ago -> streak broken (effective 0)
  { user: 'sophie', sport: 'run', hoursAgo: 74, durationS: 34 * 60 + 50, distanceM: 6200,
    route: { center: PLACES.friedrichshain, radiusM: 700, stretch: 1.2 } },
  { user: 'sophie', sport: 'gym', hoursAgo: 97, durationS: 40 * 60, avgHeartRateBpm: 118, activeEnergyKcal: 260,
    visibility: 'public' },
];

const PROFILES: Record<
  SeedUserKey,
  { username: string; birthdate: string; favoriteSports: Sport[]; streakCurrent: number; streakBest: number }
> = {
  lena: { username: 'lena.laeuft', birthdate: '2003-04-12', favoriteSports: ['run'], streakCurrent: 12, streakBest: 30 },
  jonas: { username: 'jonas_rad', birthdate: '2001-09-03', favoriteSports: ['ride', 'run'], streakCurrent: 4, streakBest: 15 },
  mia: { username: 'mia.lifts', birthdate: '2006-01-20', favoriteSports: ['gym'], streakCurrent: 27, streakBest: 27 },
  can: { username: 'can.kickt', birthdate: '2007-06-30', favoriteSports: ['team', 'gym'], streakCurrent: 2, streakBest: 9 },
  sophie: { username: 'sophie.moves', birthdate: '2001-12-24', favoriteSports: ['run', 'gym'], streakCurrent: 6, streakBest: 6 },
};

/** [requester, addressee, status] */
const FRIENDSHIPS: [SeedUserKey, SeedUserKey, Friendship['status']][] = [
  ['lena', 'jonas', 'accepted'],
  ['lena', 'mia', 'accepted'],
  ['can', 'lena', 'accepted'],
  ['jonas', 'mia', 'accepted'],
  ['mia', 'sophie', 'accepted'],
  ['sophie', 'can', 'accepted'],
  ['sophie', 'lena', 'pending'],
  ['can', 'jonas', 'pending'],
];

/** [postIndex, user, minutes after the post] — live selfies, only by friends of the author. */
const LIVE_REACTIONS: [number, SeedUserKey, number][] = [
  [0, 'jonas', 6],
  [0, 'mia', 14],
  [3, 'lena', 9],
  [5, 'jonas', 21],
];

/** [postIndex, user, emoji] — only friends of the author react. */
const REACTIONS: [number, SeedUserKey, string][] = [
  [0, 'jonas', '🔥'],
  [0, 'mia', '💪'],
  [0, 'can', '🔥'],
  [3, 'lena', '⚡'],
  [3, 'mia', '🔥'],
  [5, 'lena', '🔥'],
  [5, 'sophie', '💪'],
  [5, 'jonas', '👏'],
  [8, 'sophie', '👏'],
  [8, 'lena', '🔥'],
  [10, 'mia', '💪'],
];

/** [postIndex, user, text, minutesAfterPost] */
const COMMENTS: [number, SeedUserKey, string, number][] = [
  [0, 'jonas', 'Tempo 🔥', 6],
  [0, 'mia', 'Wie früh warst du bitte draußen?', 14],
  [5, 'sophie', 'Beast.', 20],
  [8, 'lena', 'Wer hat gewonnen?', 30],
  [8, 'can', 'Wir natürlich 😎', 41],
  [3, 'mia', 'Nächstes Mal komm ich mit.', 25],
];

function iso(ms: number): string {
  return new Date(ms).toISOString();
}

/**
 * [name, metric, creator, week offset, joined members, invited members].
 * Everyone involved is a friend of the creator (like the RLS policy demands).
 */
const CHALLENGES: [string, Challenge['metric'], SeedUserKey, 0 | 1, SeedUserKey[], SeedUserKey[]][] = [
  ['Proof-Woche', 'proofs', 'lena', 0, ['jonas', 'mia'], ['can']],
  ['Kilometer-Krieg', 'distance', 'jonas', 0, ['lena'], ['mia']],
  ['Winter Arc', 'minutes', 'lena', 1, [], ['jonas', 'mia']],
];

export function createSeed(now: Date): Database {
  const nowMs = now.getTime();

  const venue: Venue = {
    id: seedId(9, 1),
    osmId: 'way/0000001',
    name: 'Bolzplatz',
    sport: 'soccer',
    polygon: [
      [PLACES.hasenheide.lng - 0.0006, PLACES.hasenheide.lat - 0.0004],
      [PLACES.hasenheide.lng + 0.0006, PLACES.hasenheide.lat - 0.0004],
      [PLACES.hasenheide.lng + 0.0006, PLACES.hasenheide.lat + 0.0004],
      [PLACES.hasenheide.lng - 0.0006, PLACES.hasenheide.lat + 0.0004],
      [PLACES.hasenheide.lng - 0.0006, PLACES.hasenheide.lat - 0.0004],
    ],
  };

  const activities: Activity[] = [];
  const posts: Post[] = [];
  const tracksPublic: TrackPublic[] = [];
  const lastPostMs: Partial<Record<SeedUserKey, number>> = {};

  POSTS.forEach((spec, i) => {
    const userId = SEED_USER_IDS[spec.user];
    const postedMs = nowMs - spec.hoursAgo * HOUR;
    const verifiedMs = postedMs - 4 * 60_000;
    const endedMs = verifiedMs - 60_000;
    const startedMs = endedMs - spec.durationS * 1000;
    const activityId = seedId(1, i + 1);
    const distanceM = spec.distanceM ?? null;

    activities.push({
      id: activityId,
      userId,
      sport: spec.sport,
      source: SOURCE_BY_SPORT[spec.sport],
      startedAt: iso(startedMs),
      endedAt: iso(endedMs),
      durationS: spec.durationS,
      distanceM,
      avgPaceSPerKm: distanceM ? Math.round(spec.durationS / (distanceM / 1000)) : null,
      avgHeartRateBpm: spec.avgHeartRateBpm ?? null,
      activeEnergyKcal: spec.activeEnergyKcal ?? null,
      status: 'verified',
      rejectReasons: [],
      verifiedAt: iso(verifiedMs),
      venueId: spec.venue ? venue.id : null,
    });

    if (spec.route) {
      tracksPublic.push({
        activityId,
        polyline: makeRoute(spec.route.center, spec.route.radiusM, spec.route.stretch, i + 7),
      });
    }

    const photoBase = `${SEED_PHOTO_SCHEME}${spec.user}/${spec.sport}/${i}`;
    posts.push({
      id: seedId(2, i + 1),
      activityId,
      userId,
      photoBackPath: `${photoBase}/back`,
      photoFrontPath: `${photoBase}/front`,
      visibility: spec.visibility ?? 'friends',
      records: [],
      createdAt: iso(postedMs),
    });

    lastPostMs[spec.user] = Math.max(lastPostMs[spec.user] ?? 0, postedMs);
  });

  // Personal bests as the server would have stamped them: oldest proof first.
  const activityOf = (post: Post) => activities.find((a) => a.id === post.activityId);
  const byAge = [...posts].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  byAge.forEach((post, i) => {
    const activity = activityOf(post);
    if (!activity) return;
    const earlier = byAge
      .slice(0, i)
      .filter((p) => p.userId === post.userId)
      .map(activityOf)
      .filter((a): a is Activity => a !== undefined);
    post.records = newRecords(earlier, activity);
  });

  const profiles: StoredProfile[] = (Object.keys(PROFILES) as SeedUserKey[]).map((key, i) => {
    const p = PROFILES[key];
    const last = lastPostMs[key];
    return {
      id: SEED_USER_IDS[key],
      username: p.username,
      birthdate: p.birthdate,
      defaultPostVisibility: 'friends',
      favoriteSports: p.favoriteSports,
      streakCurrent: p.streakCurrent,
      streakBest: p.streakBest,
      lastProofDate: last ? berlinDate(new Date(last)) : null,
      createdAt: iso(nowMs - (90 + i * 11) * DAY),
    };
  });

  const friendships: Friendship[] = FRIENDSHIPS.map(([a, b, status], i) => ({
    requesterId: SEED_USER_IDS[a],
    addresseeId: SEED_USER_IDS[b],
    status,
    // Friends for weeks; open requests are fresh (a few hours old).
    createdAt: iso(nowMs - (status === 'pending' ? (i - 3) * HOUR : (60 - i) * DAY)),
  }));

  const reactions: Reaction[] = REACTIONS.map(([postIndex, user, emoji], i) => {
    const post = posts[postIndex]!;
    return {
      postId: post.id,
      userId: SEED_USER_IDS[user],
      emoji,
      createdAt: iso(new Date(post.createdAt).getTime() + (i + 2) * 60_000),
    };
  });

  const liveReactions: LiveReaction[] = LIVE_REACTIONS.map(([postIndex, user, minutes], i) => {
    const post = posts[postIndex]!;
    const sport = PROFILES[user].favoriteSports[0] ?? 'run';
    return {
      postId: post.id,
      userId: SEED_USER_IDS[user],
      // A placeholder front photo, like the seed posts.
      photoPath: `${SEED_PHOTO_SCHEME}${user}/${sport}/${i}/front`,
      createdAt: iso(new Date(post.createdAt).getTime() + minutes * 60_000),
    };
  });

  const comments: Comment[] = COMMENTS.map(([postIndex, user, text, minutes], i) => {
    const post = posts[postIndex]!;
    return {
      id: seedId(3, i + 1),
      postId: post.id,
      userId: SEED_USER_IDS[user],
      text,
      createdAt: iso(new Date(post.createdAt).getTime() + minutes * 60_000),
    };
  });

  const thisWeek = weekStartOf(berlinDate(now));
  const challenges: Challenge[] = [];
  const challengeMembers: ChallengeMember[] = [];
  CHALLENGES.forEach(([name, metric, creator, weekOffset, joined, invited], i) => {
    const weekStart = addDays(thisWeek, weekOffset * 7);
    const createdAt = iso(nowMs - (3 - i) * DAY);
    const challenge: Challenge = {
      id: seedId(4, i + 1),
      name,
      metric,
      weekStart,
      weekEnd: addDays(weekStart, 6),
      createdBy: SEED_USER_IDS[creator],
      createdAt,
    };
    challenges.push(challenge);
    for (const u of [creator, ...joined]) {
      challengeMembers.push({ challengeId: challenge.id, userId: SEED_USER_IDS[u], joinedAt: createdAt });
    }
    for (const u of invited) {
      challengeMembers.push({ challengeId: challenge.id, userId: SEED_USER_IDS[u], joinedAt: null });
    }
  });

  const db: Database = {
    ...seedSponsored(now),
    profiles,
    friendships,
    blocks: [],
    activities,
    tracksRaw: [],
    tracksPublic,
    venues: [venue],
    posts,
    reactions,
    liveReactions,
    comments,
    reports: [],
    moderators: [],
    challenges,
    challengeMembers,
  };
  return { ...db, ...seedModeration(db, now) };
}

const SPAM_COMMENT_ID = seedId(3, 50);

/** [reporter, target, reason, minutes ago]; targets that no longer exist are skipped. */
const REPORTS: [SeedUserKey, Report['targetType'], string, Report['reason'], number][] = [
  ['jonas', 'comment', SPAM_COMMENT_ID, 'spam', 30],
  ['mia', 'comment', SPAM_COMMENT_ID, 'spam', 12],
  ['sophie', 'profile', SEED_USER_IDS.can, 'spam', 20],
  // Jonas' public ride.
  ['can', 'post', seedId(2, 5), 'fake_activity', 180],
];

/**
 * In the prototype lena.laeuft moderates, and a few open reports wait so the
 * queue is not empty: can.kickt spams under Lena's newest run, and someone
 * doubts Jonas' public ride. Also used for stored data from before moderation.
 */
export function seedModeration(
  db: Pick<Database, 'posts' | 'comments' | 'profiles' | 'reports'>,
  now: Date,
): Pick<Database, 'moderators' | 'comments' | 'reports'> {
  const ago = (minutes: number) => iso(now.getTime() - minutes * 60_000);
  const exists = (id: string) => db.profiles.some((p) => p.id === id);
  const comments = [...db.comments];
  const lenaPost = db.posts.find((p) => p.id === seedId(2, 1));
  if (lenaPost && exists(SEED_USER_IDS.can) && !comments.some((c) => c.id === SPAM_COMMENT_ID)) {
    comments.push({
      id: SPAM_COMMENT_ID,
      postId: lenaPost.id,
      userId: SEED_USER_IDS.can,
      text: 'Gratis Proteinshakes für alle! Folgt mir für den Code 🔥🔥🔥',
      createdAt: iso(Math.max(new Date(lenaPost.createdAt).getTime() + 60_000, now.getTime() - 40 * 60_000)),
    });
  }
  const targetExists: Record<Report['targetType'], (id: string) => boolean> = {
    comment: (id) => comments.some((c) => c.id === id),
    post: (id) => db.posts.some((p) => p.id === id),
    profile: exists,
  };
  const reports = [...db.reports];
  REPORTS.forEach(([reporter, targetType, targetId, reason, minutes], i) => {
    const id = seedId(9, i + 1);
    if (reports.some((r) => r.id === id) || !exists(SEED_USER_IDS[reporter]) || !targetExists[targetType](targetId)) return;
    reports.push({ id, reporterId: SEED_USER_IDS[reporter], targetType, targetId, reason, createdAt: ago(minutes) });
  });
  return { moderators: exists(SEED_USER_IDS.lena) ? [SEED_USER_IDS.lena] : [], comments, reports };
}

type SponsoredSpec = Omit<StoredSponsoredChallenge, 'id' | 'startsOn' | 'endsOn' | 'createdAt'> & {
  /** Days from today (Berlin). */
  from: number;
  to: number;
  members: SeedUserKey[];
};

/**
 * Example sponsors. Made up and marked as examples: no real shop or brand.
 * Relative to today, so the seed never runs out: Lena is close to the
 * running goal (one more run) and, once she joins the week, 3 of 5 active days.
 */
const SPONSORED: SponsoredSpec[] = [
  {
    name: '25 km in 30 Tagen',
    sponsorName: 'Laufladen (Beispiel)',
    sponsorColor: '#FF6B3D',
    description: 'Lauf in 30 Tagen 25 km. Jeder verifizierte Lauf zählt.',
    metric: 'distance',
    sport: 'run',
    goal: 25_000,
    reward: '15 % auf Laufschuhe',
    rewardTerms: 'Beispiel im Prototyp, kein echter Gutschein.',
    rewardCode: 'BEISPIEL-LAUF15',
    from: -10,
    to: 19,
    members: ['lena', 'jonas', 'sophie'],
  },
  {
    name: 'Eine Woche dranbleiben',
    sponsorName: 'Sportshop (Beispiel)',
    sponsorColor: '#3DD6E0',
    description: 'Sei an 5 von 7 Tagen aktiv. Egal welcher Sport, ab 20 Minuten zählt jeder Tag.',
    metric: 'days',
    sport: null,
    goal: 5,
    reward: '20 % auf deinen Einkauf',
    rewardTerms: 'Beispiel im Prototyp, kein echter Gutschein.',
    rewardCode: 'BEISPIEL-WOCHE20',
    from: -3,
    to: 3,
    members: ['mia', 'can'],
  },
  {
    name: 'Boulder-Wochen',
    sponsorName: 'Boulderhalle (Beispiel)',
    sponsorColor: '#FF5C8A',
    description: '4 Sessions in der Halle, eingecheckt mit Proof.',
    metric: 'proofs',
    sport: 'climb',
    goal: 4,
    reward: 'Ein Eintritt gratis',
    rewardTerms: 'Beispiel im Prototyp, kein echter Gutschein.',
    rewardCode: 'BEISPIEL-BLOC',
    from: 4,
    to: 31,
    members: [],
  },
];

/** The example sponsored challenges and who joined them. */
export function seedSponsored(now: Date): Pick<Database, 'sponsoredChallenges' | 'sponsoredMembers'> {
  const today = berlinDate(now);
  const createdAt = new Date(now.getTime() - 11 * DAY).toISOString();
  const sponsoredChallenges: StoredSponsoredChallenge[] = [];
  const sponsoredMembers: SponsoredMember[] = [];
  SPONSORED.forEach(({ from, to, members, ...rest }, i) => {
    const id = seedId(7, i + 1);
    sponsoredChallenges.push({ ...rest, id, startsOn: addDays(today, from), endsOn: addDays(today, to), createdAt });
    for (const user of members) {
      sponsoredMembers.push({ challengeId: id, userId: SEED_USER_IDS[user], joinedAt: createdAt, claimedAt: null });
    }
  });
  return { sponsoredChallenges, sponsoredMembers };
}

export function emptyDatabase(): Database {
  return {
    profiles: [],
    friendships: [],
    blocks: [],
    activities: [],
    tracksRaw: [],
    tracksPublic: [],
    venues: [],
    posts: [],
    reactions: [],
    liveReactions: [],
    comments: [],
    reports: [],
    moderators: [],
    challenges: [],
    challengeMembers: [],
    sponsoredChallenges: [],
    sponsoredMembers: [],
  };
}
