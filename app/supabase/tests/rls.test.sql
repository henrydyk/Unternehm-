-- Sicherheits-Tests: Jeder Betrieb sieht nur seine eigenen Daten, anonyme Nutzer gar nichts.
-- Ausführen: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(22);

-- ---------------------------------------------------------------------------
-- Testdaten (als Superuser)
-- ---------------------------------------------------------------------------
insert into auth.users (id, email) values
  ('11111111-1111-4111-8111-111111111111', 'a@test.example'),
  ('22222222-2222-4222-8222-222222222222', 'b@test.example');

insert into public.betriebe (id, slug, name) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'betrieb-a', 'Betrieb A'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'betrieb-b', 'Betrieb B');

insert into public.betrieb_mitglieder (betrieb_id, user_id) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '11111111-1111-4111-8111-111111111111'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '22222222-2222-4222-8222-222222222222');

insert into public.anfragen (id, betrieb_id, dringlichkeit, strasse, plz, ort, kontakt_name, kontakt_telefon,
                             kontakt_email, status_token_hash, einwilligung_am, einwilligung_version)
values
  ('a0000000-0000-4000-8000-00000000000a', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'flexibel', 'Weg 1', '70173', 'Stuttgart',
   'Kunde A', '0711 111111', 'kunde-a@test.example', 'hash-a', now(), 'test'),
  ('b0000000-0000-4000-8000-00000000000b', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'notfall', 'Weg 2', '80331', 'München',
   'Kunde B', '089 222222', 'kunde-b@test.example', 'hash-b', now(), 'test');

insert into storage.objects (bucket_id, name) values
  ('medien', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/a0000000-0000-4000-8000-00000000000a/foto-1.jpg'),
  ('medien', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/b0000000-0000-4000-8000-00000000000b/foto-1.jpg'),
  ('medien', 'entwuerfe/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/entwurf/foto.jpg');

-- Automatik: Nummer und Verlaufseintrag
select is((select nummer from public.anfragen where id = 'a0000000-0000-4000-8000-00000000000a'),
          'A-' || extract(year from (now() at time zone 'Europe/Berlin'))::int || '-0001',
          'Anfragenummer wird pro Betrieb vergeben');
select is((select count(*)::int from public.verlauf where anfrage_id = 'a0000000-0000-4000-8000-00000000000a'), 1,
          'Eingang wird automatisch im Verlauf protokolliert');

-- ---------------------------------------------------------------------------
-- Als Handwerker von Betrieb A
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);

select is((select count(*)::int from public.betriebe), 1, 'A sieht nur den eigenen Betrieb');
select is((select count(*)::int from public.anfragen), 1, 'A sieht nur eigene Anfragen');
select is((select betrieb_id from public.anfragen limit 1), 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid, 'Die sichtbare Anfrage gehört zu A');
select is((select count(*)::int from public.verlauf), 1, 'A sieht nur den eigenen Verlauf');
select is((select count(*)::int from public.betrieb_mitglieder), 1, 'A sieht nur die eigene Mitgliedschaft');

-- Änderungs- und Löschversuche laufen ins Leere (RLS filtert die Zeile weg); geprüft wird unten als B
select lives_ok($$update public.anfragen set beschreibung = 'gehackt' where id = 'b0000000-0000-4000-8000-00000000000b'$$,
                'Änderungsversuch an Anfrage von B läuft ins Leere');
select lives_ok($$delete from public.anfragen where id = 'b0000000-0000-4000-8000-00000000000b'$$,
                'Löschversuch an Anfrage von B läuft ins Leere');

select throws_ok(
  $$insert into public.anfragen (betrieb_id, dringlichkeit, strasse, plz, ort, kontakt_name, kontakt_telefon,
                                 kontakt_email, status_token_hash, einwilligung_am, einwilligung_version)
    values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'flexibel', 'X', '12345', 'Y', 'Z', '0123456', 'z@test.example',
            'hash-x', now(), 'test')$$,
  '42501', null, 'A kann keine Anfragen für B anlegen');

select throws_ok(
  $$insert into public.verlauf (anfrage_id, betrieb_id, typ, akteur)
    values ('b0000000-0000-4000-8000-00000000000b', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'notiz', 'betrieb')$$,
  '42501', null, 'Verlaufseintrag mit fremder Anfrage wird abgewiesen');

select throws_ok(
  $$select public.status_setzen('b0000000-0000-4000-8000-00000000000b', 'erledigt')$$,
  'P0002', null, 'A kann den Status von B nicht setzen');

select lives_ok(
  $$select public.status_setzen('a0000000-0000-4000-8000-00000000000a', 'erledigt', 'kunde')$$,
  'A kann den Status der eigenen Anfrage setzen');
select is((select akteur::text from public.verlauf where typ = 'status' limit 1), 'betrieb',
          'Eingeloggte Handwerker werden immer als "betrieb" protokolliert');

select throws_ok($$select public.naechste_nummer('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'anfrage')$$,
                 '42501', null, 'Nummernkreise sind nicht direkt aufrufbar');
select throws_ok($$select public.rate_limit_pruefen('x', 1, 60)$$,
                 '42501', null, 'Rate-Limit-Funktion ist nur für den Server');

select is((select count(*)::int from storage.objects where bucket_id = 'medien'), 1,
          'A sieht im Speicher nur die eigenen Fotos (keine von B, keine Entwürfe)');

-- ---------------------------------------------------------------------------
-- Als Handwerker von Betrieb B
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true);
select is((select beschreibung from public.anfragen where id = 'b0000000-0000-4000-8000-00000000000b'), '',
          'Die Anfrage von B ist unverändert und nicht gelöscht');
select is((select count(*)::int from public.anfragen), 1, 'B sieht nur eigene Anfragen');

-- ---------------------------------------------------------------------------
-- Anonym (Auftraggeber ohne Login)
-- ---------------------------------------------------------------------------
reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok($$select * from public.anfragen$$, '42501', null, 'Anonym: kein Zugriff auf Anfragen');
select throws_ok($$select * from public.betriebe$$, '42501', null, 'Anonym: kein Zugriff auf Betriebe');
select is((select count(*)::int from storage.objects where bucket_id = 'medien'), 0, 'Anonym: keine Dateien sichtbar');

select * from finish();
rollback;
