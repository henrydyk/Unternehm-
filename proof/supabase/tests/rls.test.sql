-- RLS tests against the local Supabase stack. Run with: npm run test:db
-- Users: lena, jonas (friend), sophie (pending request only), can (friend of sophie).
\set ON_ERROR_STOP on

-- ---------------------------------------------------------------- fixtures (as superuser)
insert into auth.users (id) values
  ('00000000-0000-4000-8000-000000000001'), -- lena
  ('00000000-0000-4000-8000-000000000002'), -- jonas
  ('00000000-0000-4000-8000-000000000004'), -- can
  ('00000000-0000-4000-8000-000000000005'); -- sophie

insert into public.profiles (id, username, birthdate, favorite_sports) values
  ('00000000-0000-4000-8000-000000000001', 'lena.laeuft', '2003-04-12', '{run}'),
  ('00000000-0000-4000-8000-000000000002', 'jonas_rad', '2001-09-03', '{ride}'),
  ('00000000-0000-4000-8000-000000000004', 'can.kickt', '2007-06-30', '{team}'),
  ('00000000-0000-4000-8000-000000000005', 'sophie.moves', '2001-12-24', '{run,gym}');

insert into public.friendships (requester_id, addressee_id, status) values
  ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002', 'accepted'),
  ('00000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-000000000001', 'accepted'),
  ('00000000-0000-4000-8000-000000000005', '00000000-0000-4000-8000-000000000004', 'accepted'),
  ('00000000-0000-4000-8000-000000000005', '00000000-0000-4000-8000-000000000001', 'pending');

insert into public.activities (id, user_id, sport, source, started_at, ended_at, duration_s, distance_m, status, verified_at) values
  ('00000000-0000-4000-8001-000000000001', '00000000-0000-4000-8000-000000000001', 'run', 'gps', now() - interval '2 hours', now() - interval '80 minutes', 2400, 8000, 'verified', now() - interval '79 minutes'),
  ('00000000-0000-4000-8001-000000000002', '00000000-0000-4000-8000-000000000002', 'ride', 'gps', now() - interval '3 hours', now() - interval '2 hours', 3600, 30000, 'verified', now() - interval '119 minutes'),
  ('00000000-0000-4000-8001-000000000004', '00000000-0000-4000-8000-000000000004', 'team', 'checkin', now() - interval '5 hours', now() - interval '4 hours', 3600, null, 'verified', now() - interval '239 minutes'),
  ('00000000-0000-4000-8001-000000000005', '00000000-0000-4000-8000-000000000005', 'run', 'gps', now() - interval '5 hours', now() - interval '4 hours', 3600, 9000, 'verified', now() - interval '239 minutes'),
  -- fresh, verified, not yet posted (Lena)
  ('00000000-0000-4000-8001-000000000011', '00000000-0000-4000-8000-000000000001', 'run', 'gps', now() - interval '40 minutes', now() - interval '10 minutes', 1800, 5000, 'verified', now() - interval '9 minutes'),
  -- rejected (Lena)
  ('00000000-0000-4000-8001-000000000012', '00000000-0000-4000-8000-000000000001', 'run', 'gps', now() - interval '40 minutes', now() - interval '10 minutes', 1800, 5000, 'rejected', null),
  -- fresh, verified, not yet posted (Can)
  ('00000000-0000-4000-8001-000000000013', '00000000-0000-4000-8000-000000000004', 'team', 'checkin', now() - interval '60 minutes', now() - interval '5 minutes', 3300, null, 'verified', now() - interval '4 minutes');

insert into public.tracks_raw (activity_id, points) values
  ('00000000-0000-4000-8001-000000000001', '[{"lat":52.47,"lng":13.40,"ts":1,"accuracy":5,"speed":3,"mocked":false}]');
insert into public.tracks_public (activity_id, polyline) values
  ('00000000-0000-4000-8001-000000000001', '[{"lat":52.47,"lng":13.40}]');

insert into public.posts (id, activity_id, user_id, photo_back_path, photo_front_path) values
  ('00000000-0000-4000-8002-000000000001', '00000000-0000-4000-8001-000000000001', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001/00000000-0000-4000-8002-000000000001/back.jpg', '00000000-0000-4000-8000-000000000001/00000000-0000-4000-8002-000000000001/front.jpg'),
  ('00000000-0000-4000-8002-000000000002', '00000000-0000-4000-8001-000000000002', '00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000002/00000000-0000-4000-8002-000000000002/back.jpg', '00000000-0000-4000-8000-000000000002/00000000-0000-4000-8002-000000000002/front.jpg'),
  ('00000000-0000-4000-8002-000000000004', '00000000-0000-4000-8001-000000000004', '00000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-000000000004/00000000-0000-4000-8002-000000000004/back.jpg', '00000000-0000-4000-8000-000000000004/00000000-0000-4000-8002-000000000004/front.jpg'),
  ('00000000-0000-4000-8002-000000000005', '00000000-0000-4000-8001-000000000005', '00000000-0000-4000-8000-000000000005', '00000000-0000-4000-8000-000000000005/00000000-0000-4000-8002-000000000005/back.jpg', '00000000-0000-4000-8000-000000000005/00000000-0000-4000-8002-000000000005/front.jpg');

-- Sophie (friend of Can, not of Lena) comments and reacts on Can's post.
insert into public.comments (post_id, user_id, text) values
  ('00000000-0000-4000-8002-000000000004', '00000000-0000-4000-8000-000000000005', 'stark'),
  ('00000000-0000-4000-8002-000000000004', '00000000-0000-4000-8000-000000000001', 'wer hat gewonnen?');
insert into public.reactions (post_id, user_id, emoji) values
  ('00000000-0000-4000-8002-000000000004', '00000000-0000-4000-8000-000000000005', '👏'),
  ('00000000-0000-4000-8002-000000000004', '00000000-0000-4000-8000-000000000001', '🔥');

insert into storage.objects (bucket_id, name) values
  ('proofs', '00000000-0000-4000-8000-000000000002/00000000-0000-4000-8002-000000000002/back.jpg'),
  ('proofs', '00000000-0000-4000-8000-000000000005/00000000-0000-4000-8002-000000000005/back.jpg');

-- Small assertion helper.
create function pg_temp.check(ok boolean, msg text) returns void language plpgsql as $$
begin
  if ok is distinct from true then raise exception 'FAILED: %', msg; end if;
  raise notice 'ok - %', msg;
end $$;
grant execute on function pg_temp.check(boolean, text) to authenticated, anon;

-- ---------------------------------------------------------------- as Lena
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000001', false);

select pg_temp.check((select count(*) from public.posts) = 3, 'Lena sees her own + 2 friends'' posts');
select pg_temp.check(not exists (select 1 from public.posts where user_id = '00000000-0000-4000-8000-000000000005'), 'Lena does not see Sophie (pending request only)');
select pg_temp.check((select count(*) from public.profiles) = 3, 'Lena sees exactly 3 profiles (self + 2 friends)');
select pg_temp.check((select count(*) from public.comments) = 1, 'Lena sees her own comment but not Sophie''s on Can''s post');
select pg_temp.check((select count(*) from public.reactions) = 1, 'Lena sees only reactions of people she may see');
select pg_temp.check((select count(*) from public.tracks_raw) = 1, 'Lena reads her own raw GPS');
select pg_temp.check((select count(*) from storage.objects) = 1, 'Lena may open Jonas'' photo but not Sophie''s');
select pg_temp.check((select count(*) from public.friend_requests()) = 1, 'Lena sees one incoming friend request');
select pg_temp.check((select direction from public.friend_requests()) = 'incoming', 'request direction is incoming');
select pg_temp.check((select count(*) from public.find_user_by_username('  SOPHIE.moves ')) = 1, 'exact username search finds Sophie');

do $$ begin
  perform birthdate from public.profiles limit 1;
  raise exception 'FAILED: birthdate must not be readable';
exception when insufficient_privilege then raise notice 'ok - birthdate is not readable via the API';
end $$;

do $$ begin
  update public.profiles set streak_current = 999 where id = auth.uid();
  raise exception 'FAILED: streak must not be writable';
exception when insufficient_privilege then raise notice 'ok - streak counters are server-managed';
end $$;

do $$ begin
  insert into public.activities (user_id, sport, source, started_at, ended_at, duration_s, status, verified_at)
  values (auth.uid(), 'run', 'gps', now(), now(), 1, 'verified', now());
  raise exception 'FAILED: clients must not create activities';
exception when insufficient_privilege then raise notice 'ok - clients cannot fake activities';
end $$;

do $$ begin
  insert into public.posts (activity_id, user_id, photo_back_path, photo_front_path)
  values ('00000000-0000-4000-8001-000000000012', auth.uid(), auth.uid() || '/x/back.jpg', auth.uid() || '/x/front.jpg');
  raise exception 'FAILED: post on rejected activity';
exception when insufficient_privilege then raise notice 'ok - no post for a rejected activity';
end $$;

do $$ begin
  insert into public.posts (activity_id, user_id, photo_back_path, photo_front_path)
  values ('00000000-0000-4000-8001-000000000002', auth.uid(), auth.uid() || '/x/back.jpg', auth.uid() || '/x/front.jpg');
  raise exception 'FAILED: post on someone else''s activity';
exception when insufficient_privilege then raise notice 'ok - no post for someone else''s activity';
end $$;

do $$ begin
  insert into public.posts (id, activity_id, user_id, photo_back_path, photo_front_path)
  values ('00000000-0000-4000-8002-000000000011', '00000000-0000-4000-8001-000000000011', auth.uid(),
          auth.uid() || '/00000000-0000-4000-8002-000000000002/back.jpg', auth.uid() || '/00000000-0000-4000-8002-000000000011/front.jpg');
  raise exception 'FAILED: post pointing at photos of another post';
exception when insufficient_privilege then raise notice 'ok - a post shows only its own photos';
end $$;

-- Photos: only <own id>/<post id>/back|front.jpg.
insert into storage.objects (bucket_id, name)
values ('proofs', auth.uid() || '/00000000-0000-4000-8002-000000000011/back.jpg'),
       ('proofs', auth.uid() || '/00000000-0000-4000-8002-000000000011/front.jpg');
select pg_temp.check(true, 'Lena uploads both photos of her post');
do $$
declare
  bad text;
begin
  foreach bad in array array[
    '00000000-0000-4000-8000-000000000002/00000000-0000-4000-8002-000000000011/back.jpg',
    auth.uid() || '/p11/back.jpg',
    auth.uid() || '/00000000-0000-4000-8002-000000000011/selfie.png',
    auth.uid() || '/00000000-0000-4000-8002-000000000011/x/back.jpg'
  ] loop
    begin
      insert into storage.objects (bucket_id, name) values ('proofs', bad);
      raise exception 'FAILED: upload to %', bad;
    exception when insufficient_privilege then null;
    end;
  end loop;
  raise notice 'ok - uploads only into the own post folder, only back.jpg/front.jpg';
end $$;

-- Valid post: own, verified 9 minutes ago, its own photos -> streak updates.
insert into public.posts (id, activity_id, user_id, photo_back_path, photo_front_path)
values ('00000000-0000-4000-8002-000000000011', '00000000-0000-4000-8001-000000000011', auth.uid(),
        auth.uid() || '/00000000-0000-4000-8002-000000000011/back.jpg', auth.uid() || '/00000000-0000-4000-8002-000000000011/front.jpg');
select pg_temp.check((select streak_current from public.profiles where id = auth.uid()) = 1, 'posting starts the streak');
select pg_temp.check((select records from public.posts where id = '00000000-0000-4000-8002-000000000011') = '{}', 'a shorter run sets no record');
do $$ begin
  insert into public.posts (activity_id, user_id, photo_back_path, photo_front_path, records)
  values ('00000000-0000-4000-8001-000000000012', auth.uid(), 'x', 'y', '{longest_run}');
  raise exception 'FAILED: the app wrote personal bests';
exception when insufficient_privilege then raise notice 'ok - the app cannot write personal bests';
end $$;
do $$ begin
  update public.posts set records = '{longest_run}' where id = '00000000-0000-4000-8002-000000000011';
  raise exception 'FAILED: the app changed personal bests';
exception when insufficient_privilege then raise notice 'ok - the app cannot change personal bests';
end $$;

do $$ begin
  insert into public.posts (id, activity_id, user_id, photo_back_path, photo_front_path)
  values ('00000000-0000-4000-8002-000000000012', '00000000-0000-4000-8001-000000000011', auth.uid(),
          auth.uid() || '/00000000-0000-4000-8002-000000000012/back.jpg', auth.uid() || '/00000000-0000-4000-8002-000000000012/front.jpg');
  raise exception 'FAILED: second post for the same activity';
exception when unique_violation then raise notice 'ok - exactly one post per activity';
end $$;

-- Reactions and comments on a friend's post; reports stay with the reporter.
insert into public.reactions (post_id, user_id, emoji) values ('00000000-0000-4000-8002-000000000002', auth.uid(), '💪');
select pg_temp.check((select count(*) from public.reactions where post_id = '00000000-0000-4000-8002-000000000002') = 1, 'Lena reacts on Jonas'' post');

do $$ begin
  insert into public.reactions (post_id, user_id, emoji) values ('00000000-0000-4000-8002-000000000002', auth.uid(), 'lol');
  raise exception 'FAILED: reaction outside the emoji set';
exception when check_violation then raise notice 'ok - only the four reaction emojis';
end $$;

do $$ begin
  insert into public.reactions (post_id, user_id, emoji) values ('00000000-0000-4000-8002-000000000005', auth.uid(), '🔥');
  raise exception 'FAILED: reaction on a post Lena may not see';
exception when insufficient_privilege then raise notice 'ok - no reactions on posts of non-friends';
end $$;

do $$ begin
  insert into public.comments (post_id, user_id, text) values ('00000000-0000-4000-8002-000000000002', auth.uid(), E' \n ');
  raise exception 'FAILED: whitespace-only comment';
exception when check_violation then raise notice 'ok - no empty comments';
end $$;

do $$ begin
  insert into public.comments (post_id, user_id, text) values ('00000000-0000-4000-8002-000000000005', auth.uid(), 'hi');
  raise exception 'FAILED: comment on a post Lena may not see';
exception when insufficient_privilege then raise notice 'ok - no comments on posts of non-friends';
end $$;

insert into public.reports (reporter_id, target_type, target_id, reason)
values (auth.uid(), 'post', '00000000-0000-4000-8002-000000000004', 'spam');
select pg_temp.check((select count(*) from public.reports) = 1, 'Lena reads her own report');

-- Block Jonas: friendship ends, content disappears both ways.
insert into public.blocks (blocker_id, blocked_id) values (auth.uid(), '00000000-0000-4000-8000-000000000002');
select pg_temp.check(not exists (select 1 from public.posts where user_id = '00000000-0000-4000-8000-000000000002'), 'after blocking, Jonas'' posts are gone for Lena');
select pg_temp.check(exists (select 1 from public.profiles where id = '00000000-0000-4000-8000-000000000002'), 'Lena still sees Jonas in her block list');

-- ---------------------------------------------------------------- as Jonas
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000002', false);
select pg_temp.check(not exists (select 1 from public.posts where user_id = '00000000-0000-4000-8000-000000000001'), 'blocked Jonas no longer sees Lena');
select pg_temp.check((select count(*) from public.tracks_raw) = 0, 'Jonas never sees Lena''s raw GPS');
select pg_temp.check((select count(*) from public.reports) = 0, 'reports are private to the reporter');
select pg_temp.check((select count(*) from public.find_user_by_username('lena.laeuft')) = 0, 'search hides users who blocked you');

do $$ begin
  insert into public.friendships (requester_id, addressee_id) values (auth.uid(), '00000000-0000-4000-8000-000000000001');
  raise exception 'FAILED: friend request despite block';
exception when insufficient_privilege then raise notice 'ok - no friend request while blocked';
end $$;

-- ---------------------------------------------------------------- comment deletion
-- Can owns post 4: he may delete Lena's comment there; Sophie may not delete Can's.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000004', false);
insert into public.comments (post_id, user_id, text) values ('00000000-0000-4000-8002-000000000004', auth.uid(), 'wir natürlich');
select pg_temp.check((select count(*) from public.comments where post_id = '00000000-0000-4000-8002-000000000004') = 3, 'Can sees all comments on his post');
with d as (delete from public.comments where user_id = '00000000-0000-4000-8000-000000000001' returning 1)
select pg_temp.check((select count(*) from d) = 1, 'the post owner deletes a friend''s comment on his post');

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000005', false);
with d as (delete from public.comments where user_id = '00000000-0000-4000-8000-000000000004' returning 1)
select pg_temp.check((select count(*) from d) = 0, 'nobody else deletes someone''s comment');

-- ---------------------------------------------------------------- friend requests
-- Jonas (2) and Can (4) have no relation yet.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000002', false);
do $$ begin
  insert into public.friendships (requester_id, addressee_id) values ('00000000-0000-4000-8000-000000000004', auth.uid());
  raise exception 'FAILED: request in someone else''s name';
exception when insufficient_privilege then raise notice 'ok - nobody sends a request in someone else''s name';
end $$;
do $$ begin
  insert into public.friendships (requester_id, addressee_id, status) values (auth.uid(), '00000000-0000-4000-8000-000000000004', 'accepted');
  raise exception 'FAILED: friendship accepted without the other side';
exception when insufficient_privilege then raise notice 'ok - a new request is always pending';
end $$;
insert into public.friendships (requester_id, addressee_id) values (auth.uid(), '00000000-0000-4000-8000-000000000004');
select pg_temp.check((select direction from public.friend_requests() where user_id = '00000000-0000-4000-8000-000000000004') = 'outgoing', 'Jonas sees his outgoing request');
with u as (update public.friendships set status = 'accepted' where requester_id = auth.uid() returning 1)
select pg_temp.check((select count(*) from u) = 0, 'the requester cannot accept his own request');

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000004', false);
select pg_temp.check((select count(*) from public.posts where user_id = '00000000-0000-4000-8000-000000000002') = 0, 'a pending request shows no posts');
do $$ begin
  insert into public.friendships (requester_id, addressee_id) values (auth.uid(), '00000000-0000-4000-8000-000000000002');
  raise exception 'FAILED: second relationship for the same pair';
exception when unique_violation then raise notice 'ok - one relationship per pair, whoever asked first';
end $$;
select pg_temp.check((select username from public.friend_requests() where direction = 'incoming') = 'jonas_rad', 'Can sees the incoming request with the username only');
with u as (update public.friendships set status = 'accepted' where requester_id = '00000000-0000-4000-8000-000000000002' and addressee_id = auth.uid() returning 1)
select pg_temp.check((select count(*) from u) = 1, 'the addressee accepts');
select pg_temp.check((select count(*) from public.posts where user_id = '00000000-0000-4000-8000-000000000002') = 1, 'after accepting, Can sees Jonas'' post');

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000002', false);
with d as (delete from public.friendships where '00000000-0000-4000-8000-000000000004' in (requester_id, addressee_id) returning 1)
select pg_temp.check((select count(*) from d) = 1, 'either side ends the friendship');
select pg_temp.check((select count(*) from public.posts where user_id = '00000000-0000-4000-8000-000000000004') = 0, 'after ending it, the posts are gone');

-- Lena declines Sophie's open request.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000001', false);
with d as (delete from public.friendships where requester_id = '00000000-0000-4000-8000-000000000005' and addressee_id = auth.uid() returning 1)
select pg_temp.check((select count(*) from d) = 1, 'the addressee declines a request');
select pg_temp.check((select count(*) from public.friend_requests()) = 0, 'no open requests left for Lena');

-- ---------------------------------------------------------------- challenges
-- Lena (1) and Can (4) are friends; Sophie (5) is Can's friend, not Lena's.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000001', false);
do $$ begin
  insert into public.challenges (name, metric, week_start, week_end, created_by)
  values ('Zu spät', 'proofs', date_trunc('week', (now() at time zone 'Europe/Berlin')::date)::date - 7,
          date_trunc('week', (now() at time zone 'Europe/Berlin')::date)::date - 1, auth.uid());
  raise exception 'FAILED: challenge for a past week';
exception when insufficient_privilege then raise notice 'ok - no challenges for past weeks';
end $$;
do $$ begin
  insert into public.challenges (name, metric, week_start, week_end, created_by)
  values ('Dienstag', 'proofs', date_trunc('week', (now() at time zone 'Europe/Berlin')::date)::date + 8,
          date_trunc('week', (now() at time zone 'Europe/Berlin')::date)::date + 14, auth.uid());
  raise exception 'FAILED: week starting on a Tuesday';
exception when check_violation then raise notice 'ok - a challenge week starts on Monday';
end $$;
insert into public.challenges (id, name, metric, week_start, week_end, created_by)
values ('00000000-0000-4000-8004-000000000001', 'Proof-Woche', 'proofs',
        date_trunc('week', (now() at time zone 'Europe/Berlin')::date)::date,
        date_trunc('week', (now() at time zone 'Europe/Berlin')::date)::date + 6, auth.uid());
insert into public.challenge_members (challenge_id, user_id, joined_at)
values ('00000000-0000-4000-8004-000000000001', auth.uid(), now());
do $$ begin
  insert into public.challenge_members (challenge_id, user_id, joined_at)
  values ('00000000-0000-4000-8004-000000000001', '00000000-0000-4000-8000-000000000004', now());
  raise exception 'FAILED: friend joined without accepting';
exception when insufficient_privilege then raise notice 'ok - friends are invited, they join themselves';
end $$;
do $$ begin
  insert into public.challenge_members (challenge_id, user_id)
  values ('00000000-0000-4000-8004-000000000001', '00000000-0000-4000-8000-000000000005');
  raise exception 'FAILED: invited a non-friend';
exception when insufficient_privilege then raise notice 'ok - only friends can be invited';
end $$;
insert into public.challenge_members (challenge_id, user_id)
values ('00000000-0000-4000-8004-000000000001', '00000000-0000-4000-8000-000000000004');
select pg_temp.check((select count(*) from public.challenge_leaderboard('00000000-0000-4000-8004-000000000001')) = 1,
  'the leaderboard lists only joined members');

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000004', false);
select pg_temp.check((select count(*) from public.challenges) = 1, 'an invited friend sees the challenge');
select pg_temp.check((select count(*) from public.challenge_leaderboard('00000000-0000-4000-8004-000000000001')) = 0,
  'no scores before joining');
with u as (update public.challenge_members set joined_at = now() where user_id <> auth.uid() returning 1)
select pg_temp.check((select count(*) from u) = 0, 'nobody joins in someone else''s name');
with u as (update public.challenge_members set joined_at = now() where user_id = auth.uid() returning 1)
select pg_temp.check((select count(*) from u) = 1, 'the invited friend joins');
select pg_temp.check((select value from public.challenge_leaderboard('00000000-0000-4000-8004-000000000001')
                      where username = 'can.kickt') = 1, 'Can''s proof this week counts 1');
select pg_temp.check((select value from public.challenge_leaderboard('00000000-0000-4000-8004-000000000001')
                      where username = 'lena.laeuft') = 2, 'Lena''s two proofs count 2');
reset role;
update public.challenges set metric = 'days' where id = '00000000-0000-4000-8004-000000000001';
set role authenticated;
select pg_temp.check((select value from public.challenge_leaderboard('00000000-0000-4000-8004-000000000001')
                      where username = 'lena.laeuft') = 1, 'active days: Lena''s two proofs today count as one day');

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000005', false);
select pg_temp.check((select count(*) from public.challenges) = 0, 'outsiders do not see the challenge');
select pg_temp.check((select count(*) from public.challenge_leaderboard('00000000-0000-4000-8004-000000000001')) = 0,
  'outsiders get no leaderboard');

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000004', false);
with d as (delete from public.challenges returning 1)
select pg_temp.check((select count(*) from d) = 0, 'only the creator deletes a challenge');
with d as (delete from public.challenge_members where user_id = auth.uid() returning 1)
select pg_temp.check((select count(*) from d) = 1, 'a member leaves');

-- ---------------------------------------------------------------- under 16 and anon
reset role;
insert into auth.users (id) values ('00000000-0000-4000-8000-000000000099');
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000099', false);
do $$ begin
  insert into public.profiles (id, username, birthdate)
  values (auth.uid(), 'kid', (now() at time zone 'Europe/Berlin')::date - interval '16 years' + interval '1 day');
  raise exception 'FAILED: under-16 profile created';
exception when check_violation then raise notice 'ok - under-16 sign-up is refused by the database';
end $$;
-- Turning 16 today is enough. Rolled back, so user 99 stays without a profile below.
do $$ begin
  insert into public.profiles (id, username, birthdate)
  values (auth.uid(), 'teen', (now() at time zone 'Europe/Berlin')::date - interval '16 years');
  raise exception 'rollback';
exception when raise_exception then raise notice 'ok - a 16-year-old can sign up';
end $$;
do $$ begin
  insert into storage.objects (bucket_id, name)
  values ('proofs', auth.uid() || '/00000000-0000-4000-8002-000000000099/back.jpg');
  raise exception 'FAILED: upload without a profile';
exception when insufficient_privilege then raise notice 'ok - no uploads before onboarding is finished';
end $$;

reset role;
set role anon;
do $$ begin
  perform 1 from public.posts limit 1;
  raise exception 'FAILED: anon can read posts';
exception when insufficient_privilege then raise notice 'ok - anonymous users read nothing';
end $$;
reset role;

-- ---------------------------------------------------------------- nightly streak reset (as superuser, like pg_cron)
update public.profiles set streak_current = 5, streak_best = 9,
  last_proof_date = (now() at time zone 'Europe/Berlin')::date - 2
  where username = 'sophie.moves';
update public.profiles set streak_current = 3, last_proof_date = (now() at time zone 'Europe/Berlin')::date - 1
  where username = 'can.kickt';
select pg_temp.check(public.reset_broken_streaks() = 1, 'the nightly reset ends exactly one broken streak');
select pg_temp.check((select streak_current = 0 and streak_best = 9 from public.profiles where username = 'sophie.moves'),
  'a day without proof sets the streak to 0 and keeps the best');
select pg_temp.check((select streak_current from public.profiles where username = 'can.kickt') = 3,
  'a proof yesterday keeps the streak alive today');
select pg_temp.check((select streak_current from public.profiles where username = 'lena.laeuft') >= 1,
  'a proof today keeps the streak');
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000002', false);
do $$ begin
  perform public.reset_broken_streaks();
  raise exception 'FAILED: app users can run the streak reset';
exception when insufficient_privilege then raise notice 'ok - only the server runs the streak reset';
end $$;
reset role;

-- ---------------------------------------------------------------- step 5: onboarding, own profile, challenge RPC
-- Earlier sections ended Lena's friendship with Jonas; make them friends again.
delete from public.blocks where '00000000-0000-4000-8000-000000000001' in (blocker_id, blocked_id) and '00000000-0000-4000-8000-000000000002' in (blocker_id, blocked_id);
delete from public.friendships where '00000000-0000-4000-8000-000000000001' in (requester_id, addressee_id) and '00000000-0000-4000-8000-000000000002' in (requester_id, addressee_id);
insert into public.friendships (requester_id, addressee_id, status) values ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002', 'accepted');
set role anon;
select pg_temp.check(public.username_available(' Neu.Name '), 'anon can check that a username is free');
select pg_temp.check(not public.username_available('lena.laeuft'), 'a taken username is not available');
select pg_temp.check(not public.username_available('x'), 'an invalid username is not available');
reset role;

set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000001', false);
select pg_temp.check((select birthdate from public.my_profile()) = '2003-04-12', 'my_profile returns the own birthdate');
select pg_temp.check((select count(*) from public.my_profile()) = 1, 'my_profile returns only the own row');
do $$ declare v uuid; begin
  v := public.create_challenge('  RPC-Woche ', 'distance',
         date_trunc('week', (now() at time zone 'Europe/Berlin')::date)::date,
         array['00000000-0000-4000-8000-000000000002'::uuid, '00000000-0000-4000-8000-000000000002'::uuid, auth.uid()]);
  perform pg_temp.check((select name from public.challenges where id = v) = 'RPC-Woche', 'create_challenge stores the trimmed name');
  perform pg_temp.check((select count(*) from public.challenge_members where challenge_id = v) = 2,
    'create_challenge: creator joined plus one deduplicated invite');
  perform pg_temp.check((select joined_at is null from public.challenge_members where challenge_id = v and user_id = '00000000-0000-4000-8000-000000000002'),
    'create_challenge: the friend is only invited');
end $$;
do $$ begin
  perform public.create_challenge('Fremd', 'proofs', date_trunc('week', (now() at time zone 'Europe/Berlin')::date)::date,
    array['00000000-0000-4000-8000-000000000005'::uuid]);
  raise exception 'FAILED: a non-friend was invited';
exception when insufficient_privilege then
  perform pg_temp.check(not exists (select 1 from public.challenges where name = 'Fremd'),
    'inviting a non-friend rolls the whole challenge back');
end $$;
do $$ begin
  perform public.create_challenge('Allein', 'proofs', date_trunc('week', (now() at time zone 'Europe/Berlin')::date)::date, '{}');
  raise exception 'FAILED: challenge without invites';
exception when check_violation then raise notice 'ok - a challenge needs at least one invited friend';
end $$;
do $$ begin
  perform public.purge_reports_about_user(auth.uid());
  raise exception 'FAILED: app users can purge reports';
exception when insufficient_privilege then raise notice 'ok - only the server purges reports';
end $$;
do $$ begin
  perform public.purge_abandoned_signups();
  raise exception 'FAILED: app users can delete sign-ups';
exception when insufficient_privilege then raise notice 'ok - only the server deletes abandoned sign-ups';
end $$;
reset role;

-- ---------------------------------------------------------------- post visibility
-- Now: Lena–Jonas and Lena–Can are friends, Sophie–Can too; Sophie and Lena are strangers.
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000001', false);
select pg_temp.check((select visibility from public.posts where id = '00000000-0000-4000-8002-000000000011') = 'friends',
  'a post without a visibility is for friends');
select pg_temp.check((select default_post_visibility from public.my_profile()) = 'friends', 'new accounts preselect friends');
update public.profiles set default_post_visibility = 'public' where id = auth.uid();
select pg_temp.check((select default_post_visibility from public.my_profile()) = 'public', 'the owner changes the default');
do $$ begin
  perform default_post_visibility from public.profiles limit 1;
  raise exception 'FAILED: default visibility readable via the API';
exception when insufficient_privilege then raise notice 'ok - the default visibility is private to the owner';
end $$;

-- Sophie makes her run public; she may not touch anything else, nor others' posts.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000005', false);
with u as (update public.posts set visibility = 'public' where id = '00000000-0000-4000-8002-000000000005' returning 1)
select pg_temp.check((select count(*) from u) = 1, 'the owner makes a post public');
do $$ begin
  update public.posts set photo_back_path = 'x' where id = '00000000-0000-4000-8002-000000000005';
  raise exception 'FAILED: post photos changed after posting';
exception when insufficient_privilege then raise notice 'ok - only the visibility of a post can change';
end $$;
with u as (update public.posts set visibility = 'private' where id = '00000000-0000-4000-8002-000000000004' returning 1)
select pg_temp.check((select count(*) from u) = 0, 'nobody changes the visibility of someone else''s post');

-- Lena, a stranger, sees the public post, its activity and photo, but not the profile.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000001', false);
select pg_temp.check(exists (select 1 from public.posts where id = '00000000-0000-4000-8002-000000000005'), 'strangers see a public post');
select pg_temp.check(exists (select 1 from public.activities where id = '00000000-0000-4000-8001-000000000005'), 'strangers see the activity of a public post');
select pg_temp.check(exists (select 1 from storage.objects where name like '00000000-0000-4000-8000-000000000005/%'), 'strangers open the photo of a public post');
select pg_temp.check(not exists (select 1 from public.profiles where id = '00000000-0000-4000-8000-000000000005'), 'the profile of a stranger stays hidden');
select pg_temp.check((select username from public.find_user_by_id('00000000-0000-4000-8000-000000000005')) = 'sophie.moves', 'find_user_by_id returns the name only');
select pg_temp.check(not exists (select 1 from public.feed_posts() where user_id = '00000000-0000-4000-8000-000000000005'), 'public posts of strangers are not in the feed');
select pg_temp.check(exists (select 1 from public.feed_posts() where user_id = '00000000-0000-4000-8000-000000000002'), 'friends'' posts are in the feed');
select pg_temp.check(exists (select 1 from public.discover_posts() where id = '00000000-0000-4000-8002-000000000005'), 'public posts of strangers are in discover');
select pg_temp.check(not exists (select 1 from public.discover_posts() where visibility <> 'public'), 'discover has public posts only');
select pg_temp.check(not exists (select 1 from public.discover_posts() where user_id = auth.uid()), 'discover leaves out my own posts');
do $$ begin
  insert into public.reactions (post_id, user_id, emoji) values ('00000000-0000-4000-8002-000000000005', auth.uid(), '🔥');
  raise exception 'FAILED: stranger reacted on a public post';
exception when insufficient_privilege then raise notice 'ok - strangers do not react on public posts';
end $$;
do $$ begin
  insert into public.comments (post_id, user_id, text) values ('00000000-0000-4000-8002-000000000005', auth.uid(), 'hi');
  raise exception 'FAILED: stranger commented on a public post';
exception when insufficient_privilege then raise notice 'ok - strangers do not comment on public posts';
end $$;

-- A block hides public posts both ways.
insert into public.blocks (blocker_id, blocked_id) values (auth.uid(), '00000000-0000-4000-8000-000000000005');
select pg_temp.check(not exists (select 1 from public.posts where id = '00000000-0000-4000-8002-000000000005'), 'blocking hides a public post');
select pg_temp.check(not exists (select 1 from storage.objects where name like '00000000-0000-4000-8000-000000000005/%'), 'blocking hides its photo');
select pg_temp.check(not exists (select 1 from public.discover_posts() where user_id = '00000000-0000-4000-8000-000000000005'), 'blocking removes the posts from discover');
delete from public.blocks where blocker_id = auth.uid() and blocked_id = '00000000-0000-4000-8000-000000000005';

-- Lena makes her new post private: Jonas, a friend, loses post, activity and photos.
with u as (update public.posts set visibility = 'private' where id = '00000000-0000-4000-8002-000000000011' returning 1)
select pg_temp.check((select count(*) from u) = 1, 'the owner makes a post private');
select pg_temp.check((select count(*) from storage.objects where name like auth.uid() || '/00000000-0000-4000-8002-000000000011/%') = 2, 'the owner still opens her private photos');
update public.posts set visibility = 'private' where id = '00000000-0000-4000-8002-000000000001';
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000002', false);
select pg_temp.check(not exists (select 1 from public.posts where user_id = '00000000-0000-4000-8000-000000000001'), 'friends do not see private posts');
select pg_temp.check(not exists (select 1 from public.activities where user_id = '00000000-0000-4000-8000-000000000001'), 'nor their activities, nor unposted ones');
select pg_temp.check(not exists (select 1 from public.tracks_public where activity_id = '00000000-0000-4000-8001-000000000001'), 'nor their routes');
select pg_temp.check(not exists (select 1 from storage.objects where name like '00000000-0000-4000-8000-000000000001/%'), 'nor their photos');
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000001', false);
update public.posts set visibility = 'friends' where id = '00000000-0000-4000-8002-000000000001';
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000002', false);
select pg_temp.check(exists (select 1 from public.tracks_public where activity_id = '00000000-0000-4000-8001-000000000001'), 'back to friends: the route is visible again');

-- Can posts privately right away.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000004', false);
insert into public.posts (id, activity_id, user_id, photo_back_path, photo_front_path, visibility)
values ('00000000-0000-4000-8002-000000000013', '00000000-0000-4000-8001-000000000013', auth.uid(),
        auth.uid() || '/00000000-0000-4000-8002-000000000013/back.jpg', auth.uid() || '/00000000-0000-4000-8002-000000000013/front.jpg', 'private');
select pg_temp.check((select visibility from public.posts where id = '00000000-0000-4000-8002-000000000013') = 'private', 'a post is created with its visibility');
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000005', false);
select pg_temp.check(not exists (select 1 from public.posts where id = '00000000-0000-4000-8002-000000000013'), 'a private post is hidden from the start');
reset role;

-- ---------------------------------------------------------------- step 5: housekeeping jobs (as superuser, like pg_cron)
insert into auth.users (id, is_anonymous, created_at) values
  ('00000000-0000-4000-8000-0000000000a1', true, now() - interval '2 days'), -- abandoned onboarding
  ('00000000-0000-4000-8000-0000000000a2', true, now() - interval '1 hour'); -- still onboarding
select pg_temp.check(public.purge_abandoned_signups() = 1, 'abandoned anonymous sign-ups older than a day are deleted');
select pg_temp.check(exists (select 1 from auth.users where id = '00000000-0000-4000-8000-0000000000a2'),
  'a sign-up from the last hour stays');
select pg_temp.check(exists (select 1 from auth.users where id = '00000000-0000-4000-8000-000000000001'), 'users with a profile stay');
insert into public.reports (reporter_id, target_type, target_id, reason) values
  ('00000000-0000-4000-8000-000000000002', 'profile', '00000000-0000-4000-8000-000000000001', 'spam'),
  ('00000000-0000-4000-8000-000000000002', 'post', '00000000-0000-4000-8002-000000000001', 'spam'),
  ('00000000-0000-4000-8000-000000000001', 'profile', '00000000-0000-4000-8000-000000000002', 'spam');
select public.purge_reports_about_user('00000000-0000-4000-8000-000000000001');
select pg_temp.check((select count(*) from public.reports where target_id in ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8002-000000000001')) = 0,
  'reports about a deleted user and their posts are removed');
select pg_temp.check((select count(*) from public.reports where target_id = '00000000-0000-4000-8000-000000000002') = 1, 'other reports stay');
select pg_temp.check((select count(*) from cron.job where jobname in
  ('purge-expired-tracks', 'reset-broken-streaks', 'purge-abandoned-signups')) = 3, 'the three cron jobs are scheduled');
select pg_temp.check(exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'posts'),
  'new posts are published to Realtime');

-- Personal bests are stamped by the trigger; a value sent along is replaced.
insert into public.activities (id, user_id, sport, source, started_at, ended_at, duration_s, distance_m, avg_pace_s_per_km, status, verified_at) values
  ('00000000-0000-4000-8001-000000000021', '00000000-0000-4000-8000-000000000002', 'ride', 'gps', now() - interval '50 minutes', now() - interval '5 minutes', 2700, 40000, 68, 'verified', now() - interval '4 minutes'),
  ('00000000-0000-4000-8001-000000000022', '00000000-0000-4000-8000-000000000002', 'ride', 'gps', now() - interval '50 minutes', now() - interval '5 minutes', 2400, 35000, 69, 'verified', now() - interval '4 minutes'),
  ('00000000-0000-4000-8001-000000000023', '00000000-0000-4000-8000-000000000002', 'ride', 'gps', now() - interval '50 minutes', now() - interval '5 minutes', 1980, 30000, 66, 'verified', now() - interval '4 minutes');
insert into public.posts (id, activity_id, user_id, photo_back_path, photo_front_path, records) values
  ('00000000-0000-4000-8002-000000000021', '00000000-0000-4000-8001-000000000021', '00000000-0000-4000-8000-000000000002',
   '00000000-0000-4000-8000-000000000002/00000000-0000-4000-8002-000000000021/back.jpg', '00000000-0000-4000-8000-000000000002/00000000-0000-4000-8002-000000000021/front.jpg', '{fastest_run}');
insert into public.posts (id, activity_id, user_id, photo_back_path, photo_front_path) values
  ('00000000-0000-4000-8002-000000000022', '00000000-0000-4000-8001-000000000022', '00000000-0000-4000-8000-000000000002',
   '00000000-0000-4000-8000-000000000002/00000000-0000-4000-8002-000000000022/back.jpg', '00000000-0000-4000-8000-000000000002/00000000-0000-4000-8002-000000000022/front.jpg');
insert into public.posts (id, activity_id, user_id, photo_back_path, photo_front_path) values
  ('00000000-0000-4000-8002-000000000023', '00000000-0000-4000-8001-000000000023', '00000000-0000-4000-8000-000000000002',
   '00000000-0000-4000-8000-000000000002/00000000-0000-4000-8002-000000000023/back.jpg', '00000000-0000-4000-8000-000000000002/00000000-0000-4000-8002-000000000023/front.jpg');
select pg_temp.check((select records from public.posts where id = '00000000-0000-4000-8002-000000000021') = '{longest_ride}',
  'a longer ride is a record, the first pace beats nothing, a value sent along is replaced');
select pg_temp.check((select records from public.posts where id = '00000000-0000-4000-8002-000000000022') = '{}', 'neither longer nor faster: no record');
select pg_temp.check((select records from public.posts where id = '00000000-0000-4000-8002-000000000023') = '{fastest_ride}', 'faster than every earlier ride');

-- Proof calendar: Can's private proof from three days ago shows as a day for
-- him and his friends (no post), for strangers nothing.
insert into public.activities (id, user_id, sport, source, started_at, ended_at, duration_s, distance_m, status, verified_at) values
  ('00000000-0000-4000-8001-000000000031', '00000000-0000-4000-8000-000000000004', 'team', 'checkin', now() - interval '3 days 2 hours', now() - interval '3 days 1 hour', 3600, null, 'verified', now() - interval '3 days 1 hour');
insert into public.posts (id, activity_id, user_id, photo_back_path, photo_front_path, visibility, created_at) values
  ('00000000-0000-4000-8002-000000000031', '00000000-0000-4000-8001-000000000031', '00000000-0000-4000-8000-000000000004',
   '00000000-0000-4000-8000-000000000004/00000000-0000-4000-8002-000000000031/back.jpg', '00000000-0000-4000-8000-000000000004/00000000-0000-4000-8002-000000000031/front.jpg',
   'private', now() - interval '3 days');
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000005', false);
select pg_temp.check(((now() - interval '3 days') at time zone 'Europe/Berlin')::date in
  (select day from public.proof_days('00000000-0000-4000-8000-000000000004', current_date - 10)), 'the calendar shows a friend''s private proof day');
select pg_temp.check(not exists (select 1 from public.posts where id = '00000000-0000-4000-8002-000000000031'), 'but not the private post');
select pg_temp.check(not exists (select 1 from public.proof_days('00000000-0000-4000-8000-000000000004', current_date)
  where day < current_date), 'the calendar starts at p_from');
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000002', false);
select pg_temp.check(not exists (select 1 from public.proof_days('00000000-0000-4000-8000-000000000004', current_date - 10)), 'strangers get no calendar');
reset role;

-- ---------------------------------------------------------------- profile pictures
-- Can sets one; Lena (friend) sees it, Jonas (stranger to Can) does not.
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000004', false);
insert into storage.objects (bucket_id, name) values ('avatars', auth.uid() || '/00000000-0000-4000-8005-000000000001.jpg');
update public.profiles set avatar_path = auth.uid() || '/00000000-0000-4000-8005-000000000001.jpg' where id = auth.uid();
select pg_temp.check((select avatar_path from public.my_profile()) like '%8005-000000000001.jpg', 'my_profile returns the picture');
do $$ begin
  begin
    insert into storage.objects (bucket_id, name) values ('avatars', '00000000-0000-4000-8000-000000000001/00000000-0000-4000-8005-000000000002.jpg');
    raise exception 'uploading into someone else''s avatar folder should fail';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into storage.objects (bucket_id, name) values ('avatars', auth.uid() || '/avatar.png');
    raise exception 'an avatar outside <uuid>.jpg should fail';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.profiles set avatar_path = '00000000-0000-4000-8000-000000000001/00000000-0000-4000-8005-000000000002.jpg' where id = auth.uid();
    raise exception 'pointing at someone else''s picture should fail';
  exception when check_violation then null;
  end;
  begin
    update public.profiles set streak_best = 999 where id = auth.uid();
    raise exception 'streaks must stay server-managed';
  exception when insufficient_privilege then null;
  end;
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000001', false);
select pg_temp.check((select avatar_path from public.profiles where id = '00000000-0000-4000-8000-000000000004') is not null, 'friends read the avatar path');
select pg_temp.check(exists (select 1 from storage.objects where bucket_id = 'avatars' and name like '00000000-0000-4000-8000-000000000004/%'), 'friends open the picture');
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000002', false);
select pg_temp.check(not exists (select 1 from storage.objects where bucket_id = 'avatars'), 'strangers do not open the picture');
reset role;

-- ---------------------------------------------------------------- live reactions
-- Lena (friend of Can) reacts live on Can's post. Sophie, Can's friend but not Lena's,
-- sees neither row nor selfie (like emojis). Can, the post owner, may remove it.
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000001', false);
insert into storage.objects (bucket_id, name)
values ('reactions', auth.uid() || '/00000000-0000-4000-8002-000000000004/00000000-0000-4000-8006-000000000001.jpg');
insert into public.live_reactions (post_id, user_id, photo_path)
values ('00000000-0000-4000-8002-000000000004', auth.uid(), auth.uid() || '/00000000-0000-4000-8002-000000000004/00000000-0000-4000-8006-000000000001.jpg');
select pg_temp.check((select count(*) from public.live_reactions where post_id = '00000000-0000-4000-8002-000000000004') = 1, 'Lena reacts live on Can''s post');
do $$ begin
  begin
    insert into public.live_reactions (post_id, user_id, photo_path)
    values ('00000000-0000-4000-8002-000000000004', auth.uid(), auth.uid() || '/00000000-0000-4000-8002-000000000004/00000000-0000-4000-8006-000000000002.jpg');
    raise exception 'FAILED: two live reactions on one post';
  exception when unique_violation then raise notice 'ok - one live reaction per person and post';
  end;
  begin
    insert into public.live_reactions (post_id, user_id, photo_path)
    values ('00000000-0000-4000-8002-000000000002', auth.uid(), '00000000-0000-4000-8000-000000000002/00000000-0000-4000-8002-000000000002/00000000-0000-4000-8006-000000000003.jpg');
    raise exception 'FAILED: selfie path outside my folder';
  exception when check_violation then raise notice 'ok - the selfie lies in my folder under the post';
  end;
  begin
    insert into storage.objects (bucket_id, name)
    values ('reactions', '00000000-0000-4000-8000-000000000002/00000000-0000-4000-8002-000000000002/00000000-0000-4000-8006-000000000003.jpg');
    raise exception 'FAILED: upload into someone else''s reactions folder';
  exception when insufficient_privilege then raise notice 'ok - selfies only into my own folder';
  end;
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000002', false);
do $$ begin
  insert into public.live_reactions (post_id, user_id, photo_path)
  values ('00000000-0000-4000-8002-000000000004', auth.uid(), auth.uid() || '/00000000-0000-4000-8002-000000000004/00000000-0000-4000-8006-000000000004.jpg');
  raise exception 'FAILED: a stranger reacted live';
exception when insufficient_privilege then raise notice 'ok - strangers do not react live';
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000005', false);
select pg_temp.check(not exists (select 1 from public.live_reactions where user_id = '00000000-0000-4000-8000-000000000001'), 'friends of the owner do not see live reactions of strangers to them');
select pg_temp.check(not exists (select 1 from storage.objects where bucket_id = 'reactions'), 'nor the selfie');
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000004', false);
select pg_temp.check(exists (select 1 from storage.objects where bucket_id = 'reactions'), 'the post owner opens the selfie');
-- (Deleting the file goes through the Storage API only: see the integration test.)
with d as (delete from public.live_reactions where post_id = '00000000-0000-4000-8002-000000000004' returning 1)
select pg_temp.check((select count(*) from d) = 1, 'the post owner removes the live reaction');
reset role;

-- ---------------------------------------------------------------- sponsored challenges
-- Own fixtures: Mara and Ben are friends, Ole knows nobody. Mara has two runs
-- and a gym workout in the period, Ben one ride, Ole one run.
insert into auth.users (id) values
  ('00000000-0000-4000-8000-000000000011'), ('00000000-0000-4000-8000-000000000012'), ('00000000-0000-4000-8000-000000000013');
insert into public.profiles (id, username, birthdate, favorite_sports) values
  ('00000000-0000-4000-8000-000000000011', 'mara.s', '2000-01-01', '{run}'),
  ('00000000-0000-4000-8000-000000000012', 'ben.s', '2000-01-01', '{ride}'),
  ('00000000-0000-4000-8000-000000000013', 'ole.s', '2000-01-01', '{run}');
insert into public.friendships (requester_id, addressee_id, status) values
  ('00000000-0000-4000-8000-000000000011', '00000000-0000-4000-8000-000000000012', 'accepted');
insert into public.activities (id, user_id, sport, source, started_at, ended_at, duration_s, distance_m, status, verified_at) values
  ('00000000-0000-4000-8001-000000000041', '00000000-0000-4000-8000-000000000011', 'run', 'gps', now() - interval '40 minutes', now() - interval '10 minutes', 1800, 5000, 'verified', now() - interval '9 minutes'),
  ('00000000-0000-4000-8001-000000000042', '00000000-0000-4000-8000-000000000011', 'run', 'gps', now() - interval '40 minutes', now() - interval '10 minutes', 1800, 4000, 'verified', now() - interval '9 minutes'),
  ('00000000-0000-4000-8001-000000000043', '00000000-0000-4000-8000-000000000011', 'gym', 'health', now() - interval '40 minutes', now() - interval '10 minutes', 1800, null, 'verified', now() - interval '9 minutes'),
  ('00000000-0000-4000-8001-000000000044', '00000000-0000-4000-8000-000000000012', 'ride', 'gps', now() - interval '40 minutes', now() - interval '10 minutes', 1800, 20000, 'verified', now() - interval '9 minutes'),
  ('00000000-0000-4000-8001-000000000045', '00000000-0000-4000-8000-000000000013', 'run', 'gps', now() - interval '40 minutes', now() - interval '10 minutes', 1800, 6000, 'verified', now() - interval '9 minutes'),
  -- verified but never posted: does not count
  ('00000000-0000-4000-8001-000000000046', '00000000-0000-4000-8000-000000000011', 'run', 'gps', now() - interval '40 minutes', now() - interval '10 minutes', 1800, 9000, 'verified', now() - interval '9 minutes');
insert into public.posts (activity_id, user_id, photo_back_path, photo_front_path, visibility)
select a.id, a.user_id, a.user_id || '/' || p.id || '/back.jpg', a.user_id || '/' || p.id || '/front.jpg',
       case when a.id = '00000000-0000-4000-8001-000000000042' then 'private'::public.post_visibility else 'friends' end
from public.activities a, lateral (select gen_random_uuid() as id) p
where a.id in ('00000000-0000-4000-8001-000000000041', '00000000-0000-4000-8001-000000000042', '00000000-0000-4000-8001-000000000043',
               '00000000-0000-4000-8001-000000000044', '00000000-0000-4000-8001-000000000045');
-- photo paths must be <user>/<post id>/...: fix them up to the real ids
update public.posts set photo_back_path = user_id || '/' || id || '/back.jpg', photo_front_path = user_id || '/' || id || '/front.jpg'
where user_id in ('00000000-0000-4000-8000-000000000011', '00000000-0000-4000-8000-000000000012', '00000000-0000-4000-8000-000000000013');

insert into public.sponsored_challenges (id, name, sponsor_name, metric, sport, goal, starts_on, ends_on, reward, reward_code) values
  ('00000000-0000-4000-8007-000000000001', '10 km im Dezember', 'Laufladen Beispiel', 'distance', 'run', 9000,
   (now() at time zone 'Europe/Berlin')::date - 3, (now() at time zone 'Europe/Berlin')::date + 10, '15 % Rabatt', 'RUN-15-TEST'),
  ('00000000-0000-4000-8007-000000000002', 'Jeden Tag', 'Beispiel', 'proofs', null, 30,
   (now() at time zone 'Europe/Berlin')::date - 3, (now() at time zone 'Europe/Berlin')::date + 10, 'Ein Shirt', 'SHIRT-TEST'),
  ('00000000-0000-4000-8007-000000000003', 'Vorbei', 'Beispiel', 'proofs', null, 1,
   (now() at time zone 'Europe/Berlin')::date - 20, (now() at time zone 'Europe/Berlin')::date - 1, 'Nichts mehr', 'OLD-TEST'),
  ('00000000-0000-4000-8007-000000000004', '5 Tage aktiv', 'Beispiel', 'days', null, 5,
   (now() at time zone 'Europe/Berlin')::date - 3, (now() at time zone 'Europe/Berlin')::date + 3, '20 % Rabatt', 'DAYS-20-TEST');
do $$
begin
  insert into public.sponsored_challenges (name, sponsor_name, metric, goal, starts_on, ends_on, reward, reward_code)
  values ('Unmöglich', 'Beispiel', 'days', 8, current_date, current_date + 6, 'x', 'x');
  raise exception 'FAILED: 8 active days in a 7-day week';
exception when check_violation then raise notice 'ok - an active-days goal must fit the period';
end $$;

set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000011', false);
select pg_temp.check((select count(*) from public.sponsored_challenges) = 4, 'everyone with a profile sees sponsored challenges');
do $$ begin
  begin
    perform reward_code from public.sponsored_challenges;
    raise exception 'FAILED: reward code readable';
  exception when insufficient_privilege then raise notice 'ok - the reward code is not readable';
  end;
  begin
    insert into public.sponsored_challenges (name, sponsor_name, metric, goal, starts_on, ends_on, reward, reward_code)
    values ('Fake', 'Me', 'proofs', 1, current_date, current_date + 1, 'x', 'x');
    raise exception 'FAILED: a user created a sponsored challenge';
  exception when insufficient_privilege then raise notice 'ok - only Proof creates sponsored challenges';
  end;
  begin
    perform public.claim_sponsored_reward('00000000-0000-4000-8007-000000000001');
    raise exception 'FAILED: claimed without joining';
  exception when insufficient_privilege then raise notice 'ok - no reward without joining';
  end;
end $$;
select pg_temp.check((select not joined and my_value is null and my_rank is null from public.sponsored_overview()
  where challenge_id = '00000000-0000-4000-8007-000000000001'), 'before joining: no value, no rank');
select pg_temp.check(not exists (select 1 from public.sponsored_friends('00000000-0000-4000-8007-000000000001')), 'nor a friends board');

insert into public.sponsored_members (challenge_id, user_id) values ('00000000-0000-4000-8007-000000000001', auth.uid());
insert into public.sponsored_members (challenge_id, user_id) values ('00000000-0000-4000-8007-000000000002', auth.uid());
do $$ begin
  begin
    insert into public.sponsored_members (challenge_id, user_id) values ('00000000-0000-4000-8007-000000000001', '00000000-0000-4000-8000-000000000012');
    raise exception 'FAILED: joined someone else';
  exception when insufficient_privilege then raise notice 'ok - only I join myself';
  end;
  begin
    insert into public.sponsored_members (challenge_id, user_id) values ('00000000-0000-4000-8007-000000000003', auth.uid());
    raise exception 'FAILED: joined a finished challenge';
  exception when insufficient_privilege then raise notice 'ok - finished challenges take nobody new';
  end;
  begin
    update public.sponsored_members set claimed_at = now() where user_id = auth.uid();
    raise exception 'FAILED: wrote claimed_at';
  exception when insufficient_privilege then raise notice 'ok - claimed_at is the server''s';
  end;
  begin
    perform public.claim_sponsored_reward('00000000-0000-4000-8007-000000000002');
    raise exception 'FAILED: claimed below the goal';
  exception when check_violation then raise notice 'ok - no reward below the goal';
  end;
end $$;
select pg_temp.check((select my_value from public.sponsored_overview() where challenge_id = '00000000-0000-4000-8007-000000000001') = 9000,
  'runs in the period count, the private one too; gym and unposted runs do not');
select pg_temp.check((select my_value from public.sponsored_overview() where challenge_id = '00000000-0000-4000-8007-000000000002') = 3,
  'without a sport filter every proof counts');
insert into public.sponsored_members (challenge_id, user_id) values ('00000000-0000-4000-8007-000000000004', auth.uid());
select pg_temp.check((select my_value from public.sponsored_overview() where challenge_id = '00000000-0000-4000-8007-000000000004') = 1,
  'active days: three proofs on one day count as one day');
select pg_temp.check(public.claim_sponsored_reward('00000000-0000-4000-8007-000000000001') = 'RUN-15-TEST', 'goal reached: Mara gets the code');
select pg_temp.check((select claimed from public.sponsored_overview() where challenge_id = '00000000-0000-4000-8007-000000000001'), 'and it is noted');

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000012', false);
insert into public.sponsored_members (challenge_id, user_id) values ('00000000-0000-4000-8007-000000000001', auth.uid());
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000013', false);
insert into public.sponsored_members (challenge_id, user_id) values ('00000000-0000-4000-8007-000000000001', auth.uid());
select pg_temp.check((select participants = 3 and my_value = 6000 and my_rank = 2 from public.sponsored_overview()
  where challenge_id = '00000000-0000-4000-8007-000000000001'), 'Ole: 3 take part, 6 km, second place');
select pg_temp.check((select array_agg(username) from public.sponsored_friends('00000000-0000-4000-8007-000000000001')) = '{ole.s}',
  'strangers see only themselves on the friends board');
select pg_temp.check(not exists (select 1 from public.sponsored_members where user_id <> auth.uid()), 'nor other members'' rows');

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000011', false);
select pg_temp.check((select array_agg(username order by value desc) from public.sponsored_friends('00000000-0000-4000-8007-000000000001'))
  = '{mara.s,ben.s}', 'Mara sees herself and Ben (a ride is 0 m of running), not Ole');
select pg_temp.check((select my_rank from public.sponsored_overview() where challenge_id = '00000000-0000-4000-8007-000000000001') = 1, 'Mara is first');
with d as (delete from public.sponsored_members where challenge_id = '00000000-0000-4000-8007-000000000002' returning 1)
select pg_temp.check((select count(*) from d) = 1, 'Mara leaves a sponsored challenge');
with d as (delete from public.sponsored_members where user_id = '00000000-0000-4000-8000-000000000012' returning 1)
select pg_temp.check((select count(*) from d) = 0, 'but cannot remove Ben');
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000ff', false);
select pg_temp.check((select count(*) from public.sponsored_overview()) = 0, 'no profile, no sponsored challenges');
select pg_temp.check((select count(*) from public.sponsored_challenges) = 0, 'not even the list');
reset role;

-- ---------------------------------------------------------------- moderation
-- Ben moderates; Mara reports Ole's profile.
insert into public.moderators (user_id) values ('00000000-0000-4000-8000-000000000012');
insert into public.reports (reporter_id, target_type, target_id, reason)
values ('00000000-0000-4000-8000-000000000011', 'profile', '00000000-0000-4000-8000-000000000013', 'spam');
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000012', false);
select pg_temp.check(public.is_moderator(), 'Ben is a moderator');
select pg_temp.check((select count(*) from public.reports) = 0, 'moderators read no reports in the app, only the Edge Function does');
do $$ begin
  perform 1 from public.moderators;
  raise exception 'FAILED: app users read the moderator list';
exception when insufficient_privilege then raise notice 'ok - the moderator list is closed';
end $$;
do $$ begin
  perform public.open_reports_about_user('00000000-0000-4000-8000-000000000013');
  raise exception 'FAILED: app users count reports about others';
exception when insufficient_privilege then raise notice 'ok - only the server counts reports about a user';
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000011', false);
select pg_temp.check(not public.is_moderator(), 'Mara is no moderator');
do $$ begin
  insert into public.moderators (user_id) values (auth.uid());
  raise exception 'FAILED: users make themselves moderators';
exception when insufficient_privilege then raise notice 'ok - nobody makes themselves a moderator';
end $$;
do $$ begin
  update public.reports set resolved_at = now(), resolution = 'dismissed' where reporter_id = auth.uid();
  raise exception 'FAILED: reporters close reports';
exception when insufficient_privilege then raise notice 'ok - only moderation closes reports';
end $$;
do $$ begin
  perform resolved_by from public.reports;
  raise exception 'FAILED: reporters learn who moderated';
exception when insufficient_privilege then raise notice 'ok - the moderator stays hidden';
end $$;
select pg_temp.check((select resolution is null from public.reports where target_id = '00000000-0000-4000-8000-000000000013'),
  'Mara sees her report is still open');
reset role;
select pg_temp.check(public.open_reports_about_user('00000000-0000-4000-8000-000000000013') = 1, 'the server counts open reports about Ole');
do $$ begin
  update public.reports set resolution = 'dismissed' where target_id = '00000000-0000-4000-8000-000000000013';
  raise exception 'FAILED: a resolution without a time';
exception when check_violation then raise notice 'ok - a resolution needs a time';
end $$;
update public.reports set resolved_at = now(), resolution = 'dismissed', resolved_by = '00000000-0000-4000-8000-000000000012'
where target_id = '00000000-0000-4000-8000-000000000013';
select pg_temp.check(public.open_reports_about_user('00000000-0000-4000-8000-000000000013') = 0, 'closed reports do not count');
delete from public.profiles where id = '00000000-0000-4000-8000-000000000012';
select pg_temp.check(not exists (select 1 from public.moderators), 'a deleted moderator is no moderator any more');
select pg_temp.check((select resolved_by is null and resolution = 'dismissed' from public.reports
  where target_id = '00000000-0000-4000-8000-000000000013'), 'the outcome stays without the moderator');

-- ---------------------------------------------------------------- inbox
-- Pia (21) posts; Tom (22) is her friend; Uwe (23) asks her; Pia asked Vera (24).
insert into auth.users (id) values
  ('00000000-0000-4000-8000-000000000021'), ('00000000-0000-4000-8000-000000000022'),
  ('00000000-0000-4000-8000-000000000023'), ('00000000-0000-4000-8000-000000000024');
insert into public.profiles (id, username, birthdate, favorite_sports) values
  ('00000000-0000-4000-8000-000000000021', 'pia.s', '2000-01-01', '{run}'),
  ('00000000-0000-4000-8000-000000000022', 'tom.s', '2000-01-01', '{run}'),
  ('00000000-0000-4000-8000-000000000023', 'uwe.s', '2000-01-01', '{run}'),
  ('00000000-0000-4000-8000-000000000024', 'vera.s', '2000-01-01', '{run}');
insert into public.friendships (requester_id, addressee_id, status) values
  ('00000000-0000-4000-8000-000000000021', '00000000-0000-4000-8000-000000000022', 'accepted'),
  ('00000000-0000-4000-8000-000000000021', '00000000-0000-4000-8000-000000000024', 'pending');
insert into public.activities (id, user_id, sport, source, started_at, ended_at, duration_s, distance_m, status, verified_at) values
  ('00000000-0000-4000-8001-000000000051', '00000000-0000-4000-8000-000000000021', 'hike', 'gps', now() - interval '3 hours', now() - interval '1 hour', 7200, 9000, 'verified', now() - interval '59 minutes');
insert into public.posts (id, activity_id, user_id, photo_back_path, photo_front_path) values
  ('00000000-0000-4000-8002-000000000051', '00000000-0000-4000-8001-000000000051', '00000000-0000-4000-8000-000000000021',
   '00000000-0000-4000-8000-000000000021/00000000-0000-4000-8002-000000000051/back.jpg',
   '00000000-0000-4000-8000-000000000021/00000000-0000-4000-8002-000000000051/front.jpg');
insert into public.reactions (post_id, user_id, emoji) values
  ('00000000-0000-4000-8002-000000000051', '00000000-0000-4000-8000-000000000022', '🔥'),
  ('00000000-0000-4000-8002-000000000051', '00000000-0000-4000-8000-000000000021', '💪');
insert into public.comments (post_id, user_id, text) values
  ('00000000-0000-4000-8002-000000000051', '00000000-0000-4000-8000-000000000022', 'Stark!');
insert into public.live_reactions (post_id, user_id, photo_path) values
  ('00000000-0000-4000-8002-000000000051', '00000000-0000-4000-8000-000000000022',
   '00000000-0000-4000-8000-000000000022/00000000-0000-4000-8002-000000000051/00000000-0000-4000-8006-000000000051.jpg');
select pg_temp.check((select accepted_at is not null from public.friendships
  where requester_id = '00000000-0000-4000-8000-000000000021' and addressee_id = '00000000-0000-4000-8000-000000000022'),
  'an accepted friendship gets its time');
set role authenticated;

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000023', false);
insert into public.friendships (requester_id, addressee_id, status, accepted_at)
values (auth.uid(), '00000000-0000-4000-8000-000000000021', 'pending', now());
select pg_temp.check((select accepted_at is null from public.friendships where requester_id = auth.uid()),
  'a request cannot bring its own accepted time');
select pg_temp.check(not exists (select 1 from public.my_inbox()), 'Uwe has nothing in his inbox');

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000024', false);
update public.friendships set status = 'accepted' where addressee_id = auth.uid();

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000021', false);
select pg_temp.check((select array_agg(kind || ':' || actor_username order by kind, actor_username) from public.my_inbox())
  = array['comment:tom.s', 'friendAccepted:tom.s', 'friendAccepted:vera.s', 'liveReaction:tom.s', 'reaction:tom.s'],
  'Pia sees Tom''s reaction, comment and selfie and that Tom and Vera said yes, not her own reaction');
select pg_temp.check((select sport = 'hike' and emoji = '🔥' from public.my_inbox() where kind = 'reaction'), 'with the sport and emoji');
select pg_temp.check((select body = 'Stark!' from public.my_inbox() where kind = 'comment'), 'with the comment');
select pg_temp.check(not exists (select 1 from public.my_inbox() where actor_id = '00000000-0000-4000-8000-000000000023'),
  'requests from strangers are not in it (friend_requests() has them by name)');

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000022', false);
select pg_temp.check(not exists (select 1 from public.my_inbox()), 'Tom does not see Pia''s inbox');
delete from public.friendships where addressee_id = auth.uid();

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000021', false);
select pg_temp.check((select array_agg(kind order by kind) from public.my_inbox()) = array['friendAccepted'],
  'after the friendship ends, Tom''s reactions drop out');
reset role;

do $$ begin raise notice 'ALL RLS TESTS PASSED'; end $$;
