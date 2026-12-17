-- Local development only: `supabase db reset` loads this file, a hosted project never does.
-- The test pitch of the dev playback ("Testroute abspielen"), so check-in
-- scenarios work offline. Same id and shape as src/dev/testRoutes.ts TEST_PITCH.
insert into public.venues (osm_id, name, sport, polygon) values (
  'way/0000001',
  'Bolzplatz Hasenheide (Test)',
  'soccer',
  '[[13.4164,52.4851],[13.4176,52.4851],[13.4176,52.4859],[13.4164,52.4859],[13.4164,52.4851]]'
) on conflict (osm_id) do nothing;
