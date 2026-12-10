-- =============================================================================
-- Aufräumen (täglich über /api/cron/aufraeumen):
--   * verwaiste Entwurfs-Uploads (Formular nicht abgeschickt) nach 24 Stunden
--   * abgesagte Anfragen nach der Löschfrist des Betriebs (Standard: 6 Monate)
--   * alte Rate-Limit-Zähler
-- Dateien werden über die Storage-API gelöscht; die Funktionen liefern nur die Pfade.
-- =============================================================================

create function public.alte_entwurfsdateien(p_stunden integer default 24)
returns table (pfad text)
language sql
stable
security definer
set search_path = ''
as $$
  select o.name
  from storage.objects o
  where o.bucket_id = 'medien'
    and o.name like 'entwuerfe/%'
    and o.created_at < now() - make_interval(hours => p_stunden)
  limit 1000;
$$;

create function public.faellige_loeschungen()
returns table (anfrage_id uuid, betrieb_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select a.id, a.betrieb_id
  from public.anfragen a
  join public.betriebe b on b.id = a.betrieb_id
  where a.status = 'abgelehnt'
    and a.status_geaendert_am < now() - make_interval(months => b.loeschfrist_monate)
  limit 500;
$$;

create function public.rate_limits_aufraeumen()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare v integer;
begin
  delete from public.rate_limits where fenster_start < now() - interval '2 days';
  get diagnostics v = row_count;
  return v;
end;
$$;

revoke execute on function public.alte_entwurfsdateien(integer) from public, anon, authenticated;
revoke execute on function public.faellige_loeschungen() from public, anon, authenticated;
revoke execute on function public.rate_limits_aufraeumen() from public, anon, authenticated;
grant execute on function public.alte_entwurfsdateien(integer) to service_role;
grant execute on function public.faellige_loeschungen() to service_role;
grant execute on function public.rate_limits_aufraeumen() to service_role;
