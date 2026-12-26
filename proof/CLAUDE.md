# Proof – Projektbriefing für Claude Code

Expo-spezifische Regeln: @AGENTS.md

Du baust **Proof**: eine Social-App für Sport, in der man nur posten kann, wenn eine echte Aktivität nachgewiesen ist. Kein Fake, keine gestellten Gym-Selfies.
Antworte dem Nutzer (Tim) auf Deutsch und duze ihn. Code, Bezeichner und Commits auf Englisch.

Tim ist kein Entwickler. Erkläre ihm nach jedem Schritt in einfachen Worten, was fertig ist und wie er es testet.

## 1. Feste Entscheidungen (nicht erneut fragen)

| Thema | Entscheidung |
| --- | --- |
| Mindestalter | **16+** (bis Dezember 2026 18+, siehe Entscheidungslog). Geburtsdatum im Onboarding, unter 16 wird blockiert. Keine Eltern-Flows. |
| Zielgruppe | 16–25, sportlich aktiv |
| Accounts | Tim hat **keine** Accounts (kein Supabase, kein Apple Developer). Zuerst **Prototyp-Modus** ohne Backend. |
| Testen | **Expo Go** auf Tims Handy. Native Module, die Expo Go nicht kann, werden im Prototyp simuliert. |
| Sportplätze (Teamsport) | **OpenStreetMap**, zur Laufzeit über die Overpass API (`leisure=pitch`, `leisure=sports_centre`) im Umkreis von 500 m |
| Streak | **Hart**: ein Kalendertag (Europe/Berlin) ohne verifizierten Proof-Post setzt die Streak auf 0. Keine Ruhetage, kein Freeze. |
| GPS-Rohdaten | Nur privat und nur zur Prüfung. Automatisch löschen nach **7 Tagen**. Öffentlich sichtbar ist nur die gekürzte Route. |
| Fotos | Erst Rückkamera, dann Frontkamera, direkt nacheinander. **Kein** Galerie-Upload, kein Image-Picker. |
| Design | Dunkles Theme, große Zahlen, wenig Text, schnell. Sprache Deutsch (Strings zentral in `src/i18n/de.ts`, damit Englisch später leicht kommt). |

**Bewusst NICHT im MVP:** Direktnachrichten, Videos, Bezahlfunktionen, Marken-Challenges. (Den öffentlichen Entdecken-Feed und gesponserte Challenges hat Tim im Dezember 2026 doch gewünscht, siehe Entscheidungslog.)

## 2. Stack

- **Expo SDK 58**, React Native, TypeScript (strict)
- **Expo Router** mit Routen in `src/app/`, Pfad-Alias `@/*` → `src/*`
- `expo-location` (foreground, `watchPositionAsync`), `expo-camera` (`CameraView`, `useCameraPermissions`), `react-native-maps`, `@react-native-async-storage/async-storage`, `expo-keep-awake`, `expo-haptics`
- Später: Supabase (Auth, Postgres, Storage, Realtime), Health über `react-native-health` / Health Connect, Expo Notifications, Apple/Google-Login. Das alles braucht einen **Development Build**, nicht Expo Go.

### Wichtig: Expo hat sich geändert

- Verlass dich nicht auf dein Trainingswissen. Lies vor jeder Expo-API die passende Doku: https://docs.expo.dev/llms.txt und https://docs.expo.dev/versions/v58.0.0/
- Pakete **immer** mit `npx expo install <paket>` installieren, nie mit `npm install <paket>`.
- In SDK 58 gilt für Expo Router: `initialRouteName` ist entfernt (stattdessen `unstable_settings.anchor`), in Tabs erscheinen nur deklarierte Screens (`href: null` zum Verstecken), und `useRouter()` ist dem modulweiten `router` vorzuziehen. Auf iOS 26 sind Header standardmäßig transparent. Setze deshalb `headerShown: false` und baue eigene Header.
- `ios/` und `android/` niemals von Hand anlegen.
- Vor jedem „fertig“: `npx tsc --noEmit`, `npx expo lint` und die Unit-Tests müssen grün sein (`npm run check`).

## 3. Architektur

```
src/
  app/                  # nur Routen (Expo Router)
    _layout.tsx         # Root: Onboarding-Guard (Stack.Protected)
    onboarding/         # Alter, Benutzername, Sportarten
    (main)/             # Tabs: feed (index), friends, challenges, profile
    start.tsx           # Sportart wählen (ohne Leiste)
    day/ recap/ share/  # Tages-Proofs, Monatsrückblick, Story
    react/ reactions/   # Live-Reaktion (Selfie) und alle Selfies eines Posts
    activity/           # live, result
    post/               # camera, preview
    settings/           # privacy, blocked, delete-account
  components/           # UI-Bausteine (BigNumber, StatCard, ProofBadge, …)
  theme/                # Farben, Typo, Abstände (dunkel)
  i18n/de.ts
  data/
    DataStore.ts        # Interface für ALLE Datenzugriffe
    local/              # AsyncStorage-Implementierung (Prototyp)
    supabase/           # später; gleiche Schnittstelle
    seed.ts             # 5 Testnutzer, Freundschaften, Beispiel-Posts
  verification/         # reine TS-Funktionen, ohne React/Expo-Imports
    geo.ts              # haversine, point-in-polygon, Distanz
    gps.ts              # Lauf/Rad-Prüfung
    health.ts           # Gym-Prüfung
    checkin.ts          # Teamsport-Prüfung
    privacy.ts          # Route um 300 m kürzen
    streak.ts
    rules.ts            # alle Schwellenwerte zentral
    __tests__/
  services/
    tracking.ts         # expo-location-Wrapper
    overpass.ts         # OSM-Sportplätze
    health/             # Interface + SimulatedHealthProvider (Prototyp)
supabase/
  migrations/           # SQL inkl. RLS, schon jetzt schreiben
```

**Regel:** Screens sprechen nur mit `DataStore`, nie direkt mit AsyncStorage oder Supabase. Später tauscht eine Umgebungsvariable (`EXPO_PUBLIC_DATA_BACKEND=local|supabase`) die Implementierung.

**Regel:** `src/verification/` hat keine Abhängigkeiten zu React Native (und keine `@/`-Imports, nur relative). Dasselbe Modul läuft später unverändert als Supabase Edge Function (Deno). Die Prüfung auf dem Client ist nur eine Vorschau, verbindlich ist ab Schritt 5 der Server.

## 4. Datenmodell

Im Prototyp lokal gleich aufgebaut, als SQL in `supabase/migrations/`.

- `profiles`: id, username (unique), birthdate, favorite_sports[], streak_current, streak_best, last_proof_date, created_at
- `friendships`: requester_id, addressee_id, status (`pending|accepted`), created_at. Nur gegenseitig bestätigt.
- `blocks`: blocker_id, blocked_id
- `activities`: id, user_id, sport, source (`gps|health|checkin`), started_at, ended_at, duration_s, distance_m, avg_pace_s_per_km, status (`pending|verified|rejected`), reject_reasons[], venue_id
- `tracks_raw`: activity_id, points (jsonb: lat, lng, ts, accuracy, speed, mocked), expires_at = created_at + 7 Tage. **Nur für den Besitzer und den Server.**
- `tracks_public`: activity_id, polyline (gekürzt)
- `venues`: osm_id, name, sport, polygon (geojson)
- `posts`: id, activity_id (**unique**), user_id, photo_back_path, photo_front_path, created_at
- `reactions`: post_id, user_id, emoji. Ein Eintrag pro Nutzer und Emoji.
- `comments`: id, post_id, user_id, text, created_at
- `reports`: id, reporter_id, target_type (`post|comment|profile`), target_id, reason, created_at
- `challenges`: id, name, metric (`distance|minutes|proofs`, seit Dezember 2026 auch `days`), week_start, week_end, created_by
- `challenge_members`: challenge_id, user_id

### Row Level Security (Pflicht)

- Profile sind standardmäßig privat. Sichtbar sind nur der eigene Benutzername und der von bestätigten Freunden. Für die Freundessuche gibt es eine Suche, die exakt nach Benutzernamen sucht und nichts außer dem Namen zurückgibt.
- Posts, Kommentare, Reaktionen und Aktivitäten sind sichtbar, wenn sie von mir stammen oder von einem bestätigten Freund **und** keine Blockierung in irgendeiner Richtung besteht. (Ergänzung: Posts haben eine Sichtbarkeit, siehe Entscheidungslog.)
- `tracks_raw` ist nur für den Besitzer lesbar. Schreiben darf nur die Edge Function.
- Storage-Bucket `proofs` ist privat, Zugriff per signierter URL nach derselben Freundeslogik.

## 5. Anti-Cheat-Regeln

Alle Werte stehen zentral in `rules.ts`. Jede Ablehnung liefert einen verständlichen deutschen Grund.

### Laufen und Radfahren (GPS)

- Punkte mit `accuracy` > 30 m verwerfen
- Höchsttempo pro Segment: Laufen 25 km/h, Rad 60 km/h
- Sprung: mehr als 200 m in weniger als 5 s ist ein unplausibles Segment
- Autofahrt: mindestens 60 s am Stück schneller als 30 km/h (beim Laufen) oder ein Stop-and-go-Muster ist unplausibel
- `mocked === true` lehnt die Aktivität sofort ab
- Mehr als 10 % der Strecke unplausibel lehnt die Aktivität ab, unplausible Segmente zählen nicht zur Distanz
- Mindestens: Laufen 2 km **oder** 15 min, Rad 5 km (seit Dezember 2026 auch 20 min, siehe Entscheidungslog „Jeden Tag ein bisschen“)
- Das Display bleibt an (`expo-keep-awake`). In Expo Go gibt es kein Tracking im Hintergrund: Tim muss die App offen lassen. Weise im UI darauf hin.

### Gym (Health)

- Im Prototyp: `SimulatedHealthProvider` erzeugt ein Workout mit Herzfrequenz-Samples. Ein Dev-Schalter erzeugt auch Fälle, die bestehen und die abgelehnt werden.
- Regeln: von Hand eingetragene Workouts zählen nicht (HealthKit `HKMetadataKeyWasUserEntered`, Health Connect `recordingMethod` manual). Es müssen Herzfrequenz-Samples vorhanden sein, die durchschnittliche Herzfrequenz muss mindestens 90 bpm betragen. Mindestdauer 20 min. Das Workout darf höchstens 2 h vor dem Post geendet haben.

### Teamsport (Check-in)

- Der Check-in ist nur innerhalb des OSM-Polygons möglich (Toleranz 30 m)
- Standortabfrage alle 3 min während der Session
- Mindestdauer ~~45 min~~ 20 min (Entscheidungslog „Jeden Tag ein bisschen“), mindestens 80 % der Abfragen innerhalb der Fläche

### Allgemein

- Ein Post ist nur innerhalb von 1 h nach der Verifizierung möglich, pro Aktivität genau ein Post
- Kamera nur live, kein Galerie-Zugriff
- Das Badge heißt „Verifiziert“, nicht „garantiert echt“

### Datenschutz der Route

- Start und Ende der öffentlichen Route werden immer um je 300 m gekürzt, gemessen entlang der Strecke
- Ist die Route kürzer als 1 km, wird keine Karte gezeigt, nur die Stats
- Kein Live-Standort für andere, niemals

## 6. Screens

1. **Onboarding**: Geburtsdatum (16+-Prüfung), Benutzername, Lieblingssportarten. Im Prototyp statt Login: „Als Testnutzer starten“ und Auswahl eines der 5 Seed-Nutzer.
2. **Feed**: nur Freunde, Doppelfoto, Stats-Karte, Badge, Emoji-Reaktionen, Kommentare, ⋯-Menü mit Melden und Blockieren
3. **Start**: Sportart wählen (Laufen, Rad, Gym, Fußball/Teamsport)
4. **Live**: Zeit, Distanz und Tempo in großen Zahlen, Stopp-Button mit langem Drücken
5. **Ergebnis**: ✓ verifiziert oder ✕ abgelehnt mit Gründen. Bei Erfolg: „Proof posten“.
6. **Kamera**: Rückkamera, dann Frontkamera, dann Vorschau
7. **Post-Vorschau**: Doppelfoto, Stats-Karte, gekürzte Route, Badge, Button „Posten“
8. **Profil**: Streak als riesige Zahl, beste Streak, eigene Posts. Melden/Blockieren bei fremden Profilen.
9. **Freunde**: Suche nach Benutzernamen, Anfragen senden, annehmen und ablehnen
10. **Challenges**: Wochen-Challenge in einer Freundesgruppe, Rangliste
11. **Einstellungen**: Datenschutzerklärung (Platzhaltertext, als solcher markiert), Blockliste, **Account löschen** (löscht alle Daten des Nutzers, im Prototyp lokal)

## 7. Reihenfolge

Arbeite strikt in dieser Reihenfolge. Nach jedem Schritt stoppst du und gibst Tim:

- 3–5 Sätze, was fertig ist
- eine nummerierte Anleitung zum Testen auf dem Handy mit Expo Go
- was bekannt noch nicht geht

Starte den nächsten Schritt erst nach seinem OK.

- **Schritt 0 – Setup** ✅: Expo-Projekt (SDK 58, blank-typescript), Expo Router in `src/app`, dunkles Theme, Tabs, `DataStore`-Interface plus lokale Implementierung, Seed mit 5 Testnutzern (unterschiedliche Sportarten, Freundschaften untereinander, je 2–3 Beispiel-Posts mit Platzhalterbildern und Streaks), Onboarding mit 18+-Prüfung.
- **Schritt 1 – Aktivität tracken und verifizieren** ✅: Komplettes `verification/`-Modul mit Unit-Tests (Vitest). Tests mindestens für: gültiger Lauf, Autofahrt, GPS-Sprung, Mock-Location, zu kurz, 300-m-Kürzung, Health von Hand eingetragen, Check-in außerhalb des Platzes. Dazu Live-Tracking-Screen, Overpass-Abfrage für Sportplätze, simulierter Health-Provider und der Ergebnis-Screen. Auf dem Ergebnis-Screen gibt es zusätzlich einen Dev-Button „Testroute abspielen“, der eine aufgezeichnete Route einspielt, damit Tim die Prüfung am Schreibtisch testen kann.
- **Schritt 2 – Proof-Post** ✅: Kamera-Flow, Stats-Karte, Proof-Badge, gekürzte Route auf der Karte, Speichern im DataStore.
- **Schritt 3 – Feed** ✅: Feed nur von Freunden, Reaktionen, Kommentare, Melden und Blockieren überall.
- **Schritt 4 – Freunde, Streaks, Challenges** ✅: Freundschaftsanfragen, Streak-Berechnung (hart, Europe/Berlin), Wochen-Challenges mit Rangliste.
- **Schritt 5 – Supabase** 🟡 (gebaut und gegen den lokalen Stack getestet; Einspielen ins echte Projekt wartet auf Tims Account): Erst wenn Tim einen Account hat. Erkläre ihm Schritt für Schritt das Anlegen des Projekts im Free Tier. Dann Migrationen mit RLS, Storage, Edge Function `verify-activity` (nutzt `src/verification`), Cron für das Löschen nach 7 Tagen, `SupabaseDataStore`, Realtime für den Feed.
- **Schritt 6 – Development Build und Stores**: Apple/Google-Login, echte Health-Integration, Hintergrund-Tracking, Push über Expo Notifications, `eas.json` und Builds für TestFlight und den Play Store.

## 8. README

Halte `README.md` (in diesem Ordner) laufend aktuell, auf Deutsch: Voraussetzungen, Start, Umgebungsvariablen (`.env.example`), Supabase-Setup und Store-Builds, sobald relevant (Kosten nennen: Apple 99 $/Jahr, Google einmalig 25 $).

## 9. Arbeitsregeln

- Frag Tim nicht nach Dingen, die in diesem Briefing entschieden sind
- Frag nur, wenn eine Entscheidung teuer rückgängig zu machen ist, und dann mit einer Empfehlung
- Keine Secrets in den Code, `.env` gehört in `.gitignore`
- Kleine, saubere Commits pro Teilschritt
- Wenn du eine bessere technische Wahl siehst, begründe sie in 1–2 Sätzen, bevor du abweichst

## 10. Entscheidungslog (Ergänzungen zum Briefing)

- Die App liegt im Unterordner `proof/` des Repos (im Repo-Root liegt ein anderes Tool).
- Tabs kommen aus `expo-router/js-tabs` (der Export aus `expo-router` ist in SDK 58 veraltet).
- `activities` hat zusätzlich `avg_heart_rate_bpm` und `active_energy_kcal` (für die Gym-Stats-Karte) sowie `verified_at` (für die 1-h-Postregel).
- `birthdate` ist per Spaltenrechten nie über die API lesbar (RLS kann keine Spalten verstecken). Streak-Zähler schreibt nur der Server (Trigger auf `posts`).
- Hilfsfunktionen für RLS (`are_friends`, `can_see`, …) liegen im nicht exponierten Schema `private`, damit niemand per API fremde Freundschaften abfragen kann.
- Offene Freundschaftsanfragen liefert `friend_requests()` nur mit Benutzernamen.
- Europe/Berlin-Datum wird in `verification/time.ts` per EU-Sommerzeitregel berechnet (nicht per `Intl`), damit Hermes, Node und Deno identisch rechnen.
- Bei einer Eingabe unter dem Mindestalter merkt sich das Gerät nur die Sperre, nicht das Datum. Im Dev-Modus gibt es einen Reset-Link.
- RLS-Tests: `npm run test:db` spielt die Migration in den lokalen Supabase-Stack ein (`npx supabase start`, braucht Docker) und führt `supabase/tests/rls.test.sql` aus. `npm run test:integration` testet Edge Functions und `SupabaseDataStore` gegen denselben Stack. Die Tests holen URL und Schlüssel per `supabase status`, im Repo steht kein Schlüssel (GitHub Push Protection blockt auch die lokalen Demo-Keys).
- Supabase CLI ist devDependency (fest 3.6.0), Konfiguration in `supabase/config.jsonc`. `supabase/seed.sql` gilt nur lokal (Test-Sportplatz `way/0000001`). Lokal sind 1000 anonyme Anmeldungen pro Stunde erlaubt (für die Tests), gehostet bleibt es bei 30.
- Die Edge Runtime (Deno) braucht Imports mit `.ts`-Endung. Deshalb importiert `src/verification` intern mit `.ts` (`allowImportingTsExtensions`), und `npm run sync:functions` kopiert die Dateien nach `supabase/functions/_shared/verification`. `npm run check` schlägt fehl, wenn die Kopie veraltet ist. Die Kopie nie von Hand ändern.
- `src/verification/submission.ts` ist für App und Server gleich: `parseActivitySubmission` prüft fremdes JSON (Grenzen in `SUBMISSION_LIMITS`), `evaluateSubmission` bewertet. Der LocalDataStore nutzt dieselbe Funktion mit der Handy-Uhr.
- Uhr-Check `time_mismatch` (`RULES.submission`, nicht im Briefing beziffert): Eine Aktivität darf nach Server-Uhr höchstens 5 min in der Zukunft und höchstens 24 h in der Vergangenheit enden. Für Gym gilt nur die Zukunft, weil es dort schon die 2-h-Regel gibt.
- Sportplatz beim Check-in: Der Server nimmt das Polygon aus `venues` (schreibt nur der Server, immer aus OSM), sonst fragt er Overpass nach der OSM-ID (nur `leisure=pitch|sports_centre`). Kennt OSM den Platz nicht, lautet der Grund `venue_unknown`. Ist Overpass nicht erreichbar, prüft er mit dem Polygon vom Handy, speichert es nicht und schreibt eine Warnung ins Log.
- Accounts: anonyme Supabase-Konten bis Apple/Google in Schritt 6 (lassen sich dann verknüpfen). Grund: Der eingebaute Mailversand von Supabase schickt nur an Team-Mitglieder, und so speichert Proof keine E-Mail. Eine Session ohne Profil ist ein abgebrochenes Onboarding; `createProfile` nutzt sie weiter, `purge_abandoned_signups()` löscht sie nach einem Tag. Ist das Handy beim Start offline, gilt die gespeicherte Session. Mit Supabase gibt es kein Abmelden (das Konto käme nicht zurück), keine Testnutzer, keine Testfotos und keine Check-in-Testrouten.
- Fotos liegen genau unter `<user>/<post-id>/back.jpg` bzw. `front.jpg`. Das erzwingen die Storage-Policy und die Posts-Policy. Hochladen geht erst mit Profil. Die App wählt die Post-ID, weil die Fotos vor dem Post hochgeladen werden. Angezeigt werden sie per signierter URL (1 h gültig, im DataStore gecacht).
- `delete-account` (Edge Function): löscht zuerst die Fotos über die Storage-API, dann Meldungen über den Nutzer (`purge_reports_about_user`), dann den Auth-User. Alles andere geht per Cascade.
- pg_cron (UTC): `purge-expired-tracks` stündlich um :07, `reset-broken-streaks` stündlich um :03, `purge-abandoned-signups` täglich um 04:13.
- Realtime: `posts` ist in der Publication `supabase_realtime`. `DataStore.subscribeToFeed` meldet neue Posts von Freunden (lokal ein No-op), der Feed zeigt dann „Neue Proofs“.
- Einspielen ins echte Projekt: Eine direkte Datenbankverbindung (TCP) geht aus der Cloud-Umgebung nicht. Claude spielt deshalb über die Management API (HTTPS) ein und deployt die Functions mit `supabase functions deploy --use-api`. Dafür braucht es Tims Access Token, nur über das sichere Formular, nie im Chat.
- Browser-Vorschau für Tim (ohne Installation): `npm run preview:web` baut einen Web-Export mit relativen Pfaden. Dafür sind Async Routes im Web aus (`asyncRoutes.web: false`, ein einziges Bundle). Web ist keine Zielplattform, nur Vorschau.
- `EXPO_PUBLIC_PREVIEW=1` zeigt die Dev-Schalter auch im Vorschau-Build (`src/lib/devTools.ts`). Speicher fällt auf In-Memory zurück, wenn `localStorage` gesperrt ist (`src/data/safeStorage.ts`).
- Ablehnungsgründe sind Codes mit Zahlen (`RejectReason` in `verification/reasons.ts`, in der DB `reject_reasons jsonb`). Den deutschen Text baut `src/lib/reasons.ts` aus `de.ts`. So bleibt `verification/` sprachfrei und läuft unverändert in Deno.
- GPS-Prüfung: Punkte werden auf Segmente von mindestens 5 s ausgedünnt (sonst macht GPS-Rauschen aus Stehen ein hohes Tempo). Beide Enden eines Sprungs (> 200 m in < 5 s) bleiben dabei erhalten.
- „15 min“ beim Laufen heißt 15 min **in Bewegung** (≥ 3 km/h), damit Herumstehen mit laufender App nicht zählt.
- Stop-and-go (nicht im Briefing beziffert): mindestens 3-mal aus < 5 km/h innerhalb von 15 s auf ≥ 25 km/h (Laufen) bzw. ≥ 45 km/h (Rad).
- Check-in: Fixes mit `accuracy` > 50 m zählen nie als „auf dem Platz“. Abfragen, die weniger als 0,8 × 3 min auseinanderliegen, zählen einmal; fehlende Abfragen zählen gegen den Anteil. Die erste Abfrage muss auf dem Platz sein.
- Android stempelt Fixes mit der GPS-Uhr. Damit eine von Hand verstellte Handyuhr nicht jeden Punkt aus dem Zeitfenster wirft, rechnen Live- und Check-in-Screen Start und Ende auf die Fix-Uhr um (`src/lib/fixClock.ts`). Verbindlich prüft ab Schritt 5 der Server mit eigener Zeit.
- Im Browser liefert expo-location gecachte Positionen (`maximumAge: Infinity`). `getCurrentFix()` wartet dort auf einen frischen Fix (nur Web, auf dem Handy ist der Fix schon frisch).
- Overpass war aus der Entwicklungsumgebung nicht erreichbar. Der Parser ist gegen das dokumentierte JSON-Format (`out tags geom`) mit Testdaten geprüft, der echte Abruf erst auf Tims Handy.
- Lokale GPS-Rohdaten (`tracksRaw`) werden beim Laden und bei jeder neuen Aktivität nach 7 Tagen gelöscht.
- Fotopfade sind relativ und haben dieselbe Form wie im Storage-Bucket: `<userId>/<postId>/back.jpg`. Lokal liegen die Dateien unter `documentDirectory/proofs/` (`src/data/local/devicePhotoStore.ts`), weil absolute Pfade sich auf iOS bei App-Updates ändern. Der DataStore liefert im `FeedItem` fertige Anzeige-URIs (`photos.back/front`), später signierte URLs.
- Die Frontkamera löst 1,2 s nach dem Umschalten von selbst aus, damit beide Fotos wirklich direkt nacheinander entstehen und das zweite nicht gestellt wird.
- `createPost` aktualisiert die Streak wie der SQL-Trigger (`streakAfterProof` in `verification/streak.ts`). Die 1-h-Regel und „ein Post pro Aktivität“ stehen in `verification/post.ts` und werden nach dem Kopieren der Fotos noch einmal geprüft (Doppeltipp).
- Karte: `react-native-maps` mit `userInterfaceStyle="dark"`, nicht interaktiv, auf Android `liteMode` (statisches Bild, gut für Listen). Im Web gibt es react-native-maps nicht: `RouteMap.web.tsx` zeichnet nur die Linie.
- Kamera-Plugin ohne Mikrofon (`microphonePermission: false`, `recordAudioAndroid: false`). Der Barcode-Scanner ist seit den Einladungs-Codes an (`barcodeScannerEnabled: true`). Im Web-Vorschau-Build werden Fotos verkleinert und als Data-URI in `localStorage` gehalten.
- Dev-Schalter „Testfotos verwenden“ (nur Dev/Vorschau) setzt Beispielbilder statt Kamerafotos ein, damit der Flow ohne Kamera testbar ist.
- Rad zeigt auf der Stats-Karte km/h statt min/km.
- Reaktionen sind fest **🔥 💪 👏 ⚡** (`REACTION_EMOJIS` in `src/data/types.ts`, als Check auch im SQL-Schema). Mehrere Emojis pro Person gehen, jedes einmal. Die Buttons stehen immer in derselben Reihenfolge.
- Kommentare werden getrimmt gespeichert, 1–500 Zeichen, gezählt wie Postgres (Code Points, ein Emoji = 1). Nur Leerzeichen/Zeilenumbrüche lehnt auch die Datenbank ab. Löschen darf der Autor und der Besitzer des Posts.
- Meldegründe sind Codes (`spam`, `harassment`, `nudity`, `violence`, `fake_activity`, `other`), der Text kommt aus `de.ts`. Melden geht für Posts und Kommentare, die man sieht, und für jedes Profil außer dem eigenen (später kommen auch Anfragen von Fremden). Nach dem Melden bietet die App direkt Blockieren an.
- Blockieren nur nach Bestätigung. Es beendet die Freundschaft (wie der SQL-Trigger), Aufheben stellt sie nicht wieder her. Blockiert man im Kommentar-Screen den Autor des Posts, geht es zurück zum Feed.
- ⋯-Menü und Bestätigungen sind ein eigenes Bottom Sheet auf Basis von RN `Modal` (`src/components/Sheet.tsx`), nicht `Alert`, weil `Alert` im Web nichts anzeigt und das dunkle Design nicht übernimmt.
- Kommentar-Eingabe: `KeyboardAvoidingView` mit `behavior="padding"` auf beiden Plattformen (Android ist edge-to-edge, laut Expo-Doku). `react-native-keyboard-controller` wäre besser, läuft aber nicht in Expo Go.
- Die SQL-Migration wird bis Schritt 5 direkt angepasst, weil sie noch nirgends eingespielt ist. Ab dem ersten echten Supabase-Projekt kommen Änderungen als neue Migration.
- Freundessuche: exakter, normalisierter Benutzername, nie man selbst, Blockierte (in beide Richtungen) gelten als „nicht gefunden“. Eine Anfrage an jemanden, der mich schon angefragt hat, nimmt dessen Anfrage an. Ablehnen, Zurückziehen und Freundschaft beenden löschen dieselbe Zeile.
- Streak: Angezeigt wird immer `effectiveStreak` (0, sobald ein Tag fehlt). Gespeichert setzt sie `public.reset_broken_streaks()` zurück (nur Server, ab Schritt 5 per pg_cron), lokal passiert das beim Laden.
- Challenges mit Einladung statt direkter Mitgliedschaft (`challenge_members.joined_at`, `null` = eingeladen): Die Gruppe sind Freunde der erstellenden Person, die untereinander nicht befreundet sein müssen. Deshalb sieht man Namen und Werte der anderen erst, wenn man selbst zugestimmt hat.
- Die Rangliste kommt aus `public.challenge_leaderboard()` (security definer, nur Benutzername und Wert, nur für beigetretene Mitglieder, Blockierte in beide Richtungen fehlen). Gezählt werden nur Proofs, datiert nach dem Berlin-Tag des Posts. Wochen gehen von Montag bis Sonntag. Die App bietet diese oder nächste Woche an, die Datenbank lehnt nur vergangene Wochen ab.
- Die erstellende Person kann eine Challenge nicht verlassen, nur löschen. Löscht sie ihren Account, bleibt die Challenge ohne Ersteller bestehen.
- Beispielbilder (Seed-Posts und Testfotos): `assets/seed/` erzeugt `scripts/make-seed-photos.py` (Pillow, unscharfe Sportszenen, keine echten Personen, keine Lizenzfragen). Die Frontkamera zeigt eine unscharfe Szene mit Personen-Symbol. Auf großen Fotos steht klein „Beispielbild“.
- Feed-Karte: „Verifiziert“ sitzt oben rechts auf dem Foto, die gekürzte Route steckt in der Stats-Karte (`StatCard route`), Posts trennt eine Haarlinie. Avatare sind getönte Kreise ohne Pink, Gym hat das Symbol `weight-lifter`.
- ~~Start ist im Tab-Bar ein Volt-Button.~~ (ersetzt durch das Redesign, siehe unten) Der Willkommens-Screen erklärt die drei Schritte. Sport-Kacheln nutzen kurze Namen (`sportsTile`).
- Sichtbarkeit pro Post (Tims Wunsch, ergänzt das Briefing): `public` | `friends` | `private` (`POST_VISIBILITIES`, SQL-Enum `post_visibility`), Standard `friends`. Die Voreinstellung steht in `profiles.default_post_visibility` und ist nur für den Besitzer lesbar (`my_profile()`).
- „Öffentlich“ heißt: sichtbar für alle ohne Blockierung in eine Richtung, auf dem Profil und unter „Entdecken“. Der Feed „Freunde“ bleibt bei mir und Freunden (`feed_posts()`). Das Profil Fremder bleibt privat: Name per `find_user_by_id()` (wie die Suche), keine Streak.
- Reagieren und kommentieren nur Besitzer und Freunde, auch bei öffentlichen Posts (`can_interact_with_post`, sonst `notAllowed`). Grund: keine Kommentare von Fremden, zumal seit dem Mindestalter 16 auch Minderjährige dabei sind. Das gilt auch, seit es Moderation gibt.
- „Nur ich“-Posts zählen für Streak und Challenge-Ranglisten (dort stehen nur Summen, keine Posts).
- Aktivität, gekürzte Route und Fotos folgen dem Post (`can_see_activity`, `can_see_photo`). Eine Aktivität ohne Post sieht nur der Besitzer. Das ist strenger als vorher (Freunde sahen sie), damit „Nur ich“ wirklich privat bleibt.
- Nur die Sichtbarkeit eines Posts lässt sich nachträglich ändern (Spaltenrecht `update (visibility)`). Realtime liefert auch öffentliche Posts Fremder, `subscribeToFeed` meldet nur die von Freunden.
- UI: Auswahl in der Post-Vorschau (`VisibilityPicker`), Voreinstellung in den Einstellungen, Ändern über ⋯ am eigenen Post oder Antippen im eigenen Profil (`OwnPostSheet`). Eigene Posts zeigen ihre Sichtbarkeit. Suchtreffer öffnen das Profil, Fremde sehen dort Name, Anfrage-Button und öffentliche Proofs.
- Entdecken-Feed (Tims Wunsch, hebt die Briefing-Ausnahme auf): Umschalter „Freunde | Entdecken“ oben im Feed. Entdecken zeigt die neuesten 50 öffentlichen Posts aller außer mir (`discover_posts()`, security invoker, Blockierungen filtert die Posts-Policy), auch die von Freunden. `FeedItem.canInteract` sagt, ob ich reagieren darf (in Supabase: der Autor-Embed ist da, die Profiles-Policy deckt genau mich und Freunde ab). Bei Fremden stehen statt Reaktionen „Nur Freunde reagieren“ und der Button „Anfrage senden“ bzw. „Annehmen“. Melden und Blockieren gehen wie überall über ⋯. Seed: Lenas 10-km-Lauf und Jonas’ ältere Radtour sind zusätzlich öffentlich.
- Einladen: Der Link ist `proof://add/<username>` (`Linking.createURL`, in Expo Go `exp://…/--/add/<username>`) und öffnet `src/app/add/[username].tsx`. Der Screen zeigt wie die Suche nur den Namen und den Anfrage-Button. Der QR-Code enthält denselben Link. Er wird mit `toqr` erzeugt (winziger Encoder ohne Abhängigkeiten, den auch die Expo CLI nutzt) und mit Views gezeichnet, ohne SVG-Bibliothek. Gescannt wird mit `CameraView` (`barcodeTypes: ['qr']`, `src/app/scan.tsx`). `usernameFromInvite` (`src/lib/invite.ts`) akzeptiert jedes Schema, aber nur `…/add/<gültiger Name>`. Ein Web-Link (`https://…`), der ohne App eine Seite zeigt, braucht eine eigene Domain und kommt mit Schritt 6. Ohne Profil führt der Onboarding-Guard zuerst ins Onboarding, der Link geht dabei verloren.
- Als Story teilen: `src/app/share/[postId].tsx` zeigt `StoryCard` (9:16, entworfen auf 360 × 640, skaliert), `src/services/storyShare.ts` nimmt sie mit `react-native-view-shot` als 1080 × 1920-PNG auf und übergibt sie an `expo-sharing` (beides in Expo Go). Nur eigene Posts. Ohne Route, weil eine Story öffentlich ist. Im Web gibt es `storyShare.web.ts` ohne Aufnahme: view-shot bräuchte dort `html2canvas-pro`, und die Web Share API teilt keine lokalen Dateien. Einstieg: ⋯ am eigenen Post bzw. Antippen im Profil öffnet `OwnPostSheet` (vorher `VisibilitySheet`) mit „Als Story teilen“ und der Sichtbarkeit.
- Formatierung: `.prettierrc.json` (einfache Anführungszeichen, 120 Zeichen) hält Prettier beim Stil der vorhandenen Dateien.
- Streak-Erinnerung: lokale Benachrichtigungen (`expo-notifications`, gehen laut Expo-Doku in Expo Go, Push vom Server erst mit Schritt 6). `planReminders` (`src/lib/reminders.ts`, getestet) plant 7 Abende zur gewählten vollen Stunde (18–22 Uhr Berlin, `berlinHourOn` rechnet die Sommerzeit ein), heute nur ohne Proof und mit der Streak im Text, danach allgemein. `src/services/reminders.ts` speichert An/Aus und Uhrzeit nur auf dem Gerät (AsyncStorage, Standard aus), lädt das Modul erst bei Nutzung (in Expo Go warnt es beim Import) und plant neu bei Anmeldung, wenn die App nach vorne kommt (`useReminderSync` im Root-Layout), nach jedem Post und nach jeder Änderung. IDs `streak-<Tag>`, Android-Kanal `streak`. Im Web gibt es nur `reminders.web.ts` ohne Funktion.
- Bestleistungen: `src/verification/records.ts` (getestet, läuft auch in Deno) definiert die Arten (längster/schnellster Lauf und Radtour, längstes Gym und Teamspiel). Ein Proof ist eine Bestleistung, wenn er alle früheren Proofs derselben Sportart schlägt (Gleichstand zählt nicht, der erste Proof schlägt nichts, Tempo erst ab 2 km). Gespeichert in `posts.records`: Das schreibt nur der Trigger `on_post_records()` (BEFORE INSERT, vergleicht mit allen eigenen Posts, auch privaten). Die App hat kein Spaltenrecht darauf, ein mitgeschickter Wert wird überschrieben. Der LocalDataStore und der Seed rechnen dasselbe. `getPersonalBests(userId)` sucht das Beste über die Posts, die ich sehen darf (Supabase: schlanke Abfrage ohne Fotos, höchstens 1000 Proofs). Angezeigt im eigenen Profil und bei Freunden, nicht bei Fremden (gehört zum privaten Profil wie die Streak).
- Proof-Kalender: ~~16 Wochen~~ (ersetzt durch den Monatskalender, siehe unten) im Profil (eigenes und Freunde, nicht Fremde). `getProofDays(userId, from)` liefert Berlin-Tage mit Proof ab `from`, auch von „Nur ich“-Posts (sie zählen für die Streak, die Freunde ohnehin sehen), nur Daten, keine Inhalte. In Supabase `public.proof_days()` (security definer, `private.can_see`). Dazu kommen die Tage der laufenden Streak (`streakDays`, nach der harten Regel hatte jeder davon einen Proof, auch wenn der Post später gelöscht wurde). Raster-Logik in `src/lib/calendar.ts` (getestet).
- Tests: Direkt nach `npm run test:db` (setzt die Datenbank neu auf) kann der erste `npm run test:integration` am Realtime-Test scheitern, weil Realtime sich erst neu verbindet. Der zweite Lauf ist grün.
- Abzeichen: Meilensteine 3/7/14/30/50/100/200/365 Tage (`src/lib/badges.ts`, getestet) nach `streakBest`, also nicht verlierbar. Der Fortschritt zum nächsten zählt die laufende Streak. Keine eigene Tabelle: alles folgt aus `streak_best`, das nur der Server schreibt.
- Nach dem Posten ersetzt `src/app/post/done.tsx` den Rücksprung zum Feed: Streak, neu erreichte Abzeichen (`streakBest` vor dem Post kommt als Parameter aus der Vorschau), Bestleistungen des Posts, „Als Story teilen“ und „Zum Feed“. Der Story-Weg geht über `dismissTo('/')`, damit „Zurück“ im Feed landet und nicht auf dem Ergebnis-Screen der Aktivität.
- Redesign (Tims Wunsch im Dezember 2026, „orientier dich an BeReal“): Übernommen sind nur Gestaltungsprinzipien, nicht Name, Logo oder Look von BeReal. Schwarz (`#000`) und Weiß: Buttons, Auswahl und Schalter sind weiß (`colors.primary`/`onPrimary`). Volt (`colors.accent`) gibt es nur noch für Proof-Momente: Verifiziert, Streak-Flamme, Kalendertage, Abzeichen, Erfolgshaken. Sport-Symbole und Routen sind weiß statt bunt (`sportColors` bleibt nur für die Dev-Testrouten).
- ~~Keine Tab-Leiste mehr~~ (Tim wollte sie zurück, siehe unten) (Abweichung vom Briefing-Setup „Tabs“): Die Gruppe heißt jetzt `(main)` und ist ein Stack mit `unstable_settings.anchor = 'index'`, damit unter `/profile` usw. immer der Feed liegt. Die Startseite ist der Feed mit Kopfzeile (links Freunde und Challenges, Mitte Wortmarke, rechts Streak und Avatar), Textumschalter „Freunde | Entdecken“ und einem schwebenden runden Auslöser (`CaptureButton`, öffnet `/start`, darunter der Streak-Stand von heute). Grund: Ein Hauptknopf statt vier Tabs macht klar, worum es geht, und das Foto bekommt den ganzen Platz.
- Post-Karte: Stats und gekürzte Route liegen auf dem Foto (`PhotoStats` über einem Verlauf aus `expo-linear-gradient`, in Expo Go enthalten). Die Route ist dort ein kleiner Linien-Sticker ohne Kartenkacheln (`RouteLine`, gezeichnet mit gedrehten Views, ohne SVG-Bibliothek). Antippen tauscht Rück- und Frontkamera (`ProofPhoto swappable`). Reaktionen sind schlichte Emojis, darunter „Kommentar hinzufügen …“ bzw. „Alle N Kommentare ansehen“. Die Karte mit Kartenkacheln gibt es weiter in der Post-Vorschau.
- `ScreenHeader` zentriert den Titel (links Zurück oder `left`, rechts `right`, `center` ersetzt den Titel). Abschnittstitel sind fett in normaler Schreibung (`type.section`) statt kleiner Großbuchstaben. Profil: großer Avatar, Name, Lieblingssportarten, darunter Streak, Beste und Proofs in einer Reihe, Fotoraster mit drei Spalten.
- Leiste unten (Tims Wunsch nach dem Redesign: „unten, und man weiß direkt, wo alles ist“): `(main)` ist wieder Tabs (`expo-router/js-tabs`) mit eigener Leiste `MainTabBar`: Feed, Freunde, runder Auslöser „Start“, Challenges, Profil, jeweils mit Wort unter dem Symbol. Freunde ist jetzt ein Tab (`src/app/(main)/friends.tsx`, rote Zahl für offene Anfragen), `start` liegt außerhalb der Tabs (`src/app/start.tsx`), damit der Aktivitäts-Flow ohne Leiste läuft. Der Feed-Kopf zeigt nur noch Wortmarke und Streak. `unstable_settings.anchor = 'index'` bleibt.
- Kalender mit Fotos (Tims Wunsch): Monatsansicht (`ProofCalendar`, bis `CALENDAR_MONTHS` = 12 zurück, Logik in `src/lib/calendar.ts`, getestet). Tage mit sichtbarem Post zeigen das Rückkamera-Foto, mehrere Posts eine kleine Zahl. Antippen öffnet `src/app/day/[userId]/[date].tsx` mit den Posts des Tages als volle Karten. Die Liste dafür ist `PostList` (aus dem Feed herausgelöst, gemeinsam für Feed, Entdecken und Tag). Fotos kommen aus `getPostsOfUser` (Supabase höchstens 100 neueste), die Tage aus `getProofDays` ab `calendarFrom()`. Ältere Tage ohne geladenen Post sind nur grün.
- Erst Proof, dann Feed (Tims Wahl aus den BeReal-Ideen): Proofs anderer von heute (Berlin-Tag) sind unscharf (`ProofPhoto locked`, `blurRadius`), ohne Stats, Route und Reaktionen, mit Schloss und „Proof starten“, bis ich heute selbst einen Proof habe (`isLocked` in `src/lib/unlock.ts`, getestet; `useProofLock` liest mein `lastProofDate`). Gilt in Feed, Entdecken, Tages-Screen, Profilraster und Kalender. Nur in der App, keine Datenschutzgrenze: Die Daten kommen trotzdem an (sie sind für Freunde ohnehin sichtbar).
- Monatsrückblick: `src/app/recap/[month].tsx` zeigt `RecapCard` (9:16 wie die Story, `monthRecap` in `src/lib/recap.ts`, getestet) und teilt sie mit `shareStory`. Einstieg nur im eigenen Kalender („Monatsrückblick teilen“ für den gezeigten Monat). „Nur ich“-Proofs zählen in den Zahlen, ihre Fotos nicht. Kilometer aus allen GPS-Sportarten (Laufen, Rad, Wandern). Keine Routen.
- Profilbild (Tims Wunsch, einzige Ausnahme von „kein Galerie-Upload“; Proof-Posts bleiben nur live): Kamera (Frontkamera), Galerie (`expo-image-picker`) oder Dateien (`expo-document-picker`), beide in Expo Go. `src/services/avatarPicker.ts` schneidet auf das mittlere Quadrat und 512 px JPEG (`expo-image-manipulator`). Gespeichert in `profiles.avatar_path` → privater Bucket `avatars` (`<user>/<uuid>.jpg`, neue Datei pro Änderung, 1 MB). Sichtbar wie das Profil: ich und Freunde (Spaltenrecht + Profiles-Policy für den Pfad, `private.can_see_avatar()` für die Datei), Fremde bekommen `avatarUrl: null` (Suche, Entdecken, fremde Profile). `delete-account` leert auch `avatars`. Lokal: `StoredProfile.avatarPath`, Datei unter `avatars/<user>/<id>.jpg` im Photo-Store. Seed-Nutzer haben kein Bild.
- Live-Reaktion (Tims Wahl aus den BeReal-Ideen): ein Selfie pro Person und Post, nur live mit der Frontkamera (`src/app/react/[postId].tsx`, gespiegelt wie die Proof-Kamera, 512 px quadratisch über `src/services/squareImage.ts`). Gleiche Regel wie Emojis: reagieren nur Besitzer und Freunde (`can_interact_with_post`), sichtbar nur Selfies von Leuten, die ich sehen darf. Tabelle `live_reactions` (Primärschlüssel Post + Person, ein neues Selfie ersetzt das alte), privater Bucket `reactions` (`<reactor>/<post>/<uuid>.jpg`, neue Datei pro Selfie, 1 MB), Datei lesbar per `private.can_see_live_reaction()`. Entfernen dürfen Autor und Post-Besitzer; die Datei geht zuerst (Storage löscht nur, was man sehen kann, und der Besitzer sieht das Selfie nur, solange die Zeile da ist). `delete-account` löscht auch die Selfies von Freunden auf meinen Posts. Anzeige: Kamera-Symbol rechts neben den Emojis, darunter runde Selfies mit Anzahl (`LiveReactionStrip`), Antippen öffnet `src/app/reactions/[postId].tsx`. Nicht bei gesperrten Proofs und nicht bei Fremden. Seed: vier Live-Reaktionen mit Platzhalterbildern.
- Weitere Sportarten (Tims Wunsch): **Wandern** (GPS: höchstens 15 km/h pro Segment, Fahrzeug ab 60 s über 20 km/h, Stop-and-go ab 20 km/h, mindestens 3 km oder ~~30~~ 20 min in Bewegung, Tempo in km/h), **Schwimmen** (Health wie Gym, plus Meter der Uhr in `HealthWorkout.distanceM`, nur bei Schwimmen übernommen, Tempo pro 100 m) und **Bouldern/Klettern** (Check-in wie Teamsport, ~~45~~ 20 min und 80 %, aber nur an OSM-Orten mit `sport=climbing|bouldering` und `leisure=pitch|sports_centre|fitness_centre`). Werte in `rules.ts`, Gruppen `GPS_SPORTS`/`HEALTH_SPORTS`/`CHECKIN_SPORTS`. `venues.sports` speichert alle Sport-Werte eines Orts; der Server fragt OSM neu, wenn ein gespeicherter Ort nicht zum Sport passt, und nimmt dann nie das Polygon vom Handy. Neue Bestleistungen: längste Wanderung und Schwimmstrecke (Meter), längste Kletter-Session (Zeit). Kilometer im Monatsrückblick zählen alle GPS-Sportarten. Die Screens `activity/live`, `activity/gym` und `activity/checkin` nehmen die Sportart als Parameter (`src/lib/activityRoutes.ts`).
- Gesponserte Challenges (Tims Wunsch, hebt „Marken-Challenges nicht im MVP“ auf; erster Schritt zum Geldverdienen): eigene Tabellen `sponsored_challenges` (schreibt nur der Service-Role, also Proof im SQL Editor, Vorlage `supabase/snippets/sponsored-challenge.sql`) und `sponsored_members` (selbst beitreten bis zum letzten Tag, selbst verlassen). Alle mit Profil sehen sie. Ziel in Metern, Sekunden oder Proofs, optional nur eine Sportart, höchstens 92 Tage. Es zählen Proofs nach Berlin-Tag im Zeitraum, auch private und auch von vor dem Beitritt (`private.sponsored_value()`, gleich `src/verification/sponsored.ts`). Fremde bleiben eine Zahl: `sponsored_overview()` liefert Teilnehmerzahl, meinen Wert und Platz (1 + Leute mit mehr), `sponsored_friends()` nur mich und Freunde ohne Blockierung. `reward_code` hat kein Spaltenrecht; `claim_sponsored_reward()` gibt ihn nur heraus, wenn der Server das Ziel selbst nachgezählt hat, und merkt sich `claimed_at`. Beendete Challenges bleiben 14 Tage in der Liste. Logo ist im MVP nur ein Buchstabe auf der Partnerfarbe (keine Uploads, keine fremden Marken). Die drei Seed-Sponsoren sind ausgedacht und als „(Beispiel)“ markiert, ihre Zeiträume sind relativ zu heute. Kopieren mit `expo-clipboard` (in Expo Go).
- Moderation (Tims Wunsch, Pflicht für App Store und Play Store bei Nutzerinhalten): Wer moderiert, steht in `public.moderators` (nur Service-Role schreibt, Vorlage `supabase/snippets/moderator.sql`; die App fragt nur `is_moderator()`). Meldungen bekommen `resolved_at`, `resolution` (`removed`|`dismissed`) und `resolved_by`; Melder sehen das Ergebnis ihrer Meldung, aber nicht, wer moderiert hat (Spaltenrecht ohne `resolved_by`). Alles Weitere läuft in der Edge Function `moderation` mit Service-Role: `queue` (offene Meldungen pro Ziel gruppiert, am häufigsten gemeldet zuerst, dann am längsten wartend: `groupReports` in `src/verification/moderation.ts`, gleich für App und Server; Fotos als signierte Pfade ohne Origin, die App setzt ihre Projekt-URL davor, weil die Edge Runtime intern eine andere Adresse hat), `dismiss`, `remove` (Post mit Fotos und Live-Selfies, oder Kommentar) und `deleteAccount` (gleiche Logik wie `delete-account`, jetzt in `supabase/functions/_shared/deleteUser.ts`). Moderatoren handeln nur bei offenen Meldungen (sonst 404) und nie am eigenen Account. Ein Profil wird nicht einzeln „entfernt“, sondern mit dem Account gelöscht. Meldungen, die eine gelöschte Person selbst gemacht hat, gehen mit (Cascade). Sperren gibt es noch nicht: Mit anonymen Konten könnte man sich sofort neu anmelden; das kommt mit Apple/Google in Schritt 6. Im Prototyp moderiert lena.laeuft, der Seed hat einen Spam-Kommentar von can.kickt (2 Meldungen), eine Meldung zu Jonas’ öffentlicher Radtour und eine zum Profil can.kickt (`seedModeration`, auch für alte gespeicherte Daten). UI: Einstellungen → „Moderation“ (nur für Moderatoren), `src/app/moderation.tsx`.
- Englisch (Tims Wunsch): `src/i18n/en.ts` hat dieselbe Form wie `de.ts` (Typ `Strings`, Literale zu `string` verbreitert), ein fehlender Schlüssel scheitert an `tsc`, ein Test vergleicht zusätzlich die Struktur. `t` ist ein Objekt, dessen Inhalt `setLanguage()` austauscht, damit alle `import { t }` gültig bleiben. Deshalb liest kein Modul Texte beim Laden (Tab-Leiste, Post-Fehler und Dev-Testliste holen sie beim Zeichnen). Sprache: Einstellung „Sprache“ (Wie das Handy | Deutsch | English), nur auf dem Gerät (`proof.language`, `src/services/language.ts`). „Wie das Handy“ nimmt die erste Sprache aus `expo-localization`: Deutsch nur, wenn sie Deutsch ist, sonst Englisch (`languageFromTags`, getestet). `LanguageProvider` lädt sie vor dem ersten Bild; bei einem Wechsel bekommt der Root-Stack einen neuen `key` (alle Screens neu, Erinnerungen neu geplant) und öffnet wieder die Einstellungen. Zahlen und Daten über `t.format` (Dezimalzeichen, Tausender, „07.12.“ / „Dec 7“), Uhrzeiten bleiben 24 h. Ablehnungsgründe kommen ohnehin als Codes (`src/lib/reasons.ts`). Die System-Dialoge (Kamera, Standort, Fotos) haben deutsche und englische Texte in `locales/*.json` (gilt erst im Development Build, in Expo Go zeigt sie Expo Go). Nutzerinhalte und der Seed bleiben deutsch, die Testgeräte heißen „Apple Watch (Test)“.
- Verbesserungen der Testversion (Dezember 2026, nach einem Durchklicken als neues Profil):
  - Eigenes Profil im Prototyp: Testnutzer nehmen eine Anfrage von einem eigenen (nicht Seed-)Profil sofort an (`sendFriendRequest` → `friends`), damit Tim ohne zweites Handy Freunde hat. Der Freunde-Tab nennt sie (`getInstantFriends()`, mit Supabase und für Testnutzer leer). Testnutzer untereinander bleiben bei „ausstehend“.
  - `inputReset` (`src/theme`) an jedem `TextInput`: Chrome zeichnet sonst einen weißen Fokusrahmen (`outlineStyle: 'none'`, nur Web; `outlineWidth: 0` reicht nicht).
  - Sport-Auswahl im Onboarding mit niedrigen Kacheln (`SportTile compact`, Haken als Abzeichen am Symbol), damit alle 7 Sportarten über den Button passen und „Schwimmen“ ab 375 pt Breite ganz lesbar ist.
- Neuigkeiten (Glocke im Feed, `src/app/inbox.tsx`): Reaktionen, Kommentare und Live-Selfies von anderen auf meinen Proofs, angenommene Anfragen (`friendships.accepted_at`, setzt nur der Trigger `friendships_stamp_accepted`, ein mitgeschickter Wert wird überschrieben) und offene Anfragen an mich (aus `friend_requests()`, nur Name). Server: `public.my_inbox()` (security invoker, die Policies filtern; ein Join auf `profiles` lässt alle weg, die nicht ich oder Freunde sind, also auch Blockierte und Ex-Freunde). Letzte 30 Tage, höchstens 50 (`src/data/inbox.ts`, Zeiten per `Date.parse` verglichen, weil Postgres `+00:00` mit Mikrosekunden liefert). Gelesen-Stand nur auf dem Gerät (`proof.inboxSeen.<user>`, `src/services/inboxSeen.ts`), keine Tabelle. Antippen: Reaktion → Tages-Screen des Proofs, Kommentar → Kommentare, Selfie → alle Selfies, Anfrage → Freunde-Tab, angenommen → Profil. Push kommt mit Schritt 6.
- Große Schrift (TikTok-Testliste, Punkt 6): `src/components/Text.tsx` ersetzt das `Text` aus `react-native` überall (ESLint `no-restricted-imports` verbietet das alte). Grenzen in `src/lib/fontScale.ts` (getestet): Fließtext bis 2×, in `<FontCap max={FONT_SCALE.tight}>` 1,3× (Leiste, Buttons, Kacheln, Pills, Abzeichen, Stats, Kalender, Kopfzeilen, Challenge-Karten, Einstellungszeilen, Eingabefelder per `maxFontSizeMultiplier`), ab 26 pt höchstens 1,2×, ab 40 pt gar nicht, Story- und Rückblick-Bild 1× (`FONT_SCALE.fixed`). Es gilt immer die strengste Grenze. Sportnamen schrumpfen mit `adjustsFontSizeToFit` (nur iOS/Android). React 19 ignoriert `defaultProps`, deshalb ein eigener Baustein statt einer globalen Einstellung. Symbole (`@expo/vector-icons`) wachsen nie mit. `EXPO_PUBLIC_FONT_SCALE_PREVIEW` vergrößert die Schrift im Web-Vorschau-Build wie ein Handy (sonst ohne Wirkung).
- Rechts-nach-links-Sprachen (Punkt 16): `expo-localization` mit `supportsRTL: false` und `supportedLocales: ["de", "en"]` (Expo-Doku: ab SDK 58 ist RTL sonst an). Gilt erst im Development/Store-Build; Expo Go hat eigene Einstellungen, und ein `I18nManager`-Schalter zur Laufzeit wirkt dort nicht.
- Langsames Netz (Punkt 17): `createNetworkFetch` (`src/data/supabase/networkFetch.ts`, getestet, ohne RN-Imports) umhüllt `fetch` des Supabase-Clients: 15 s pro Anfrage, 60 s für Uploads in Storage, 45 s für Edge Functions; ein Abbruch durch den Aufrufer bleibt ein Abbruch. Jede Antwort (auch 4xx/5xx) meldet „online“, jeder Netzfehler „offline“ an `Connection` (`src/data/supabase/connection.ts`). `isNetworkError` erkennt den Fehler in allen Hüllen von supabase-js (PostgREST, Storage, Functions, Auth), `SupabaseDataStore` macht daraus `DataStoreError('offline')`. Die App zeigt dann `OfflineBanner` (oben, aus `useOnline`) und „Keine Verbindung“ statt „Etwas ist schiefgelaufen“ (`errorText`/`isOffline` in `src/lib/errors.ts`). `useFocusData` lädt nach einem Offline-Fehler nach 5/10/20/30 s und sofort beim Wieder-online neu. Posten und Aktivität beenden bleiben nach einem Offline-Fehler antippbar. Realtime (WebSocket) läuft nicht über `fetch` und verbindet sich selbst neu. Im LocalDataStore ist man immer online.
- Jeden Tag ein bisschen (Tims Entscheidung im Dezember 2026, ändert die Ausrichtung): Proof steht für tägliche Bewegung unter Freunden, nicht für Anti-Cheat. Die Prüfung bleibt unverändert streng, steht aber im Hintergrund: Sie macht Partner-Belohnungen erst möglich. Kein Sport braucht mehr als 20 Minuten (`rules.ts`: Rad 5 km oder 20 min in Bewegung, Wandern 3 km oder 20 min, Check-in 20 min; Laufen 2 km oder 15 min und Gym 20 min bleiben). Slogan „Jeden Tag ein bisschen. Mit Freunden.“ (`tagline`), die drei Schritte im Willkommens-Screen heißen „Beweg dich / Zeig es / Bleib dran“. „Verifiziert“ auf der Feed-Karte ist nur noch das Symbol (`ProofBadge compact`), in Vorschau und Story bleibt das Wort. Neues Challenge-Ziel `days` (Enum `challenge_metric`, `CHALLENGE_METRICS`): Anzahl der Berlin-Tage mit mindestens einem Proof, gleich in `challengeValue` und in beiden SQL-Zählungen (`challenge_leaderboard()`, `private.sponsored_value()`). `ProofForScore` hat dafür immer `day`. Für gesponserte Challenges lehnt die Datenbank ein Tage-Ziel ab, das länger ist als der Zeitraum. Freundes-Challenges starten mit „Aktive Tage“. Die gerade wichtigste gesponserte Challenge steht als kleine Karte (`SponsoredHighlight`) oben im Freunde-Feed (nicht unter Entdecken) und auf dem Start-Screen; `pickSponsoredHighlight` (`src/lib/sponsored.ts`, getestet) nimmt ein erreichtes Ziel mit noch nicht geholtem Code, sonst eine laufende, bei der ich dabei bin, sonst eine laufende zum Mitmachen, bei Gleichstand die, die zuerst endet. Seed: „Eine Woche dranbleiben“ (Sportshop, Beispiel) ist jetzt „an 5 von 7 Tagen aktiv“ für 20 %.
- Mindestalter 16 statt 18 (Tims Entscheidung im Dezember 2026, ändert die feste Entscheidung oben): Tim ist selbst 16, seine Freunde und viele TikTok-Zuschauer auch. In Deutschland dürfen Jugendliche ab 16 selbst in die Verarbeitung ihrer Daten einwilligen (Art. 8 DSGVO, Deutschland bleibt bei 16), deshalb weiter keine Eltern-Flows. `RULES.account.minAgeYears` = 16 (App, LocalDataStore, SupabaseDataStore und Edge Functions über `sync:functions`), in der Datenbank der Trigger `profiles_enforce_min_age` (Fehlertext „too young“, den `SupabaseDataStore` erkennt). Ein 29.-Februar-Kind wird immer an einem 29. Februar 16. Was Minderjährige schon schützt und so bleibt: Standard-Sichtbarkeit „Freunde“, reagieren und kommentieren nur Freunde, keine Direktnachrichten, Geburtsdatum nur für mich lesbar, öffentlich nur die gekürzte Route. Die Altersfreigabe im App Store wird in App Store Connect gesetzt (Schritt 6), nicht im Code.
- Website (Tims Wunsch im Dezember 2026, um Testnutzer zu sammeln): statische Seite in `website/` (HTML, CSS, ein Skript, kein Build, von ESLint ignoriert). Keine Cookies, kein Tracking, keine fremden Server (Systemschrift, Video selbst gehostet, Social-Links als einfache Links). Die Warteliste schickt an ein Double-Opt-in-Formular eines E-Mail-Dienstes (`CONFIG.waitlistUrl` in `website/main.js`, Vorschlag Brevo, Server in der EU); ohne Adresse schickt sie nichts ab. Checkbox „mindestens 16“ als Einwilligung. Impressum und Datenschutz sind markierte Vorlagen mit Platzhaltern für die Angaben der Eltern. Screenshots zeigen keine Partner-Rabatte. Anleitung zum Online-Stellen in der README. Logo ist der Schriftzug „PROOF“ mit Volt-Strich darunter (Tims Wahl fürs Profilbild in TikTok und Instagram, `website/media/wordmark.png`, Schrift TikTok Sans); Favicon und Home-Bildschirm-Symbol zeigen ihn auch.
- App-Symbol und Startbild (Dezember 2026): der Schriftzug „PROOF“ mit Volt-Strich, wie Tims Profilbild. `assets/icon.png` ist das Profilbild selbst (1024 px, ohne Transparenz). Android: Hintergrund mit leichtem Volt-Schimmer, Schriftzug als Vordergrund in der sicheren Zone, `android-icon-monochrome.png` für Themen-Symbole (Android 13+). Startbild über das Plugin `expo-splash-screen` (schwarz, Schriftzug 180 pt breit). Expo Go zeigt beides nicht, erst ein Development- oder Store-Build (Schritt 6). Die Bilder erzeugt ein Skript im Scratchpad aus TikTok Sans; bei Änderungen am Logo neu zeichnen, nicht skalieren.
