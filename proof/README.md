# Proof

Social-App für Sport: Posten geht nur nach einer echten, nachgewiesenen Aktivität.
Aktueller Stand: **Prototyp (Schritt 4)**. Alle Daten bleiben auf deinem Handy, es gibt noch keinen Server.

| Schritt | Inhalt | Status |
| --- | --- | --- |
| 0 | Setup, Onboarding (18+), Tabs, Testnutzer, Feed (nur lesen), Profil, Einstellungen | ✅ fertig |
| 1 | Aktivität tracken + verifizieren (GPS, Gym simuliert, Sportplatz-Check-in) | ✅ fertig |
| 2 | Proof-Post: Doppelfoto, Stats-Karte, gekürzte Route | ✅ fertig |
| 3 | Feed: Reaktionen, Kommentare, Melden, Blockieren | ✅ fertig |
| 4 | Freunde, Streaks, Challenges | ✅ fertig |
| 5 | Supabase (echter Server) | offen |
| 6 | Development Build, Login, Health, Stores | offen |

## Ohne Installation ansehen

Es gibt eine klickbare Vorschau im Browser (für dich privat):
https://claude.ai/artifact/VWcYC2UFHQkNP3tspo6WkD

Das ist die Web-Version derselben App. Health geht dort nicht, GPS und Kamera meist auch
nicht, statt der Karte siehst du nur die Linie der Route, und die Daten können beim
Neuladen zurückgesetzt werden. Ausprobieren kannst du trotzdem alles: Start → „Dev:
Testroute abspielen“ → „Proof posten“ → „Dev: Testfotos verwenden“. Für den echten Test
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
| `jonas_rad` | Rad | 4 | lena.laeuft, mia.lifts (+ offene Anfrage von can.kickt) |
| `mia.lifts` | Gym | 27 | lena.laeuft, jonas_rad, sophie.moves |
| `can.kickt` | Fußball | 2 | lena.laeuft, sophie.moves |
| `sophie.moves` | Laufen + Gym | 0 (gerissen) | mia.lifts, can.kickt |

Jeder sieht nur Posts von sich und bestätigten Freunden. Reaktionen und Kommentare
von Leuten, mit denen du nicht befreundet bist, siehst du nicht.

Challenges in den Testdaten: „Proof-Woche“ (von lena, Can ist eingeladen), „Kilometer-Krieg“
(von jonas, Mia ist eingeladen) und „Winter Arc“ für nächste Woche (von lena, Jonas und Mia
sind eingeladen).

**Testdaten neu laden:** Profil → Zahnrad → „Dev: Testdaten neu laden“. Die Beispiel-Posts
werden dann wieder auf „gerade eben“ gesetzt (Streaks reißen sonst nach zwei Tagen).

## Aktivität testen (Schritt 1)

**Am Schreibtisch:** Tab „Start“ → unten „Dev: Testroute abspielen“. Dort spielst du
aufgezeichnete Aktivitäten ein, die genauso geprüft werden wie echte:

| Testfall | Erwartet |
| --- | --- |
| Lauf 6 km, Tour 12 km, 85 Min. auf dem Platz, Gym „Besteht“ | ✓ Verifiziert |
| Autofahrt, Stop-and-go | ✕ sieht nach Auto aus |
| GPS-Sprung | ✕ zu viel unplausible Strecke |
| Fake-GPS | ✕ Fake-GPS erkannt |
| Zu kurz | ✕ unter 2 km und unter 15 Min. |
| Check-in außerhalb, Zu früh gegangen | ✕ nicht auf dem Platz |
| Gym: Von Hand, Puls niedrig, Kein Puls, Zu kurz, Zu alt | ✕ mit dem passenden Grund |

**Draußen:** Start → Laufen oder Radfahren → warten, bis oben „GPS gut“ steht → Start.
Zum Beenden den roten Button **gedrückt halten**. Die App muss dabei offen bleiben
(Expo Go zeichnet im Hintergrund nicht auf). Laufen zählt ab 2 km **oder** 15 Minuten in
Bewegung, Rad ab 5 km.

**Sportplatz:** Start → Fußball / Teamsport. Die App sucht Sportplätze aus OpenStreetMap
im Umkreis von 500 m. Einchecken geht nur auf dem Platz. Danach fragt die App alle 3 Minuten
den Standort ab; nach mindestens 45 Minuten und mit 80 % der Abfragen auf dem Platz ist der
Check-in verifiziert.

**Gym:** Die Workouts sind im Prototyp simuliert (echte Health-Daten brauchen einen
Development Build, Schritt 6). Unter „Dev: Testfall“ wählst du, welches Workout erscheint.

## Proof posten (Schritt 2)

1. Nach einer verifizierten Aktivität auf dem Ergebnis-Screen **„Proof posten“** tippen.
   Das geht nur innerhalb von **1 Stunde** nach der Prüfung und nur **einmal** pro Aktivität.
2. Kamera erlauben. Erst ein Foto mit der **Rückkamera** (zeig, wo du bist). Danach schaltet
   die App auf die **Frontkamera** um und macht nach gut einer Sekunde **von selbst** das
   zweite Foto. Fotos aus der Galerie gehen nicht.
3. In der Vorschau siehst du Doppelfoto, Stats-Karte mit „Verifiziert“ und bei Lauf/Rad die
   Route auf der Karte. Start und Ziel sind um je 300 m gekürzt, unter 1 km gibt es keine Karte.
4. **„Posten“** → du landest im Feed, dein Proof steht oben. Im Profil zählt er bei „Proofs“
   mit, und die Streak steigt (höchstens einmal pro Tag: ein zweiter Proof am selben Tag
   zählt nicht doppelt).

Die Fotos bleiben nur auf deinem Handy (im App-Speicher, nicht in deiner Galerie).

## Feed: reagieren, kommentieren, melden, blockieren (Schritt 3)

- **Reagieren:** Unter jedem Proof stehen 🔥 💪 👏 ⚡. Antippen gibt die Reaktion, nochmal
  antippen nimmt sie zurück. Pro Person zählt jedes Emoji einmal, mehrere Emojis gehen.
- **Kommentieren:** Sprechblase antippen → Kommentare lesen und schreiben (1–500 Zeichen).
  Eigene Kommentare kannst du löschen, auf deinen eigenen Posts auch die von anderen.
- **Profil ansehen:** Name oder Bild antippen (im Feed und bei Kommentaren). Du siehst nur
  Profile von Freunden.
- **Melden:** ⋯ an einem Post, Kommentar oder Profil → „Melden“ → Grund wählen. Die Person
  erfährt nicht, wer gemeldet hat. Im Prototyp wird die Meldung nur gespeichert, geprüft
  wird sie erst mit dem Server (Schritt 5).
- **Blockieren:** ⋯ → „… blockieren“ → bestätigen. Die Freundschaft endet, ihr seht nichts mehr
  voneinander (Posts, Kommentare, Reaktionen). Aufheben: Profil → Zahnrad → „Blockierte Nutzer“.
  Befreundet seid ihr danach nicht wieder automatisch.

## Freunde, Streaks, Challenges (Schritt 4)

- **Freunde:** Feed oder Profil → Personen-Symbol oben rechts. Dort steht dein Benutzername
  zum Teilen. Suchen geht nur mit dem **genauen** Namen (Profile sind privat, es gibt keine
  Vorschläge). Anfragen kannst du annehmen, ablehnen oder zurückziehen. Ein roter Punkt am
  Symbol zeigt neue Anfragen. Freundschaft beenden: Profil des Freundes → ⋯.
- **Streak:** Ein Tag (deutsche Zeit) ohne Proof setzt sie auf 0, ohne Ruhetage. Im Profil und
  auf „Start“ siehst du, ob du heute schon dran warst. Wenn nicht, läuft ein Countdown bis
  Mitternacht.
- **Challenges:** Tab „Challenges“ → ＋. Name, was zählt (Kilometer, Minuten oder Anzahl
  Proofs), diese oder nächste Woche, Freunde einladen. Eingeladene sehen die Rangliste erst,
  wenn sie „Mitmachen“ tippen. Es zählen nur Proofs (verifizierte Aktivität **mit** Post),
  Montag bis Sonntag. Wer die Challenge erstellt hat, kann sie löschen, alle anderen können
  sie verlassen.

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
Für die Karte im Android-Build braucht es außerdem einen Google-Maps-API-Key (in Expo Go
nicht nötig).
