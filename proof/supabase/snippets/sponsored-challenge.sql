-- Eine gesponserte Challenge anlegen (Supabase → SQL Editor, als Projekt-Admin).
-- Nur Proof legt sie an, nie die App. Zeilen anpassen, dann "Run".
--
-- metric:  'days' (goal = aktive Tage, höchstens so viele wie der Zeitraum Tage hat),
--          'distance' (goal in Metern), 'minutes' (goal in Sekunden), 'proofs' (goal = Anzahl)
-- sport:   null = jeder Sport zählt, sonst 'run', 'ride', 'hike', 'gym', 'swim', 'team' oder 'climb'
-- Zeitraum: starts_on bis ends_on (deutsche Kalendertage, beide inklusive), höchstens 92 Tage
-- reward_code: bekommt nur, wer das Ziel erreicht. Über die API ist er nie lesbar.
-- Den echten Namen eines Partners nur mit seiner Zustimmung eintragen.

insert into public.sponsored_challenges
  (name, sponsor_name, sponsor_color, description, metric, sport, goal, starts_on, ends_on, reward, reward_terms, reward_code)
values (
  'Eine Woche dranbleiben',        -- Name der Challenge (1–60 Zeichen)
  'Name des Partners',             -- wird so in der App gezeigt
  '#3DD6E0',                       -- Farbe des Buchstaben-Logos
  'Sei an 5 von 7 Tagen aktiv. Egal welcher Sport, ab 20 Minuten zählt jeder Tag.',
  'days',
  null,                            -- jeder Sport zählt
  5,                               -- 5 aktive Tage
  '2027-01-04',                    -- Montag
  '2027-01-10',                    -- Sonntag
  '20 % auf deinen Einkauf',       -- was man bekommt (1–120 Zeichen)
  'Einlösbar bis 31.01.2027 im Shop.',
  'PROOF-WOCHE-20'                 -- der Gutscheincode
);
-- Andere Ziele, z. B. 50 km Laufen im Januar: metric 'distance', sport 'run', goal 50000,
-- starts_on '2027-01-01', ends_on '2027-01-31'.

-- Wie viele machen mit, wie viele haben das Ziel erreicht, wie viele haben den Code geholt?
-- select c.name, count(m.*) as dabei, count(m.claimed_at) as code_geholt
-- from public.sponsored_challenges c left join public.sponsored_members m on m.challenge_id = c.id
-- group by c.id order by c.starts_on desc;
