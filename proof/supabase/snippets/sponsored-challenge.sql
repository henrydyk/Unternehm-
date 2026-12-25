-- Eine gesponserte Challenge anlegen (Supabase → SQL Editor, als Projekt-Admin).
-- Nur Proof legt sie an, nie die App. Zeilen anpassen, dann "Run".
--
-- metric:  'distance' (goal in Metern), 'minutes' (goal in Sekunden), 'proofs' (goal = Anzahl)
-- sport:   null = jeder Sport zählt, sonst 'run', 'ride', 'hike', 'gym', 'swim', 'team' oder 'climb'
-- Zeitraum: starts_on bis ends_on (deutsche Kalendertage, beide inklusive), höchstens 92 Tage
-- reward_code: bekommt nur, wer das Ziel erreicht. Über die API ist er nie lesbar.
-- Den echten Namen eines Partners nur mit seiner Zustimmung eintragen.

insert into public.sponsored_challenges
  (name, sponsor_name, sponsor_color, description, metric, sport, goal, starts_on, ends_on, reward, reward_terms, reward_code)
values (
  '50 km im Januar',               -- Name der Challenge (1–60 Zeichen)
  'Name des Partners',             -- wird so in der App gezeigt
  '#FF6B3D',                       -- Farbe des Buchstaben-Logos
  'Lauf im Januar 50 km. Jeder verifizierte Lauf zählt.',
  'distance',
  'run',
  50000,                           -- 50 km
  '2027-01-01',
  '2027-01-31',
  '15 % auf Laufschuhe',           -- was man bekommt (1–120 Zeichen)
  'Einlösbar bis 28.02.2027 im Laden oder online.',
  'PROOF-JAN-15'                   -- der Gutscheincode
);

-- Wie viele machen mit, wie viele haben das Ziel erreicht, wie viele haben den Code geholt?
-- select c.name, count(m.*) as dabei, count(m.claimed_at) as code_geholt
-- from public.sponsored_challenges c left join public.sponsored_members m on m.challenge_id = c.id
-- group by c.id order by c.starts_on desc;
