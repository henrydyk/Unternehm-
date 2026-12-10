-- =============================================================================
-- Grundschema: Betriebe, Anfragen, Angebote, Termine, Benachrichtigungen
--
-- Sicherheitsprinzip:
--   * Auftraggeber (anonym) greifen NIE direkt auf Tabellen zu. Öffentliche
--     Abläufe (Formular, Status-Seite) laufen über Server-Code mit dem
--     Service-Key, nachdem Turnstile/Honeypot/Rate-Limit bzw. Status-Token
--     geprüft wurden.
--   * Handwerker greifen mit ihrem Login zu. Row Level Security sorgt dafür,
--     dass jeder Betrieb ausschließlich seine eigenen Daten sieht.
-- =============================================================================

create extension if not exists pgcrypto with schema extensions;

-- -----------------------------------------------------------------------------
-- Aufzählungstypen
-- -----------------------------------------------------------------------------
create type public.dringlichkeit as enum ('notfall', 'diese_woche', 'flexibel');

create type public.anfrage_status as enum (
  'eingegangen',
  'angebot_erstellt',
  'termin_bestaetigt',
  'erledigt',
  'rechnung',
  'abgelehnt'
);

create type public.medien_typ as enum ('foto', 'audio');
create type public.angebot_status as enum ('entwurf', 'gesendet', 'angenommen', 'abgelehnt');
create type public.termin_status as enum ('vorgeschlagen', 'bestaetigt', 'verworfen');
create type public.positions_art as enum ('arbeit', 'material');
create type public.akteur as enum ('betrieb', 'kunde', 'system');
create type public.mitglied_rolle as enum ('inhaber', 'mitarbeiter');

-- -----------------------------------------------------------------------------
-- Hilfsfunktion: updated_at automatisch setzen
-- -----------------------------------------------------------------------------
create function public.setze_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- Betriebe
-- -----------------------------------------------------------------------------
create table public.betriebe (
  id                uuid primary key default gen_random_uuid(),
  slug              text not null unique
                    check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 3 and 60),
  name              text not null check (char_length(name) between 2 and 120),
  inhaber_name      text,
  telefon           text,
  email             text,                         -- Empfänger für Benachrichtigungen, Reply-To
  strasse           text,
  plz               text,
  ort               text,
  website           text,
  logo_pfad         text,
  farbe             text not null default '#1d4ed8' check (farbe ~ '^#[0-9a-fA-F]{6}$'),
  plz_gebiet        text[] not null default '{}', -- PLZ oder PLZ-Anfänge, z. B. '80', '813', '85521'
  kleinunternehmer  boolean not null default false,
  mwst_satz         numeric(4, 2) not null default 19 check (mwst_satz between 0 and 30),
  -- Impressum (Pflichtangaben nach § 5 DDG)
  rechtsform        text,
  registergericht   text,
  registernummer    text,
  ust_id            text,
  handwerkskammer   text,
  berufsbezeichnung text,
  impressum_zusatz  text,
  datenschutz_zusatz text,
  angebot_fusszeile text,
  -- Einstellungen
  kopie_an_mich     boolean not null default false,
  loeschfrist_monate integer not null default 6 check (loeschfrist_monate between 1 and 120),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create trigger betriebe_updated_at before update on public.betriebe
  for each row execute function public.setze_updated_at();

create table public.betrieb_mitglieder (
  betrieb_id uuid not null references public.betriebe (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  rolle      public.mitglied_rolle not null default 'inhaber',
  created_at timestamptz not null default now(),
  primary key (betrieb_id, user_id)
);
create index betrieb_mitglieder_user_idx on public.betrieb_mitglieder (user_id);

-- Zentrale RLS-Prüfung: Ist der eingeloggte Nutzer Mitglied dieses Betriebs?
-- security definer, damit die Prüfung nicht selbst an RLS scheitert.
create function public.ist_mitglied(p_betrieb uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.betrieb_mitglieder m
    where m.betrieb_id = p_betrieb
      and m.user_id = (select auth.uid())
  );
$$;

-- Variante für Storage-Pfade ("<betrieb_id>/..."): ungültige Pfade ergeben false statt Fehler.
create function public.ist_mitglied_pfad(p_ordner text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p_ordner ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then public.ist_mitglied(p_ordner::uuid)
    else false
  end;
$$;

-- -----------------------------------------------------------------------------
-- Gewerke / Kategorien (Kacheln im Anfrage-Formular)
-- -----------------------------------------------------------------------------
create table public.kategorien (
  id           uuid primary key default gen_random_uuid(),
  betrieb_id   uuid not null references public.betriebe (id) on delete cascade,
  name         text not null check (char_length(name) between 1 and 60),
  beschreibung text check (char_length(beschreibung) <= 120),
  icon         text not null default 'wrench',
  sortierung   integer not null default 0,
  aktiv        boolean not null default true,
  created_at   timestamptz not null default now()
);
create index kategorien_betrieb_idx on public.kategorien (betrieb_id, sortierung);

-- -----------------------------------------------------------------------------
-- Nummernkreise: A-2026-0001 (Anfragen), AN-2026-0001 (Angebote), je Betrieb und Jahr
-- -----------------------------------------------------------------------------
create table public.nummernkreise (
  betrieb_id     uuid not null references public.betriebe (id) on delete cascade,
  art            text not null check (art in ('anfrage', 'angebot')),
  jahr           integer not null,
  letzte_nummer  integer not null default 0,
  primary key (betrieb_id, art, jahr)
);

create function public.naechste_nummer(p_betrieb uuid, p_art text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_jahr integer := extract(year from (now() at time zone 'Europe/Berlin'))::integer;
  v_nr   integer;
begin
  insert into public.nummernkreise as n (betrieb_id, art, jahr, letzte_nummer)
  values (p_betrieb, p_art, v_jahr, 1)
  on conflict (betrieb_id, art, jahr)
    do update set letzte_nummer = n.letzte_nummer + 1
  returning letzte_nummer into v_nr;

  return (case p_art when 'anfrage' then 'A' else 'AN' end)
         || '-' || v_jahr || '-' || lpad(v_nr::text, 4, '0');
end;
$$;

-- -----------------------------------------------------------------------------
-- Anfragen
-- -----------------------------------------------------------------------------
create table public.anfragen (
  id                   uuid primary key default gen_random_uuid(),
  betrieb_id           uuid not null references public.betriebe (id) on delete cascade,
  nummer               text not null,
  kategorie_id         uuid references public.kategorien (id) on delete set null,
  kategorie_name       text,             -- Momentaufnahme, falls die Kategorie später umbenannt wird
  beschreibung         text not null default '' check (char_length(beschreibung) <= 5000),
  dringlichkeit        public.dringlichkeit not null,
  strasse              text not null check (char_length(strasse) between 2 and 120),
  plz                  text not null check (plz ~ '^[0-9]{5}$'),
  ort                  text not null check (char_length(ort) between 2 and 80),
  zeitfenster          text[] not null default '{}',
  zeit_hinweis         text check (char_length(zeit_hinweis) <= 500),
  kontakt_name         text not null check (char_length(kontakt_name) between 2 and 120),
  kontakt_telefon      text not null check (char_length(kontakt_telefon) between 5 and 40),
  kontakt_email        text not null check (char_length(kontakt_email) between 5 and 200),
  status               public.anfrage_status not null default 'eingegangen',
  status_geaendert_am  timestamptz not null default now(),
  ausserhalb_gebiet    boolean not null default false,
  status_token_hash    text not null unique,
  einwilligung_am      timestamptz not null,
  einwilligung_version text not null,
  gelesen_am           timestamptz,
  rechnung_pfad        text,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  unique (betrieb_id, nummer)
);
create index anfragen_posteingang_idx on public.anfragen (betrieb_id, status, created_at desc);

create trigger anfragen_updated_at before update on public.anfragen
  for each row execute function public.setze_updated_at();

-- Nummer vergeben
create function public.anfrage_vor_einfuegen()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.nummer is null or new.nummer = '' then
    new.nummer := public.naechste_nummer(new.betrieb_id, 'anfrage');
  end if;
  return new;
end;
$$;
create trigger anfragen_nummer before insert on public.anfragen
  for each row execute function public.anfrage_vor_einfuegen();

-- Fotos und Sprachnachrichten
create table public.anfrage_medien (
  id             uuid primary key default gen_random_uuid(),
  anfrage_id     uuid not null references public.anfragen (id) on delete cascade,
  betrieb_id     uuid not null references public.betriebe (id) on delete cascade,
  typ            public.medien_typ not null,
  pfad           text not null unique,
  mime_type      text not null,
  groesse        integer,
  dauer_sekunden integer,
  sortierung     integer not null default 0,
  created_at     timestamptz not null default now()
);
create index anfrage_medien_anfrage_idx on public.anfrage_medien (anfrage_id, sortierung);

-- Zeitstrahl (für beide Seiten sichtbar, sofern oeffentlich) und Nachweis
create table public.verlauf (
  id          bigint generated always as identity primary key,
  anfrage_id  uuid not null references public.anfragen (id) on delete cascade,
  betrieb_id  uuid not null references public.betriebe (id) on delete cascade,
  typ         text not null,
  akteur      public.akteur not null,
  daten       jsonb not null default '{}'::jsonb,
  oeffentlich boolean not null default true,
  created_at  timestamptz not null default now()
);
create index verlauf_anfrage_idx on public.verlauf (anfrage_id, created_at);

-- Eingang automatisch protokollieren
create function public.anfrage_nach_einfuegen()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.verlauf (anfrage_id, betrieb_id, typ, akteur)
  values (new.id, new.betrieb_id, 'eingegangen', 'kunde');
  return new;
end;
$$;
create trigger anfragen_verlauf after insert on public.anfragen
  for each row execute function public.anfrage_nach_einfuegen();

-- Status ändern + Verlaufseintrag in einem Schritt (atomar).
-- security invoker: Für Handwerker greift RLS; der Server (Service-Key) darf alles.
create function public.status_setzen(
  p_anfrage uuid,
  p_status public.anfrage_status,
  p_akteur public.akteur default 'betrieb',
  p_daten jsonb default '{}'::jsonb
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_betrieb uuid;
  v_alt     public.anfrage_status;
  v_akteur  public.akteur := p_akteur;
begin
  -- Eingeloggte Handwerker handeln immer als "betrieb"
  if (select auth.uid()) is not null then
    v_akteur := 'betrieb';
  end if;

  select betrieb_id, status into v_betrieb, v_alt
  from public.anfragen where id = p_anfrage
  for update;

  if v_betrieb is null then
    raise exception 'Anfrage nicht gefunden' using errcode = 'P0002';
  end if;

  if v_alt = p_status then
    return;
  end if;

  update public.anfragen
     set status = p_status, status_geaendert_am = now()
   where id = p_anfrage;

  insert into public.verlauf (anfrage_id, betrieb_id, typ, akteur, daten)
  values (p_anfrage, v_betrieb, 'status', v_akteur,
          jsonb_build_object('von', v_alt, 'nach', p_status) || coalesce(p_daten, '{}'::jsonb));
end;
$$;

-- -----------------------------------------------------------------------------
-- Angebote
-- -----------------------------------------------------------------------------
create table public.angebote (
  id                     uuid primary key default gen_random_uuid(),
  anfrage_id             uuid not null references public.anfragen (id) on delete cascade,
  betrieb_id             uuid not null references public.betriebe (id) on delete cascade,
  nummer                 text not null,
  status                 public.angebot_status not null default 'entwurf',
  einleitung             text,
  schlusstext            text,
  gueltig_bis            date,
  kleinunternehmer       boolean not null default false,
  mwst_satz              numeric(4, 2) not null default 19,
  summe_netto_cent       bigint not null default 0,
  summe_mwst_cent        bigint not null default 0,
  summe_brutto_cent      bigint not null default 0,
  lohnanteil_brutto_cent bigint not null default 0,  -- § 35a EStG
  pdf_pfad               text,
  gesendet_am            timestamptz,
  beantwortet_am         timestamptz,
  ablehnungsgrund        text,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  unique (betrieb_id, nummer)
);
create index angebote_anfrage_idx on public.angebote (anfrage_id, created_at desc);

create trigger angebote_updated_at before update on public.angebote
  for each row execute function public.setze_updated_at();

create function public.angebot_vor_einfuegen()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.nummer is null or new.nummer = '' then
    new.nummer := public.naechste_nummer(new.betrieb_id, 'angebot');
  end if;
  return new;
end;
$$;
create trigger angebote_nummer before insert on public.angebote
  for each row execute function public.angebot_vor_einfuegen();

create table public.angebot_positionen (
  id               uuid primary key default gen_random_uuid(),
  angebot_id       uuid not null references public.angebote (id) on delete cascade,
  betrieb_id       uuid not null references public.betriebe (id) on delete cascade,
  position         integer not null,
  beschreibung     text not null check (char_length(beschreibung) between 1 and 500),
  menge            numeric(12, 3) not null default 1 check (menge > 0),
  einheit          text not null default 'Stk',
  einzelpreis_cent bigint not null default 0 check (einzelpreis_cent >= 0),
  art              public.positions_art not null default 'material'
);
create index angebot_positionen_idx on public.angebot_positionen (angebot_id, position);

-- -----------------------------------------------------------------------------
-- Terminvorschläge (je "Runde" 1–3 Vorschläge, Kunde wählt einen)
-- -----------------------------------------------------------------------------
create table public.termine (
  id         uuid primary key default gen_random_uuid(),
  anfrage_id uuid not null references public.anfragen (id) on delete cascade,
  betrieb_id uuid not null references public.betriebe (id) on delete cascade,
  runde      integer not null default 1,
  beginn     timestamptz not null,
  ende       timestamptz not null,
  status     public.termin_status not null default 'vorgeschlagen',
  created_at timestamptz not null default now(),
  check (ende > beginn)
);
create index termine_anfrage_idx on public.termine (anfrage_id, runde, beginn);

-- -----------------------------------------------------------------------------
-- Web-Push-Abos (Geräte der Handwerker)
-- -----------------------------------------------------------------------------
create table public.push_abos (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  endpoint   text not null unique,
  p256dh     text not null,
  auth       text not null,
  created_at timestamptz not null default now()
);
create index push_abos_user_idx on public.push_abos (user_id);

-- -----------------------------------------------------------------------------
-- Rate Limiting (festes Zeitfenster; Schlüssel enthält nur gehashte IPs)
-- -----------------------------------------------------------------------------
create table public.rate_limits (
  schluessel    text not null,
  fenster_start timestamptz not null,
  anzahl        integer not null default 0,
  primary key (schluessel, fenster_start)
);

create function public.rate_limit_pruefen(p_schluessel text, p_max integer, p_fenster_sekunden integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_start  timestamptz := to_timestamp(floor(extract(epoch from now()) / p_fenster_sekunden) * p_fenster_sekunden);
  v_anzahl integer;
begin
  insert into public.rate_limits as r (schluessel, fenster_start, anzahl)
  values (p_schluessel, v_start, 1)
  on conflict (schluessel, fenster_start)
    do update set anzahl = r.anzahl + 1
  returning anzahl into v_anzahl;

  return v_anzahl <= p_max;
end;
$$;

-- -----------------------------------------------------------------------------
-- Row Level Security
-- -----------------------------------------------------------------------------
alter table public.betriebe            enable row level security;
alter table public.betrieb_mitglieder  enable row level security;
alter table public.kategorien          enable row level security;
alter table public.nummernkreise       enable row level security;
alter table public.anfragen            enable row level security;
alter table public.anfrage_medien      enable row level security;
alter table public.verlauf             enable row level security;
alter table public.angebote            enable row level security;
alter table public.angebot_positionen  enable row level security;
alter table public.termine             enable row level security;
alter table public.push_abos           enable row level security;
alter table public.rate_limits         enable row level security;

-- Anonyme Nutzer bekommen gar nichts (zusätzlich zu "keine Policy").
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;

-- Betriebe: Mitglieder lesen und bearbeiten; Anlegen nur über Server-Funktion (Onboarding).
create policy "Mitglieder lesen ihren Betrieb" on public.betriebe
  for select to authenticated using (public.ist_mitglied(id));
create policy "Mitglieder bearbeiten ihren Betrieb" on public.betriebe
  for update to authenticated using (public.ist_mitglied(id)) with check (public.ist_mitglied(id));

-- Mitgliedschaften: nur die eigenen sehen
create policy "Eigene Mitgliedschaften lesen" on public.betrieb_mitglieder
  for select to authenticated using (user_id = (select auth.uid()));

-- Alle betriebsbezogenen Tabellen: volle Rechte nur für Mitglieder des Betriebs
create policy "Mitglieder verwalten Kategorien" on public.kategorien
  for all to authenticated
  using (public.ist_mitglied(betrieb_id)) with check (public.ist_mitglied(betrieb_id));

create policy "Mitglieder verwalten Anfragen" on public.anfragen
  for all to authenticated
  using (public.ist_mitglied(betrieb_id)) with check (public.ist_mitglied(betrieb_id));

create policy "Mitglieder verwalten Medien" on public.anfrage_medien
  for all to authenticated
  using (public.ist_mitglied(betrieb_id)) with check (public.ist_mitglied(betrieb_id));

create policy "Mitglieder lesen und ergänzen den Verlauf" on public.verlauf
  for select to authenticated using (public.ist_mitglied(betrieb_id));
create policy "Mitglieder schreiben Verlauf" on public.verlauf
  for insert to authenticated with check (public.ist_mitglied(betrieb_id));

create policy "Mitglieder verwalten Angebote" on public.angebote
  for all to authenticated
  using (public.ist_mitglied(betrieb_id)) with check (public.ist_mitglied(betrieb_id));

create policy "Mitglieder verwalten Positionen" on public.angebot_positionen
  for all to authenticated
  using (public.ist_mitglied(betrieb_id)) with check (public.ist_mitglied(betrieb_id));

create policy "Mitglieder verwalten Termine" on public.termine
  for all to authenticated
  using (public.ist_mitglied(betrieb_id)) with check (public.ist_mitglied(betrieb_id));

create policy "Eigene Push-Abos verwalten" on public.push_abos
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- nummernkreise, rate_limits: keine Policies -> nur Server (Service-Key) und Funktionen.

-- Konsistenz: Kind-Datensätze müssen zum selben Betrieb gehören wie die Anfrage.
create function public.pruefe_betrieb_der_anfrage()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.anfragen a where a.id = new.anfrage_id and a.betrieb_id = new.betrieb_id
  ) then
    raise exception 'Betrieb passt nicht zur Anfrage' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger anfrage_medien_betrieb before insert or update on public.anfrage_medien
  for each row execute function public.pruefe_betrieb_der_anfrage();
create trigger verlauf_betrieb before insert or update on public.verlauf
  for each row execute function public.pruefe_betrieb_der_anfrage();
create trigger angebote_betrieb before insert or update on public.angebote
  for each row execute function public.pruefe_betrieb_der_anfrage();
create trigger termine_betrieb before insert or update on public.termine
  for each row execute function public.pruefe_betrieb_der_anfrage();

create function public.pruefe_betrieb_des_angebots()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.angebote a where a.id = new.angebot_id and a.betrieb_id = new.betrieb_id
  ) then
    raise exception 'Betrieb passt nicht zum Angebot' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger angebot_positionen_betrieb before insert or update on public.angebot_positionen
  for each row execute function public.pruefe_betrieb_des_angebots();

-- Funktionen absichern: interne Funktionen nicht per API aufrufbar
revoke execute on function public.naechste_nummer(uuid, text) from public, anon, authenticated;
revoke execute on function public.rate_limit_pruefen(text, integer, integer) from public, anon, authenticated;
revoke execute on function public.anfrage_vor_einfuegen() from public, anon, authenticated;
revoke execute on function public.anfrage_nach_einfuegen() from public, anon, authenticated;
revoke execute on function public.angebot_vor_einfuegen() from public, anon, authenticated;
revoke execute on function public.pruefe_betrieb_der_anfrage() from public, anon, authenticated;
revoke execute on function public.pruefe_betrieb_des_angebots() from public, anon, authenticated;
revoke execute on function public.status_setzen(uuid, public.anfrage_status, public.akteur, jsonb) from public, anon;
revoke execute on function public.ist_mitglied(uuid) from public, anon;
revoke execute on function public.ist_mitglied_pfad(text) from public, anon;
grant execute on function public.rate_limit_pruefen(text, integer, integer) to service_role;
grant execute on function public.naechste_nummer(uuid, text) to service_role;

-- -----------------------------------------------------------------------------
-- Storage
--   medien:    Fotos + Sprachnachrichten. Pfade: entwuerfe/<betrieb>/<entwurf>/<datei>
--              (während des Ausfüllens) und <betrieb>/<anfrage>/<datei> (nach dem Absenden)
--   dokumente: Angebots- und Rechnungs-PDFs, Pfad <betrieb>/...
--   logos:     öffentlich, Pfad <betrieb>/...
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('medien', 'medien', false, 15728640,
   array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif',
         'audio/webm', 'audio/mp4', 'audio/mpeg', 'audio/ogg', 'audio/aac', 'audio/x-m4a']),
  ('dokumente', 'dokumente', false, 15728640, array['application/pdf']),
  ('logos', 'logos', true, 2097152, array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'])
on conflict (id) do nothing;

create policy "Mitglieder lesen Medien ihres Betriebs" on storage.objects
  for select to authenticated
  using (bucket_id in ('medien', 'dokumente') and public.ist_mitglied_pfad((storage.foldername(name))[1]));

create policy "Mitglieder laden Dokumente hoch" on storage.objects
  for insert to authenticated
  with check (bucket_id in ('dokumente', 'logos') and public.ist_mitglied_pfad((storage.foldername(name))[1]));

create policy "Mitglieder ersetzen Dokumente" on storage.objects
  for update to authenticated
  using (bucket_id in ('dokumente', 'logos') and public.ist_mitglied_pfad((storage.foldername(name))[1]));

create policy "Mitglieder löschen Dateien ihres Betriebs" on storage.objects
  for delete to authenticated
  using (bucket_id in ('medien', 'dokumente', 'logos') and public.ist_mitglied_pfad((storage.foldername(name))[1]));
