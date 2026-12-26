-- Proof: initial schema with Row Level Security.
--
-- Principles (see CLAUDE.md):
--   * Profiles are private. Users see only themselves and confirmed friends.
--   * Content is visible if it is mine, or a confirmed friend's and nobody blocked anybody.
--   * Each post has a visibility: public (everyone without a block either way),
--     friends (the rule above) or private (owner only). Its activity, route and
--     photos follow the post. Reactions and comments stay between friends.
--   * Raw GPS (tracks_raw) is owner-only and deleted after 7 days.
--   * Activities, tracks and streak counters are written by the server only
--     (Edge Function verify-activity with the service role, or triggers below).
--   * 16+ is enforced in the database, not only in the app.

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------

create type public.sport as enum ('run', 'ride', 'hike', 'gym', 'swim', 'team', 'climb');
create type public.activity_source as enum ('gps', 'health', 'checkin');
create type public.activity_status as enum ('pending', 'verified', 'rejected');
create type public.friendship_status as enum ('pending', 'accepted');
create type public.report_target as enum ('post', 'comment', 'profile');
-- days: days with at least one proof, however long (a bit every day counts).
create type public.challenge_metric as enum ('distance', 'minutes', 'proofs', 'days');
-- Same values as POST_VISIBILITIES in src/data/types.ts.
create type public.post_visibility as enum ('public', 'friends', 'private');

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique
    check (username ~ '^[a-z0-9._]{3,20}$'
           and username !~ '^\.' and username !~ '\.$' and username !~ '\.\.'),
  birthdate date not null,
  favorite_sports public.sport[] not null default '{}',
  streak_current integer not null default 0 check (streak_current >= 0),
  streak_best integer not null default 0 check (streak_best >= 0),
  last_proof_date date,
  -- Preselected for new posts. Only the owner reads it (my_profile()).
  default_post_visibility public.post_visibility not null default 'friends',
  -- Profile picture in the bucket "avatars": <own id>/<uuid>.jpg (a new file per change).
  avatar_path text check (avatar_path ~ ('^' || id::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$')),
  created_at timestamptz not null default now()
);

create table public.friendships (
  requester_id uuid not null references public.profiles (id) on delete cascade,
  addressee_id uuid not null references public.profiles (id) on delete cascade,
  status public.friendship_status not null default 'pending',
  created_at timestamptz not null default now(),
  -- When the addressee said yes. Only the trigger below writes it.
  accepted_at timestamptz,
  primary key (requester_id, addressee_id),
  check (requester_id <> addressee_id)
);
-- One relationship per pair, whoever asked first.
create unique index friendships_pair_idx
  on public.friendships (least(requester_id, addressee_id), greatest(requester_id, addressee_id));
create index friendships_addressee_idx on public.friendships (addressee_id);

create table public.blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index blocks_blocked_idx on public.blocks (blocked_id);

create table public.venues (
  id uuid primary key default gen_random_uuid(),
  osm_id text not null unique,
  name text,
  sport text, -- first value of the OSM sport tag, for display
  sports text[] not null default '{}', -- all values; climbing needs climbing or bouldering
  polygon jsonb not null -- GeoJSON ring: [[lng, lat], ...]
);

create table public.activities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  sport public.sport not null,
  source public.activity_source not null,
  started_at timestamptz not null,
  ended_at timestamptz not null,
  duration_s integer not null check (duration_s >= 0),
  distance_m integer check (distance_m >= 0),
  avg_pace_s_per_km integer check (avg_pace_s_per_km > 0),
  avg_heart_rate_bpm integer check (avg_heart_rate_bpm > 0),
  active_energy_kcal integer check (active_energy_kcal >= 0),
  status public.activity_status not null default 'pending',
  reject_reasons jsonb not null default '[]' check (jsonb_typeof(reject_reasons) = 'array'), -- [{code, ...numbers}]
  verified_at timestamptz,
  venue_id uuid references public.venues (id) on delete set null,
  created_at timestamptz not null default now(),
  check (ended_at >= started_at),
  check ((status = 'verified') = (verified_at is not null))
);
create index activities_user_idx on public.activities (user_id, started_at desc);

create table public.tracks_raw (
  activity_id uuid primary key references public.activities (id) on delete cascade,
  points jsonb not null, -- [{lat, lng, ts, accuracy, speed, mocked}, ...]
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days'
);
create index tracks_raw_expires_idx on public.tracks_raw (expires_at);

create table public.tracks_public (
  activity_id uuid primary key references public.activities (id) on delete cascade,
  polyline jsonb not null -- shortened by 300 m at both ends: [{lat, lng}, ...]
);

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null unique references public.activities (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  photo_back_path text not null,
  photo_front_path text not null,
  visibility public.post_visibility not null default 'friends',
  -- Personal bests this proof set; only the trigger on_post_records() writes it.
  records text[] not null default '{}' check (records <@ array[
    'longest_run', 'fastest_run', 'longest_ride', 'fastest_ride', 'longest_hike', 'longest_swim',
    'longest_gym', 'longest_team', 'longest_climb'
  ]::text[]),
  created_at timestamptz not null default now()
);
create index posts_user_idx on public.posts (user_id, created_at desc);
create index posts_created_idx on public.posts (created_at desc);

create table public.reactions (
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  -- Same set as REACTION_EMOJIS in src/data/types.ts.
  emoji text not null check (emoji in ('🔥', '💪', '👏', '⚡')),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id, emoji)
);

-- Live reactions: a selfie taken live with the front camera, one per person and post.
create table public.live_reactions (
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  -- Bucket "reactions": <user>/<post>/<uuid>.jpg (a new file per retake).
  photo_path text not null
    check (photo_path ~ ('^' || user_id::text || '/' || post_id::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$')),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  -- Clients send trimmed text (src/lib/comment.ts); whitespace only is refused.
  text text not null check (char_length(text) between 1 and 500 and btrim(text, E' \t\r\n') <> ''),
  created_at timestamptz not null default now()
);
create index comments_post_idx on public.comments (post_id, created_at);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  target_type public.report_target not null,
  target_id uuid not null,
  reason text not null check (char_length(reason) between 1 and 500),
  created_at timestamptz not null default now(),
  -- Closed by a moderator (Edge Function moderation, service role):
  -- 'removed' (the content is gone) or 'dismissed' (no violation).
  resolved_at timestamptz,
  resolution text check (resolution in ('removed', 'dismissed')),
  resolved_by uuid references public.profiles (id) on delete set null,
  check ((resolved_at is null) = (resolution is null))
);
create index reports_open_idx on public.reports (target_type, target_id) where resolved_at is null;

-- Who may moderate. Only the service role writes it (SQL Editor, template in
-- supabase/snippets/moderator.sql); the app only asks is_moderator().
create table public.moderators (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  added_at timestamptz not null default now()
);

create table public.challenges (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 40),
  metric public.challenge_metric not null,
  week_start date not null,
  week_end date not null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check (week_end = week_start + 6),
  check (extract(isodow from week_start) = 1) -- Monday to Sunday
);

-- Members are invited by the creator (joined_at null) and join themselves.
-- Only joined members appear in the leaderboard: nobody's name and score is
-- shown to the group without their consent.
create table public.challenge_members (
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz,
  primary key (challenge_id, user_id)
);
create index challenge_members_user_idx on public.challenge_members (user_id);

-- Sponsored challenges: open to everyone, set up by Proof for a partner (a
-- shop, a gym, later brands). Only the service role writes them (SQL editor
-- or a script), see README. Reach the goal in the period, get the reward code.
-- The code is never readable through the API: claim_sponsored_reward() hands
-- it out once the server has counted the proofs.
create table public.sponsored_challenges (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  sponsor_name text not null check (char_length(btrim(sponsor_name)) between 1 and 60),
  -- Colour of the sponsor's monogram (a real logo comes later).
  sponsor_color text not null default '#FFFFFF' check (sponsor_color ~ '^#[0-9A-Fa-f]{6}$'),
  description text check (char_length(description) <= 300),
  metric public.challenge_metric not null,
  sport public.sport, -- null: every sport counts
  goal integer not null check (goal > 0), -- meters, seconds, proofs or days, like the leaderboard
  starts_on date not null,
  ends_on date not null,
  reward text not null check (char_length(btrim(reward)) between 1 and 120),
  reward_terms text check (char_length(reward_terms) <= 300),
  reward_code text not null check (char_length(btrim(reward_code)) between 1 and 40),
  created_at timestamptz not null default now(),
  check (ends_on >= starts_on and ends_on <= starts_on + 92),
  -- "5 of 7 days" must be reachable within the period
  check (metric <> 'days' or goal <= ends_on - starts_on + 1)
);

-- Who takes part. Others only see the count and, among friends, the values.
create table public.sponsored_members (
  challenge_id uuid not null references public.sponsored_challenges (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  claimed_at timestamptz, -- written only by claim_sponsored_reward()
  primary key (challenge_id, user_id)
);
create index sponsored_members_user_idx on public.sponsored_members (user_id);

-- ---------------------------------------------------------------------------
-- Visibility helpers (security definer: they must see rows the caller can't).
-- They live in the non-exposed schema "private", so the API cannot be used to
-- ask e.g. whether two other users are friends.
-- ---------------------------------------------------------------------------

create schema private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create function private.are_friends(a uuid, b uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.friendships f
    where f.status = 'accepted'
      and ((f.requester_id = a and f.addressee_id = b)
        or (f.requester_id = b and f.addressee_id = a))
  );
$$;

create function private.is_blocked_either_way(a uuid, b uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.blocks x
    where (x.blocker_id = a and x.blocked_id = b)
       or (x.blocker_id = b and x.blocked_id = a)
  );
$$;

-- Same rule as canSeeContentOf() in src/data/visibility.ts.
create function private.can_see(owner uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select owner = auth.uid()
      or (private.are_friends(auth.uid(), owner)
          and not private.is_blocked_either_way(auth.uid(), owner));
$$;

-- Same rule as canSeePost() in src/data/visibility.ts: the owner always;
-- nobody else if private or blocked either way; public for everyone else,
-- friends for friends.
create function private.post_visible(p_owner uuid, p_visibility public.post_visibility)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select p_owner = auth.uid()
      or (p_visibility <> 'private'
          and not private.is_blocked_either_way(auth.uid(), p_owner)
          and (p_visibility = 'public' or private.are_friends(auth.uid(), p_owner)));
$$;

create function private.can_see_post(p_post_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.posts p where p.id = p_post_id and private.post_visible(p.user_id, p.visibility)
  );
$$;

-- Like canInteractWithPost(): reactions and comments come from the owner and friends.
create function private.can_interact_with_post(p_post_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.posts p
    where p.id = p_post_id and private.post_visible(p.user_id, p.visibility) and private.can_see(p.user_id)
  );
$$;

-- Like canSeeActivity(): my own, others' only through a post I may see.
create function private.can_see_activity(p_activity_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.activities a
    where a.id = p_activity_id
      and (a.user_id = auth.uid()
           or exists (select 1 from public.posts p
                      where p.activity_id = a.id and private.post_visible(p.user_id, p.visibility)))
  );
$$;

-- Photos (<owner>/<post id>/<side>.jpg): the owner's folder, or a post I may see.
create function private.can_see_photo(p_name text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select split_part(p_name, '/', 1) = auth.uid()::text
      or exists (
        select 1 from public.posts p
        where p.id::text = split_part(p_name, '/', 2)
          and p.user_id::text = split_part(p_name, '/', 1)
          and private.post_visible(p.user_id, p.visibility)
      );
$$;

-- Profile pictures (<owner>/<uuid>.jpg): my own folder, or the current picture
-- of someone whose profile I may see (me and friends, no blocks).
create function private.can_see_avatar(p_name text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select split_part(p_name, '/', 1) = auth.uid()::text
      or exists (
        select 1 from public.profiles p
        where p.avatar_path = p_name
          and private.can_see(p.id)
      );
$$;

-- Live reaction selfies (<reactor>/<post>/<uuid>.jpg): my own folder, or a
-- reaction I may see (like emojis: a visible author on a visible post).
create function private.can_see_live_reaction(p_name text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select split_part(p_name, '/', 1) = auth.uid()::text
      or exists (
        select 1 from public.live_reactions r
        where r.photo_path = p_name
          and private.can_see(r.user_id)
          and private.can_see_post(r.post_id)
      );
$$;

create function private.is_challenge_member(p_challenge_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.challenge_members m
    where m.challenge_id = p_challenge_id and m.user_id = auth.uid()
  );
$$;

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

-- 16+ (RULES.account.minAgeYears) and a plausible birthdate, enforced server-side.
create function public.enforce_min_age()
returns trigger
language plpgsql set search_path = ''
as $$
declare
  today date := (now() at time zone 'Europe/Berlin')::date;
begin
  if new.birthdate > today then
    raise exception 'birthdate in the future' using errcode = 'check_violation';
  end if;
  if new.birthdate > (today - interval '16 years')::date then
    raise exception 'user is too young (minimum age 16)' using errcode = 'check_violation';
  end if;
  if new.birthdate < (today - interval '120 years')::date then
    raise exception 'implausible birthdate' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger profiles_enforce_min_age
  before insert or update of birthdate on public.profiles
  for each row execute function public.enforce_min_age();

-- Blocking ends any friendship or open request in both directions.
create function public.on_block_created()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.friendships f
  where (f.requester_id = new.blocker_id and f.addressee_id = new.blocked_id)
     or (f.requester_id = new.blocked_id and f.addressee_id = new.blocker_id);
  return new;
end;
$$;

create trigger blocks_end_friendship
  after insert on public.blocks
  for each row execute function public.on_block_created();

-- accepted_at follows the status; whatever a client sends is ignored.
create function public.on_friendship_status()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.status <> 'accepted' then
    new.accepted_at := null;
  elsif tg_op = 'UPDATE' and old.status = 'accepted' then
    new.accepted_at := old.accepted_at;
  else
    new.accepted_at := now();
  end if;
  return new;
end;
$$;

create trigger friendships_stamp_accepted
  before insert or update on public.friendships
  for each row execute function public.on_friendship_status();

-- Hard streak in Europe/Berlin: same day = unchanged, yesterday = +1, else 1.
-- Mirrors src/verification/streak.ts.
create function public.on_post_created()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  today date := (new.created_at at time zone 'Europe/Berlin')::date;
begin
  update public.profiles p
  set streak_current = case
        when p.last_proof_date = today then p.streak_current
        when p.last_proof_date = today - 1 then p.streak_current + 1
        else 1
      end,
      streak_best = greatest(p.streak_best, case
        when p.last_proof_date = today then p.streak_current
        when p.last_proof_date = today - 1 then p.streak_current + 1
        else 1
      end),
      last_proof_date = today
  where p.id = new.user_id;
  return new;
end;
$$;

create trigger posts_update_streak
  after insert on public.posts
  for each row execute function public.on_post_created();

-- Personal bests: a proof beats every earlier proof of the same sport (private
-- ones included; the first proof of a sport beats nothing). Longest by meters
-- for run, ride, hike and swim, by time for gym, team and climb. Pace counts
-- from 2 km. Mirrors newRecords() in src/verification/records.ts.
create function public.on_post_records()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  a public.activities;
begin
  new.records := '{}';
  select * into a from public.activities where id = new.activity_id;
  if a.id is null then
    return new;
  end if;

  with earlier as (
    select e.distance_m, e.duration_s, e.avg_pace_s_per_km
    from public.posts p
    join public.activities e on e.id = p.activity_id
    where p.user_id = new.user_id and e.sport = a.sport and e.status = 'verified'
  ),
  paced as (
    select avg_pace_s_per_km from earlier where avg_pace_s_per_km > 0 and distance_m >= 2000
  )
  select array_remove(array[
    case when a.sport in ('run', 'ride', 'hike', 'swim') and a.distance_m > 0
          and exists (select 1 from earlier where distance_m > 0)
          and not exists (select 1 from earlier where distance_m >= a.distance_m)
      then 'longest_' || a.sport::text end,
    case when a.sport in ('run', 'ride') and a.avg_pace_s_per_km > 0 and a.distance_m >= 2000
          and exists (select 1 from paced)
          and not exists (select 1 from paced where avg_pace_s_per_km <= a.avg_pace_s_per_km)
      then 'fastest_' || a.sport::text end,
    case when a.sport in ('gym', 'team', 'climb') and a.duration_s > 0
          and exists (select 1 from earlier where duration_s > 0)
          and not exists (select 1 from earlier where duration_s >= a.duration_s)
      then 'longest_' || a.sport::text end
  ], null) into new.records;
  return new;
end;
$$;

create trigger posts_stamp_records
  before insert on public.posts
  for each row execute function public.on_post_records();

-- ---------------------------------------------------------------------------
-- Functions callable by the app
-- ---------------------------------------------------------------------------

-- Friend search: exact username match, returns nothing but id + name.
create function public.find_user_by_username(p_username text)
returns table (id uuid, username text)
language sql stable security definer set search_path = ''
as $$
  select p.id, p.username
  from public.profiles p
  where p.username = lower(btrim(p_username))
    and p.id <> auth.uid()
    and not private.is_blocked_either_way(auth.uid(), p.id);
$$;

-- The same by id, e.g. for the author of a stranger's public post or a profile
-- opened from a friend request. Reveals no more than the search.
create function public.find_user_by_id(p_user_id uuid)
returns table (id uuid, username text)
language sql stable security definer set search_path = ''
as $$
  select p.id, p.username
  from public.profiles p
  where p.id = p_user_id
    and p.id <> auth.uid()
    and not private.is_blocked_either_way(auth.uid(), p.id);
$$;

-- Profile calendar: Berlin days with a proof from p_from on, private posts
-- included (they count for the streak, which friends see too). Only dates.
-- Mine and friends'; for anyone else (and if blocked) nothing.
create function public.proof_days(p_user_id uuid, p_from date)
returns table (day date)
language sql stable security definer set search_path = ''
as $$
  select distinct (p.created_at at time zone 'Europe/Berlin')::date as day
  from public.posts p
  where p.user_id = p_user_id
    and private.can_see(p_user_id)
    and p.created_at >= (p_from::timestamp at time zone 'Europe/Berlin')
  order by day;
$$;

-- Feed: posts of me and my friends. Security invoker, so the posts policy
-- still decides (no private posts of others, no blocks). Strangers' public
-- posts are in discover_posts() and on their profile.
create function public.feed_posts()
returns setof public.posts
language sql stable security invoker set search_path = ''
as $$
  select p.* from public.posts p
  where p.user_id = auth.uid() or private.are_friends(auth.uid(), p.user_id);
$$;

-- Discover: everyone's public posts except my own. Security invoker as well,
-- so the posts policy removes blocks in either direction.
create function public.discover_posts()
returns setof public.posts
language sql stable security invoker set search_path = ''
as $$
  select p.* from public.posts p
  where p.visibility = 'public' and p.user_id <> auth.uid();
$$;

-- Open friend requests (incoming + outgoing) with nothing but the username.
create function public.friend_requests()
returns table (user_id uuid, username text, direction text, created_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select other.id,
         other.username,
         case when f.requester_id = auth.uid() then 'outgoing' else 'incoming' end,
         f.created_at
  from public.friendships f
  join public.profiles other
    on other.id = case when f.requester_id = auth.uid() then f.addressee_id else f.requester_id end
  where f.status = 'pending' and auth.uid() in (f.requester_id, f.addressee_id);
$$;

-- What happened for me in the last 30 days, newest first (at most 50):
-- reactions, comments and live selfies by others on my proofs, and friends
-- who said yes to my request. Security invoker: the policies decide, so
-- someone I may no longer see (not a friend any more, or blocked) drops
-- out. Requests to me come from friend_requests(), by name only.
create function public.my_inbox()
returns table (
  kind text, actor_id uuid, actor_username text, actor_avatar_path text,
  post_id uuid, post_created_at timestamptz, sport public.sport,
  emoji text, body text, selfie_path text, created_at timestamptz
)
language sql stable security invoker set search_path = ''
as $$
  with mine as (
    select p.id, p.created_at, a.sport
    from public.posts p
    left join public.activities a on a.id = p.activity_id
    where p.user_id = auth.uid()
  ),
  events as (
    (select 'reaction'::text as kind, r.user_id as actor_id, r.post_id, r.emoji,
            null::text as body, null::text as selfie_path, r.created_at
     from public.reactions r
     where r.post_id in (select id from mine) and r.user_id <> auth.uid()
       and r.created_at > now() - interval '30 days'
     order by r.created_at desc limit 50)
    union all
    (select 'comment', c.user_id, c.post_id, null, c.text, null, c.created_at
     from public.comments c
     where c.post_id in (select id from mine) and c.user_id <> auth.uid()
       and c.created_at > now() - interval '30 days'
     order by c.created_at desc limit 50)
    union all
    (select 'liveReaction', l.user_id, l.post_id, null, null, l.photo_path, l.created_at
     from public.live_reactions l
     where l.post_id in (select id from mine) and l.user_id <> auth.uid()
       and l.created_at > now() - interval '30 days'
     order by l.created_at desc limit 50)
    union all
    (select 'friendAccepted', f.addressee_id, null, null, null, null, f.accepted_at
     from public.friendships f
     where f.requester_id = auth.uid() and f.status = 'accepted'
       and f.accepted_at > now() - interval '30 days'
     order by f.accepted_at desc limit 50)
  )
  -- The profiles policy shows me and friends only: anyone else drops out here.
  select e.kind, e.actor_id, pr.username, pr.avatar_path, e.post_id, m.created_at, m.sport,
         e.emoji, e.body, e.selfie_path, e.created_at
  from events e
  join public.profiles pr on pr.id = e.actor_id
  left join mine m on m.id = e.post_id
  order by e.created_at desc
  limit 50;
$$;

-- Hard streak: a Europe/Berlin day without a proof post ends it. The trigger
-- above only runs on new posts, so this sets the stored counter to 0 for
-- everyone whose last proof is older than yesterday. Scheduled with pg_cron
-- shortly after midnight Berlin time in step 5; apps already show the
-- effective value (src/verification/streak.ts) in between.
create function public.reset_broken_streaks()
returns integer
language sql security definer set search_path = ''
as $$
  with reset as (
    update public.profiles
    set streak_current = 0
    where streak_current > 0
      and (last_proof_date is null or last_proof_date < (now() at time zone 'Europe/Berlin')::date - 1)
    returning 1
  )
  select count(*)::integer from reset;
$$;

-- Weekly challenge leaderboard, readable by joined members only. Lists the
-- joined members except anyone blocked in either direction. Counts proofs
-- (verified activities with a post) by the post's Berlin calendar day, like
-- src/verification/challenge.ts. Distance in meters, minutes in seconds,
-- days as the number of Berlin days with a proof.
-- Private posts count too: only the totals are shown, never the posts.
create function public.challenge_leaderboard(p_challenge_id uuid)
returns table (user_id uuid, username text, value bigint)
language sql stable security definer set search_path = ''
as $$
  select m.user_id,
         p.username,
         coalesce((
           select case c.metric
                    when 'distance' then sum(coalesce(a.distance_m, 0))::bigint
                    when 'minutes' then sum(a.duration_s)::bigint
                    when 'days' then count(distinct (po.created_at at time zone 'Europe/Berlin')::date)::bigint
                    else count(*)::bigint
                  end
           from public.posts po
           join public.activities a on a.id = po.activity_id
           where po.user_id = m.user_id
             and a.status = 'verified'
             and (po.created_at at time zone 'Europe/Berlin')::date between c.week_start and c.week_end
         ), 0)
  from public.challenges c
  join public.challenge_members m on m.challenge_id = c.id and m.joined_at is not null
  join public.profiles p on p.id = m.user_id
  where c.id = p_challenge_id
    and exists (
      select 1 from public.challenge_members me
      where me.challenge_id = c.id and me.user_id = auth.uid() and me.joined_at is not null
    )
    and (m.user_id = auth.uid() or not private.is_blocked_either_way(auth.uid(), m.user_id));
$$;

-- Progress of one person in a sponsored challenge: their proofs (any
-- visibility) in the period by the post's Berlin day, of the sport if set.
create function private.sponsored_value(p_challenge_id uuid, p_user_id uuid)
returns bigint
language sql stable security definer set search_path = ''
as $$
  select coalesce((
    select case c.metric
             when 'distance' then sum(coalesce(a.distance_m, 0))::bigint
             when 'minutes' then sum(a.duration_s)::bigint
             when 'days' then count(distinct (po.created_at at time zone 'Europe/Berlin')::date)::bigint
             else count(*)::bigint
           end
    from public.posts po
    join public.activities a on a.id = po.activity_id
    where po.user_id = p_user_id
      and a.status = 'verified'
      and (c.sport is null or a.sport = c.sport)
      and (po.created_at at time zone 'Europe/Berlin')::date between c.starts_on and c.ends_on
  ), 0)
  from public.sponsored_challenges c
  where c.id = p_challenge_id;
$$;

-- The list: running and upcoming challenges, and finished ones for 14 days
-- (to fetch the reward). Participants are a count; my value and rank only
-- once I joined. Rank: 1 + people with more.
create function public.sponsored_overview()
returns table (
  challenge_id uuid, participants integer, joined boolean, my_value bigint, my_rank integer, claimed boolean
)
language sql stable security definer set search_path = ''
as $$
  with visible as (
    select c.id from public.sponsored_challenges c
    where c.ends_on >= (now() at time zone 'Europe/Berlin')::date - 14
      and exists (select 1 from public.profiles where id = auth.uid())
  ),
  values_ as (
    select m.challenge_id, m.user_id, private.sponsored_value(m.challenge_id, m.user_id) as value, m.claimed_at
    from public.sponsored_members m
    join visible v on v.id = m.challenge_id
  )
  select v.id,
         (select count(*)::integer from values_ x where x.challenge_id = v.id),
         me.user_id is not null,
         me.value,
         case when me.user_id is null then null
              else 1 + (select count(*)::integer from values_ x where x.challenge_id = v.id and x.value > me.value) end,
         coalesce(me.claimed_at is not null, false)
  from visible v
  left join values_ me on me.challenge_id = v.id and me.user_id = auth.uid();
$$;

-- Me and my friends who joined (no blocks), only once I joined myself.
create function public.sponsored_friends(p_challenge_id uuid)
returns table (user_id uuid, username text, value bigint)
language sql stable security definer set search_path = ''
as $$
  select m.user_id, p.username, private.sponsored_value(m.challenge_id, m.user_id)
  from public.sponsored_members m
  join public.profiles p on p.id = m.user_id
  where m.challenge_id = p_challenge_id
    and exists (select 1 from public.sponsored_members me where me.challenge_id = p_challenge_id and me.user_id = auth.uid())
    and (m.user_id = auth.uid()
         or (private.are_friends(auth.uid(), m.user_id) and not private.is_blocked_either_way(auth.uid(), m.user_id)));
$$;

-- The reward code, for members who reached the goal (counted here, not in
-- the app). Notes the first claim.
create function public.claim_sponsored_reward(p_challenge_id uuid)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  c public.sponsored_challenges;
begin
  select * into c from public.sponsored_challenges where id = p_challenge_id;
  if c.id is null
     or not exists (select 1 from public.sponsored_members where challenge_id = c.id and user_id = auth.uid()) then
    raise exception 'not a member' using errcode = 'insufficient_privilege';
  end if;
  if private.sponsored_value(c.id, auth.uid()) < c.goal then
    raise exception 'goal not reached' using errcode = 'check_violation';
  end if;
  update public.sponsored_members set claimed_at = coalesce(claimed_at, now())
  where challenge_id = c.id and user_id = auth.uid();
  return c.reward_code;
end;
$$;

-- Removes raw GPS after 7 days. Scheduled with pg_cron in step 5.
create function public.purge_expired_tracks()
returns integer
language sql security definer set search_path = ''
as $$
  with deleted as (
    delete from public.tracks_raw where expires_at <= now() returning 1
  )
  select count(*)::integer from deleted;
$$;

-- Onboarding asks before the account exists, so this one is open to anon too.
-- It reveals no more than the friend search: whether a name is taken.
create function public.username_available(p_username text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select lower(btrim(p_username)) ~ '^[a-z0-9._]{3,20}$'
     and not exists (select 1 from public.profiles p where p.username = lower(btrim(p_username)));
$$;

-- The own profile including the birthdate and the default post visibility
-- (which the column grants hide).
create function public.my_profile()
returns table (
  id uuid, username text, birthdate date, favorite_sports public.sport[],
  streak_current integer, streak_best integer, last_proof_date date,
  default_post_visibility public.post_visibility, avatar_path text, created_at timestamptz
)
language sql stable security definer set search_path = ''
as $$
  select p.id, p.username, p.birthdate, p.favorite_sports,
         p.streak_current, p.streak_best, p.last_proof_date,
         p.default_post_visibility, p.avatar_path, p.created_at
  from public.profiles p
  where p.id = auth.uid();
$$;

-- Creates a challenge, joins it and invites friends in one transaction.
-- Security invoker: the RLS policies above decide (own, this week or later,
-- friends only), so a refused invite rolls the whole challenge back.
create function public.create_challenge(
  p_name text, p_metric public.challenge_metric, p_week_start date, p_invite_ids uuid[]
)
returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
  v_id uuid;
  v_invites uuid[] := array(select distinct u from unnest(p_invite_ids) u where u <> auth.uid());
begin
  if coalesce(array_length(v_invites, 1), 0) = 0 then
    raise exception 'a challenge needs at least one invited friend' using errcode = 'check_violation';
  end if;
  insert into public.challenges (name, metric, week_start, week_end, created_by)
  values (btrim(p_name), p_metric, p_week_start, p_week_start + 6, auth.uid())
  returning id into v_id;
  insert into public.challenge_members (challenge_id, user_id, joined_at) values (v_id, auth.uid(), now());
  insert into public.challenge_members (challenge_id, user_id, joined_at)
  select v_id, u, null from unnest(v_invites) u;
  return v_id;
end;
$$;

-- Account deletion (Edge Function delete-account, service role): reports
-- about the user and their posts/comments go too; the rest cascades from
-- auth.users. Not callable by app users.
create function public.purge_reports_about_user(p_user_id uuid)
returns void
language sql security definer set search_path = ''
as $$
  delete from public.reports r
  where (r.target_type = 'profile' and r.target_id = p_user_id)
     or (r.target_type = 'post' and r.target_id in (select id from public.posts where user_id = p_user_id))
     or (r.target_type = 'comment' and r.target_id in (select id from public.comments where user_id = p_user_id));
$$;

-- Moderation: the app only learns whether I moderate (settings entry);
-- reading reports and acting on them runs in the Edge Function moderation.
create function public.is_moderator()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.moderators m where m.user_id = auth.uid());
$$;

-- Open reports about a user, their posts or their comments. A moderator may
-- only delete an account with at least one (Edge Function moderation).
create function public.open_reports_about_user(p_user_id uuid)
returns integer
language sql stable security definer set search_path = ''
as $$
  select count(*)::integer
  from public.reports r
  where r.resolved_at is null
    and ((r.target_type = 'profile' and r.target_id = p_user_id)
      or (r.target_type = 'post' and r.target_id in (select id from public.posts where user_id = p_user_id))
      or (r.target_type = 'comment' and r.target_id in (select id from public.comments where user_id = p_user_id)));
$$;

-- Anonymous sign-ins whose onboarding never finished (no profile after a day).
create function public.purge_abandoned_signups()
returns integer
language sql security definer set search_path = ''
as $$
  with deleted as (
    delete from auth.users u
    where u.is_anonymous
      and u.created_at < now() - interval '1 day'
      and not exists (select 1 from public.profiles p where p.id = u.id)
    returning 1
  )
  select count(*)::integer from deleted;
$$;

-- Functions: nothing is executable unless granted below (Supabase grants
-- EXECUTE to anon/authenticated by default, so revoke explicitly).
revoke execute on all functions in schema public, private from public, anon, authenticated;
grant execute on all functions in schema private to authenticated;
grant execute on function public.find_user_by_username(text) to authenticated;
grant execute on function public.find_user_by_id(uuid) to authenticated;
grant execute on function public.proof_days(uuid, date) to authenticated;
grant execute on function public.feed_posts() to authenticated;
grant execute on function public.discover_posts() to authenticated;
grant execute on function public.friend_requests() to authenticated;
grant execute on function public.my_inbox() to authenticated;
grant execute on function public.challenge_leaderboard(uuid) to authenticated;
grant execute on function public.username_available(text) to anon, authenticated;
grant execute on function public.my_profile() to authenticated;
grant execute on function public.create_challenge(text, public.challenge_metric, date, uuid[]) to authenticated;
grant execute on function public.purge_reports_about_user(uuid) to service_role;
grant execute on function public.is_moderator() to authenticated;
grant execute on function public.open_reports_about_user(uuid) to service_role;
grant execute on function public.sponsored_overview() to authenticated;
grant execute on function public.sponsored_friends(uuid) to authenticated;
grant execute on function public.claim_sponsored_reward(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Privileges: least privilege per column; RLS decides which rows.
-- ---------------------------------------------------------------------------

revoke all on all tables in schema public from anon, authenticated;

-- Profiles: birthdate and default_post_visibility are never readable via the
-- API (my_profile() returns them to the owner), streaks are server-managed.
-- Because of the column grants, clients must select explicit columns (no "*").
grant select (id, username, favorite_sports, streak_current, streak_best, last_proof_date, avatar_path, created_at)
  on public.profiles to authenticated;
grant insert (id, username, birthdate, favorite_sports) on public.profiles to authenticated;
grant update (username, favorite_sports, default_post_visibility, avatar_path) on public.profiles to authenticated;

grant select, insert, delete on public.friendships to authenticated;
grant update (status) on public.friendships to authenticated;
grant select, insert, delete on public.blocks to authenticated;
grant select on public.venues to authenticated;
grant select on public.activities to authenticated;
grant select on public.tracks_raw to authenticated;
grant select on public.tracks_public to authenticated;
grant select, delete on public.posts to authenticated;
-- The app picks the post id, because the photos are uploaded to <user>/<post id>/ first.
grant insert (id, activity_id, user_id, photo_back_path, photo_front_path, visibility) on public.posts to authenticated;
-- The owner can change who sees a post later, nothing else.
grant update (visibility) on public.posts to authenticated;
grant select, delete on public.reactions to authenticated;
grant insert (post_id, user_id, emoji) on public.reactions to authenticated;
grant select, delete on public.live_reactions to authenticated;
grant insert (post_id, user_id, photo_path) on public.live_reactions to authenticated;
grant select, delete on public.comments to authenticated;
grant insert (post_id, user_id, text) on public.comments to authenticated;
grant insert (reporter_id, target_type, target_id, reason) on public.reports to authenticated;
-- Own reports, with their outcome but without the moderator.
grant select (id, reporter_id, target_type, target_id, reason, created_at, resolved_at, resolution)
  on public.reports to authenticated;
grant select, insert, delete on public.challenges to authenticated;
grant select, insert, delete on public.challenge_members to authenticated;
grant update (joined_at) on public.challenge_members to authenticated;
-- Everything but the reward code.
grant select (id, name, sponsor_name, sponsor_color, description, metric, sport, goal, starts_on, ends_on,
              reward, reward_terms, created_at)
  on public.sponsored_challenges to authenticated;
grant select, delete on public.sponsored_members to authenticated;
grant insert (challenge_id, user_id) on public.sponsored_members to authenticated;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.friendships enable row level security;
alter table public.blocks enable row level security;
alter table public.venues enable row level security;
alter table public.activities enable row level security;
alter table public.tracks_raw enable row level security;
alter table public.tracks_public enable row level security;
alter table public.posts enable row level security;
alter table public.reactions enable row level security;
alter table public.live_reactions enable row level security;
alter table public.comments enable row level security;
alter table public.reports enable row level security;
-- No policies: only the service role (moderation, SQL Editor) touches it.
alter table public.moderators enable row level security;
alter table public.challenges enable row level security;
alter table public.challenge_members enable row level security;
alter table public.sponsored_challenges enable row level security;
alter table public.sponsored_members enable row level security;

-- profiles
create policy "profiles: self and friends"
  on public.profiles for select to authenticated
  using (private.can_see(id)
         -- the blocker keeps seeing whom they blocked (block list)
         or exists (select 1 from public.blocks b where b.blocker_id = auth.uid() and b.blocked_id = id));
create policy "profiles: create own"
  on public.profiles for insert to authenticated
  with check (id = auth.uid());
create policy "profiles: update own"
  on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- friendships
create policy "friendships: parties see them"
  on public.friendships for select to authenticated
  using (auth.uid() in (requester_id, addressee_id));
create policy "friendships: request as requester"
  on public.friendships for insert to authenticated
  with check (requester_id = auth.uid()
              and status = 'pending'
              and not private.is_blocked_either_way(requester_id, addressee_id));
create policy "friendships: addressee accepts"
  on public.friendships for update to authenticated
  using (addressee_id = auth.uid() and status = 'pending')
  with check (addressee_id = auth.uid() and status = 'accepted');
create policy "friendships: either party removes"
  on public.friendships for delete to authenticated
  using (auth.uid() in (requester_id, addressee_id));

-- blocks
create policy "blocks: own"
  on public.blocks for select to authenticated using (blocker_id = auth.uid());
create policy "blocks: create own"
  on public.blocks for insert to authenticated with check (blocker_id = auth.uid());
create policy "blocks: remove own"
  on public.blocks for delete to authenticated using (blocker_id = auth.uid());

-- venues: public OpenStreetMap data, written by the server
create policy "venues: readable"
  on public.venues for select to authenticated using (true);

-- activities / tracks: own, or through a visible post; write only via the server
create policy "activities: own or through a visible post"
  on public.activities for select to authenticated using (private.can_see_activity(id));
create policy "tracks_raw: owner only"
  on public.tracks_raw for select to authenticated
  using (exists (select 1 from public.activities a where a.id = activity_id and a.user_id = auth.uid()));
create policy "tracks_public: own or through a visible post"
  on public.tracks_public for select to authenticated using (private.can_see_activity(activity_id));

-- posts: per visibility; only for an own, verified activity, within 1 h of verification
create policy "posts: per visibility"
  on public.posts for select to authenticated using (private.post_visible(user_id, visibility));
create policy "posts: create for own verified activity"
  on public.posts for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.activities a
      where a.id = activity_id
        and a.user_id = auth.uid()
        and a.status = 'verified'
        and a.verified_at > now() - interval '1 hour'
    )
    -- Exactly the files the app uploaded for this post (see storage policies).
    and photo_back_path = auth.uid()::text || '/' || id::text || '/back.jpg'
    and photo_front_path = auth.uid()::text || '/' || id::text || '/front.jpg'
  );
create policy "posts: owner changes visibility"
  on public.posts for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "posts: delete own"
  on public.posts for delete to authenticated using (user_id = auth.uid());

-- reactions
create policy "reactions: visible authors on visible posts"
  on public.reactions for select to authenticated
  using (private.can_see(user_id) and private.can_see_post(post_id));
create policy "reactions: owner and friends react"
  on public.reactions for insert to authenticated
  with check (user_id = auth.uid() and private.can_interact_with_post(post_id));
create policy "reactions: remove own"
  on public.reactions for delete to authenticated using (user_id = auth.uid());

-- live reactions: like emojis; the author or the post owner deletes them
create policy "live reactions: visible authors on visible posts"
  on public.live_reactions for select to authenticated
  using (private.can_see(user_id) and private.can_see_post(post_id));
create policy "live reactions: owner and friends react"
  on public.live_reactions for insert to authenticated
  with check (user_id = auth.uid() and private.can_interact_with_post(post_id));
create policy "live reactions: author or post owner deletes"
  on public.live_reactions for delete to authenticated
  using (user_id = auth.uid()
         or exists (select 1 from public.posts p where p.id = post_id and p.user_id = auth.uid()));

-- comments
create policy "comments: visible authors on visible posts"
  on public.comments for select to authenticated
  using (private.can_see(user_id) and private.can_see_post(post_id));
create policy "comments: owner and friends comment"
  on public.comments for insert to authenticated
  with check (user_id = auth.uid() and private.can_interact_with_post(post_id));
create policy "comments: author or post owner deletes"
  on public.comments for delete to authenticated
  using (user_id = auth.uid()
         or exists (select 1 from public.posts p where p.id = post_id and p.user_id = auth.uid()));

-- reports: write own, read own; moderation uses the service role
create policy "reports: create own"
  on public.reports for insert to authenticated with check (reporter_id = auth.uid());
create policy "reports: read own"
  on public.reports for select to authenticated using (reporter_id = auth.uid());

-- challenges: members see them; the creator manages them
create policy "challenges: members and creator"
  on public.challenges for select to authenticated
  using (created_by = auth.uid() or private.is_challenge_member(id));
create policy "challenges: create own, this week or later"
  on public.challenges for insert to authenticated
  with check (created_by = auth.uid()
              and week_start >= date_trunc('week', (now() at time zone 'Europe/Berlin')::date)::date);
create policy "challenges: creator deletes"
  on public.challenges for delete to authenticated using (created_by = auth.uid());

create policy "challenge_members: fellow members"
  on public.challenge_members for select to authenticated
  using (private.is_challenge_member(challenge_id));
create policy "challenge_members: creator joins and invites friends"
  on public.challenge_members for insert to authenticated
  with check (
    exists (select 1 from public.challenges c where c.id = challenge_id and c.created_by = auth.uid())
    and ((user_id = auth.uid() and joined_at is not null)
         or (joined_at is null
             and private.are_friends(auth.uid(), user_id)
             and not private.is_blocked_either_way(auth.uid(), user_id)))
  );
create policy "challenge_members: invitee joins"
  on public.challenge_members for update to authenticated
  using (user_id = auth.uid() and joined_at is null)
  with check (user_id = auth.uid() and joined_at is not null);
create policy "challenge_members: leave or creator removes"
  on public.challenge_members for delete to authenticated
  using (user_id = auth.uid()
         or exists (select 1 from public.challenges c where c.id = challenge_id and c.created_by = auth.uid()));

-- sponsored challenges: everyone with a profile sees them; only the service role writes
create policy "sponsored_challenges: everyone with a profile"
  on public.sponsored_challenges for select to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid()));
create policy "sponsored_members: own rows"
  on public.sponsored_members for select to authenticated using (user_id = auth.uid());
create policy "sponsored_members: join until the end"
  on public.sponsored_members for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.profiles where id = auth.uid())
    and exists (select 1 from public.sponsored_challenges c
                where c.id = challenge_id and c.ends_on >= (now() at time zone 'Europe/Berlin')::date)
  );
create policy "sponsored_members: leave"
  on public.sponsored_members for delete to authenticated using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Storage: private bucket "proofs", path = <user_id>/<post_id>/<back|front>.jpg
-- Signed URLs are only issued to users who may see the post.
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('proofs', 'proofs', false, 5242880, array['image/jpeg'])
on conflict (id) do nothing;

-- Only <own id>/<post id>/back.jpg or front.jpg, and only with a finished profile.
create policy "proofs: upload own folder"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'proofs'
    and name ~ ('^' || auth.uid()::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/(back|front)\.jpg$')
    and exists (select 1 from public.profiles p where p.id = auth.uid())
  );
create policy "proofs: read own and visible posts"
  on storage.objects for select to authenticated
  using (bucket_id = 'proofs' and private.can_see_photo(name));
create policy "proofs: delete own"
  on storage.objects for delete to authenticated
  using (bucket_id = 'proofs' and (storage.foldername(name))[1] = auth.uid()::text);

-- Private bucket "avatars", path = <user_id>/<uuid>.jpg. Profile pictures
-- follow the profile: me and friends, never strangers (private profiles).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 1048576, array['image/jpeg'])
on conflict (id) do nothing;

create policy "avatars: upload own folder"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'avatars'
    and name ~ ('^' || auth.uid()::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$')
    and exists (select 1 from public.profiles p where p.id = auth.uid())
  );
create policy "avatars: read own and friends"
  on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and private.can_see_avatar(name));
create policy "avatars: delete own"
  on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- Private bucket "reactions", path = <reactor>/<post_id>/<uuid>.jpg: live
-- reaction selfies, visible like the reaction row.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('reactions', 'reactions', false, 1048576, array['image/jpeg'])
on conflict (id) do nothing;

create policy "reactions: upload own folder"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'reactions'
    and name ~ ('^' || auth.uid()::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$')
    and exists (select 1 from public.profiles p where p.id = auth.uid())
  );
create policy "reactions: read visible"
  on storage.objects for select to authenticated
  using (bucket_id = 'reactions' and private.can_see_live_reaction(name));
-- The reactor, or the owner of the post (removing a reaction on their proof).
create policy "reactions: delete own or on own post"
  on storage.objects for delete to authenticated
  using (bucket_id = 'reactions'
         and ((storage.foldername(name))[1] = auth.uid()::text
              or exists (select 1 from public.posts p
                         where p.id::text = (storage.foldername(name))[2] and p.user_id = auth.uid())));

-- ---------------------------------------------------------------------------
-- Realtime: new posts reach whoever may see them (the posts policy decides);
-- the app keeps only friends' posts for the feed.
-- ---------------------------------------------------------------------------

alter publication supabase_realtime add table public.posts;

-- ---------------------------------------------------------------------------
-- Scheduled jobs (pg_cron, times in UTC). All of them are idempotent.
-- ---------------------------------------------------------------------------

create extension if not exists pg_cron with schema pg_catalog;

-- Raw GPS lives 7 days.
select cron.schedule('purge-expired-tracks', '7 * * * *', 'select public.purge_expired_tracks()');
-- Hourly, so the reset lands shortly after midnight Berlin time in summer and winter.
select cron.schedule('reset-broken-streaks', '3 * * * *', 'select public.reset_broken_streaks()');
select cron.schedule('purge-abandoned-signups', '13 4 * * *', 'select public.purge_abandoned_signups()');
