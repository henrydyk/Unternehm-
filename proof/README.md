# Proof

Social-App für Sport: Posten geht nur nach einer echten, nachgewiesenen Aktivität.
Aktueller Stand: **Prototyp (Schritt 0)**. Alle Daten bleiben auf deinem Handy, es gibt noch keinen Server.

| Schritt | Inhalt | Status |
| --- | --- | --- |
| 0 | Setup, Onboarding (18+), Tabs, Testnutzer, Feed (nur lesen), Profil, Einstellungen | ✅ fertig |
| 1 | Aktivität tracken + verifizieren (GPS, Gym simuliert, Sportplatz-Check-in) | offen |
| 2 | Proof-Post: Doppelfoto, Stats-Karte, gekürzte Route | offen |
| 3 | Feed: Reaktionen, Kommentare, Melden, Blockieren | offen |
| 4 | Freunde, Streaks, Challenges | offen |
| 5 | Supabase (echter Server) | offen |
| 6 | Development Build, Login, Health, Stores | offen |

## Ohne Installation ansehen

Es gibt eine klickbare Vorschau im Browser (für dich privat):
https://claude.ai/artifact/VWcYC2UFHQkNP3tspo6WkD

Das ist die Web-Version derselben App. Kamera, GPS und Health gehen dort nicht, und
die Daten können beim Neuladen zurückgesetzt werden. Für den echten Test (ab Schritt 1)
brauchst du Expo Go auf dem Handy, siehe unten.

## Voraussetzungen

- **Node.js LTS** auf deinem Computer: https://nodejs.org (den grünen „LTS“-Button nehmen)
- **Expo Go** auf deinem Handy (App Store / Google Play)
- Handy und Computer im **selben WLAN**. Falls das nicht klappt (z. B. Firmen- oder Uni-WLAN): `npx expo start --tunnel`

## Starten

1. Code holen (einmalig). Im Terminal:
   ```sh
   git clone https://github.com/henrydyk/Unternehm-.git
   cd Unternehm-
   git checkout claude/trusting-pascal-i4pnim
   cd proof
   ```
   Ohne git: Auf GitHub den Branch `claude/trusting-pascal-i4pnim` auswählen → „Code“ → „Download ZIP“, entpacken, im Terminal in den Ordner `proof` wechseln.
2. Pakete installieren (einmalig, dauert 1–2 Minuten):
   ```sh
   npm install
   ```
3. App starten:
   ```sh
   npx expo start
   ```
4. QR-Code scannen: **iPhone** mit der Kamera-App, **Android** direkt in Expo Go.

Beenden mit `Ctrl + C` im Terminal.

## Testnutzer

Auf dem Startbildschirm „Als Testnutzer starten“ wählen:

| Nutzer | Sport | Streak | Freunde |
| --- | --- | --- | --- |
| `lena.laeuft` | Laufen | 12 | jonas_rad, mia.lifts, can.kickt (+ offene Anfrage von sophie.moves) |
| `jonas_rad` | Rad | 4 | lena.laeuft, mia.lifts |
| `mia.lifts` | Gym | 27 | lena.laeuft, jonas_rad, sophie.moves |
| `can.kickt` | Fußball | 2 | lena.laeuft, sophie.moves |
| `sophie.moves` | Laufen + Gym | 0 (gerissen) | mia.lifts, can.kickt |

Jeder sieht nur Posts von sich und bestätigten Freunden. Reaktionen und Kommentare
von Leuten, mit denen du nicht befreundet bist, siehst du nicht.

**Testdaten neu laden:** Profil → Zahnrad → „Dev: Testdaten neu laden“. Die Beispiel-Posts
werden dann wieder auf „gerade eben“ gesetzt (Streaks reißen sonst nach zwei Tagen).

## Umgebungsvariablen

Kopiere `.env.example` nach `.env` (die `.env` wird nie committet):

| Variable | Bedeutung |
| --- | --- |
| `EXPO_PUBLIC_DATA_BACKEND` | `local` (Prototyp, Standard) oder `supabase` (ab Schritt 5) |
| `EXPO_PUBLIC_SUPABASE_URL` | ab Schritt 5 |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | ab Schritt 5 |

## Für Entwickler

```sh
npm run check     # Typecheck + Lint + Unit-Tests (muss vor jedem Commit grün sein)
npm test          # nur Unit-Tests (Vitest)
npm run test:db   # Supabase-Migration + RLS-Tests gegen ein lokales Wegwerf-Postgres (braucht PostgreSQL 15+)
npx expo-doctor   # prüft Paketversionen
npm run preview:web  # baut die Browser-Vorschau nach dist/preview (relative Pfade, Dev-Schalter sichtbar)
```

Aufbau und Regeln: siehe [`CLAUDE.md`](./CLAUDE.md). Kurz:

- `src/app/` – nur Screens (Expo Router)
- `src/data/DataStore.ts` – einzige Schnittstelle für Daten; `local/` = Prototyp, später `supabase/`
- `src/verification/` – reine Prüf-Logik ohne React Native (läuft später auch auf dem Server)
- `supabase/migrations/` – Datenbankschema inkl. Row Level Security

## Supabase-Setup

Kommt in Schritt 5 (kostenloser Free Tier reicht zum Start).

## Builds für TestFlight und Play Store

Kommt in Schritt 6. Kosten: Apple Developer Program 99 $/Jahr, Google Play Console einmalig 25 $.
