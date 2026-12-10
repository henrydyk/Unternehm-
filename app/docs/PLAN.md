# Plan & Stand der Umsetzung

## Getroffene Entscheidungen

| Thema | Entscheidung |
|---|---|
| Ort im Repo | Unterordner `app/` (LeadFinder bleibt unverändert im Hauptverzeichnis) |
| Betriebe | Selbstregistrierung per Login-Link mit Einrichtungs-Assistent; Datenmodell erlaubt mehrere Mitglieder, Oberfläche im MVP mit einem Login |
| Lokale Entwicklung | Supabase lokal per Docker, E-Mails im Test-Postfach (Mailpit), Turnstile-Test-Schlüssel |
| Termine | Handwerker schickt 1–3 Vorschläge; Kunde wählt einen oder „Passt mir nicht“ mit Hinweis |
| Angebot | Positionen als „Arbeit“ oder „Material“ → Lohnanteil nach § 35a EStG; Kleinunternehmer-Schalter (§ 19 UStG) |
| Rechnung | Nur Status + optionaler PDF-Upload (keine Rechnungserstellung, keine GoBD-Archivierung) |
| Status-Link Kunde | Eigener 256-Bit-Zufallsschlüssel statt Supabase-Login (läuft nicht ab, kein Konto nötig) |
| Rate Limiting | In Postgres (kein Zusatzdienst) |
| Push | Web Push (VAPID), kein Firebase; iPhone nur als installierte App (ab iOS 16.4) |
| Hosting | Vercel (fra1) + Supabase (Frankfurt) + Resend (EU) |

## Datenmodell

`betriebe`, `betrieb_mitglieder`, `kategorien`, `anfragen`, `anfrage_medien`, `verlauf`, `angebote`,
`angebot_positionen`, `termine`, `push_abos`, `rate_limits`, `nummernkreise`
(Details und Kommentare: `supabase/migrations/`).

Status einer Anfrage: `eingegangen → angebot_erstellt → termin_bestaetigt → erledigt → rechnung`,
zusätzlich `abgelehnt`. Schritte dürfen übersprungen werden; jede Änderung landet im `verlauf`.

## Schritte

- [x] **0 – Fundament:** Projekt, Supabase-Konfiguration, komplettes Schema mit RLS, UI-Bausteine, Seed, README
- [x] **1 – Anfrage-Flow end-to-end:** 7 Screens, Foto-Upload (komprimiert), Sprachnachricht, Spam-Schutz,
      E-Mails mit Status-Link, Status-Seite (lesend), Impressum/Datenschutz, Selbstlöschung, tägliches Aufräumen
- [ ] **2 – Posteingang:** Login (Link + Code), Einrichtungs-Assistent, Posteingang, Detailseite,
      Status ändern, Terminvorschläge (+ Auswahl auf der Status-Seite), Push, Status-E-Mails, Löschen
- [ ] **3 – Angebote:** Editor, PDF, Versand, Annehmen/Ablehnen auf der Status-Seite, Rechnungs-PDF
- [ ] **4 – Betriebsprofil & Teilen:** Logo, Farben, Gewerke, PLZ-Gebiet, Rechtstexte, QR-Code, Druckvorlagen, PWA-Feinschliff
- [ ] **5 – Abschluss:** Tests erweitern, Barrierefreiheit prüfen, README fertigstellen
