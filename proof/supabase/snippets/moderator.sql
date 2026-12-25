-- Jemanden zur Moderatorin / zum Moderator machen (Supabase → SQL Editor, als Projekt-Admin).
-- Danach erscheint in der App unter Einstellungen der Punkt „Moderation“.
-- Nur Leute eintragen, denen du die Meldungen anvertraust: Sie sehen gemeldete
-- Posts, Kommentare und Profile (nie, wer gemeldet hat) und können löschen.

insert into public.moderators (user_id)
select id from public.profiles where username = 'dein.name'   -- Benutzername anpassen
on conflict do nothing;

-- Wieder entfernen:
-- delete from public.moderators where user_id = (select id from public.profiles where username = 'dein.name');

-- Wer moderiert gerade?
-- select p.username, m.added_at from public.moderators m join public.profiles p on p.id = m.user_id;

-- Offene Meldungen ohne App (älteste zuerst):
-- select target_type, target_id, reason, created_at from public.reports where resolved_at is null order by created_at;
