# Proof

Social-App für Sport: **Jeden Tag ein bisschen. Mit Freunden.** Wer sich bewegt (jeder Sport zählt ab
20 Minuten), postet ein Doppelfoto. Die App erkennt die Aktivität per GPS, Uhr oder Check-in, und
Partner belohnen geschaffte Wochen mit Rabatten.
Aktueller Stand: **Schritt 5 gebaut**. Der Server-Teil (Supabase) ist fertig und getestet. Er läuft,
sobald dein Supabase-Projekt steht (siehe [Supabase einrichten](#supabase-einrichten)). Bis dahin
läuft die App im Prototyp-Modus: Alle Daten bleiben auf deinem Handy.

| Schritt | Inhalt | Status |
| --- | --- | --- |
| 0 | Setup, Onboarding (16+), Tabs, Testnutzer, Feed (nur lesen), Profil, Einstellungen | ✅ fertig |
| 1 | Aktivität tracken + verifizieren (GPS, Gym simuliert, Sportplatz-Check-in) | ✅ fertig |
| 2 | Proof-Post: Doppelfoto, Stats-Karte, gekürzte Route | ✅ fertig |
| 3 | Feed: Reaktionen, Kommentare, Melden, Blockieren | ✅ fertig |
| 4 | Freunde, Streaks, Challenges | ✅ fertig |
| 5 | Supabase (echter Server) | ✅ gebaut, wartet auf dein Projekt |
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

Unter „Freunde“ stehen im Feed nur Posts von dir und bestätigten Freunden, unter „Entdecken“
die öffentlichen Proofs aller. Reaktionen und Kommentare von Leuten, mit denen du nicht
befreundet bist, siehst du nicht.

Sichtbarkeit in den Testdaten: Die meisten Proofs sind „Freunde“. **Öffentlich** sind Sophies
Gym-Workout, Lenas 10-km-Lauf, Jonas’ ältere Radtour und Cans älteres Spiel (Lena sieht Sophies
Workout unter „Entdecken“ und auf ihrem Profil, obwohl die beiden nicht befreundet sind).
Mias ältestes Workout ist **„Nur ich“** (Freunde sehen bei Mia 2 statt 3 Proofs).

Challenges in den Testdaten: „Proof-Woche“ (von lena, Can ist eingeladen), „Kilometer-Krieg“
(von jonas, Mia ist eingeladen) und „Winter Arc“ für nächste Woche (von lena, Jonas und Mia
sind eingeladen).

**Mit eigenem Profil:** Wer im Prototyp ein eigenes Profil anlegt (statt „Als Testnutzer
starten“), findet unter „Freunde“ die fünf Testnutzer als Vorschläge. Antippen sucht den Namen,
„Anfrage senden“ macht euch sofort zu Freunden, damit der Feed nicht leer bleibt. Das gibt es nur
im Prototyp; mit Server muss die andere Person wirklich annehmen.

**Testdaten neu laden:** Profil → Zahnrad → „Dev: Testdaten neu laden“. Die Beispiel-Posts
werden dann wieder auf „gerade eben“ gesetzt (Streaks reißen sonst nach zwei Tagen).

## So ist die App aufgebaut

Unten ist eine Leiste mit einem Wort unter jedem Symbol:

- **Feed:** die Startseite. Oben „Proof“, darunter „Freunde | Entdecken“ zum Umschalten, rechts
  deine Streak (die Flamme leuchtet, sobald du heute gepostet hast).
- **Freunde:** suchen, QR-Code, Anfragen (die rote Zahl zeigt offene Anfragen).
- **Start:** der runde Knopf in der Mitte startet einen Proof.
- **Challenges** und **Profil** (Einstellungen oben rechts im Profil).

Auf jedem Post stehen Zahlen und Route direkt auf dem Foto. Antippen tauscht Rück- und
Frontkamera. Alles ist schwarz-weiß, Volt-Grün gibt es nur für Proof-Momente (Verifiziert,
Streak, Kalender, Abzeichen).

## Aktivität testen (Schritt 1)

**Am Schreibtisch:** runder Knopf „Start“ unten in der Mitte → unten „Dev: Testroute abspielen“. Dort spielst du
aufgezeichnete Aktivitäten ein, die genauso geprüft werden wie echte:

| Testfall | Erwartet |
| --- | --- |
| Lauf 6 km, Tour 12 km, Wanderung 6 km, 85 Min. auf dem Platz bzw. in der Halle, Gym/Schwimmen „Besteht“ | ✓ Verifiziert |
| Autofahrt, Stop-and-go, Wandern „Mit dem Bus“ | ✕ sieht nach Auto aus |
| GPS-Sprung | ✕ zu viel unplausible Strecke |
| Fake-GPS | ✕ Fake-GPS erkannt |
| Zu kurz | ✕ unter 2 km und unter 15 Min. |
| Check-in außerhalb, Zu früh gegangen | ✕ nicht auf dem Platz |
| Gym: Von Hand, Puls niedrig, Kein Puls, Zu kurz, Zu alt | ✕ mit dem passenden Grund |

**Draußen:** Start → Laufen oder Radfahren → warten, bis oben „GPS gut“ steht → Start.
Zum Beenden den roten Button **gedrückt halten**. Die App muss dabei offen bleiben
(Expo Go zeichnet im Hintergrund nicht auf). Laufen zählt ab 2 km **oder** 15 Minuten in
Bewegung, Rad ab 5 km **oder** 20 Minuten in Bewegung. Kein Sport braucht mehr als 20 Minuten:
Ein bisschen Bewegung jeden Tag zählt.

**Sportplatz:** Start → Fußball / Teamsport. Die App sucht Sportplätze aus OpenStreetMap
im Umkreis von 500 m. Einchecken geht nur auf dem Platz. Danach fragt die App alle 3 Minuten
den Standort ab; nach mindestens 20 Minuten und mit 80 % der Abfragen auf dem Platz ist der
Check-in verifiziert.

**Gym:** Die Workouts sind im Prototyp simuliert (echte Health-Daten brauchen einen
Development Build, Schritt 6). Unter „Dev: Testfall“ wählst du, welches Workout erscheint.

**Wandern:** wie Laufen mit GPS. Zählt ab 3 km **oder** 20 Minuten in Bewegung. Schneller als
15 km/h ist kein Wandern mehr, und eine Minute am Stück über 20 km/h gilt als Bus oder Auto.

**Schwimmen:** wie Gym über Apple Health / Health Connect (im Prototyp simuliert), mit denselben
Regeln (Puls, mindestens 20 Minuten, nicht von Hand eingetragen). Die Meter kommen von der Uhr,
auf der Stats-Karte steht dazu das Tempo pro 100 m.

**Bouldern / Klettern:** Check-in wie beim Teamsport, aber nur in Hallen oder an Felsen, die
in OpenStreetMap als Klettern oder Bouldern eingetragen sind (`sport=climbing` oder
`sport=bouldering`). Dieselben Regeln: mindestens 20 Minuten, 80 % der Abfragen vor Ort.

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
- **Profil ansehen:** Name oder Bild antippen (im Feed und bei Kommentaren). Streak und alle
  Proofs siehst du nur bei Freunden. Bei allen anderen nur den Namen und ihre öffentlichen
  Proofs.
- **Melden:** ⋯ an einem Post, Kommentar oder Profil → „Melden“ → Grund wählen. Die Person
  erfährt nicht, wer gemeldet hat. Im Prototyp wird die Meldung nur gespeichert, geprüft
  wird sie erst mit dem Server (Schritt 5).
- **Blockieren:** ⋯ → „… blockieren“ → bestätigen. Die Freundschaft endet, ihr seht nichts mehr
  voneinander (Posts, Kommentare, Reaktionen). Aufheben: Profil → Zahnrad → „Blockierte Nutzer“.
  Befreundet seid ihr danach nicht wieder automatisch.

## Wer sieht meinen Proof?

Jeder Proof hat eine Sichtbarkeit:

| Einstellung | Wer sieht den Proof |
| --- | --- |
| **Öffentlich** | Alle auf Proof: unter „Entdecken“ im Feed und auf deinem Profil. Reagieren und kommentieren können nur Freunde. |
| **Freunde** (Standard) | Nur bestätigte Freunde, im Feed und auf deinem Profil. |
| **Nur ich** | Nur du. Für deine Streak und die Challenge-Zahlen zählt er trotzdem. |

- **Beim Posten:** In der Vorschau unter „Wer sieht den Proof?“ wählen.
- **Später ändern:** Im Feed bei deinem Post auf ⋯ tippen oder im Profil den Proof antippen.
- **Voreinstellung:** Profil → Zahnrad → „Wer sieht deine neuen Proofs?“.
- Wer blockiert ist (in beide Richtungen), sieht auch öffentliche Proofs nicht. Fotos, Strecke
  und Zahlen folgen immer der Einstellung des Posts.

## Als Story teilen

Im Feed bei deinem Post auf ⋯ (oder im Profil den Proof antippen) → **Als Story teilen**. Proof
baut daraus ein Hochkant-Bild (1080 × 1920): Doppelfoto, „Verifiziert“, die wichtigsten Zahlen,
dein Name und deine Streak. Die Karte mit der Route ist bewusst nicht drauf, weil eine Story für
alle sichtbar ist. „Teilen“ öffnet auf dem Handy das normale Teilen-Menü (Instagram, TikTok,
WhatsApp, Fotos sichern …). In der Browser-Vorschau siehst du nur das Bild, teilen geht dort
nicht. Teilen geht nur mit deinen eigenen Proofs.

**Monatsrückblick:** In deinem Profil steht unter dem Kalender **Monatsrückblick teilen** (für den
Monat, den der Kalender gerade zeigt). Das Bild zeigt bis zu 12 Fotos des Monats, deine Proofs,
Tage, Kilometer, Stunden und Sportarten. „Nur ich“-Proofs zählen in den Zahlen mit, ihre Fotos
sind nicht im Bild. Routen sind nie drauf.

## Erst Proof, dann Feed

Was deine Freunde **heute** gepostet haben, siehst du erst, wenn du heute selbst einen Proof hast.
Bis dahin ist ihr Foto unscharf, mit Schloss und dem Knopf **Proof starten**, ohne Zahlen, Route
und Reaktionen. Das gilt im Feed, unter Entdecken, im Profil und im Kalender. Ältere Proofs und
deine eigenen siehst du immer. Der Tag zählt wie die Streak nach deutscher Zeit.

## Profilbild

Im Profil auf deinen Kreis oben tippen: **Foto aufnehmen** (Frontkamera), **Aus der Galerie** oder
**Aus Dateien** (auf dem Handy). Proof schneidet das Bild quadratisch zu. Dein Profilbild sehen nur
du und deine Freunde, Fremde sehen weiter nur den Anfangsbuchstaben. Das Profilbild ist die
einzige Ausnahme von „nur live aus der Kamera“: Proof-Posts gehen weiter nur mit der Kamera.

## Live-Reaktion

Unter einem Proof von dir oder einem Freund steht rechts neben den Emojis ein **Kamera-Symbol**.
Es öffnet die Frontkamera: Selfie aufnehmen, **Senden** oder **Nochmal**. Nur live, nie aus der
Galerie. Pro Proof hast du eine Live-Reaktion, ein neues Selfie ersetzt das alte. Darunter zeigen
kleine runde Selfies „N Live-Reaktionen“, Antippen öffnet alle groß mit Name und Zeit. Entfernen
kann die Person, die das Selfie gemacht hat, und der Besitzer des Proofs. Sichtbar wie Emojis:
nur für dich und Freunde. Im Seed haben Jonas und Mia schon auf Lenas neuesten Lauf reagiert.

## Entdecken

Oben im Feed schaltest du zwischen **Freunde** und **Entdecken** um. Entdecken zeigt die
neuesten öffentlichen Proofs von allen außer dir, auch von deinen Freunden. Bei Leuten, mit denen
du nicht befreundet bist, gibt es statt der Reaktionen den Button **Anfrage senden** (oder
**Annehmen**, wenn sie dich schon angefragt haben). Über ⋯ kannst du jeden Proof melden oder die
Person blockieren.

## Freunde, Streaks, Challenges (Schritt 4)

- **Freunde:** unten in der Leiste „Freunde“. Dort steht dein Benutzername
  zum Teilen. Suchen geht nur mit dem **genauen** Namen (Profile sind privat, es gibt keine
  Vorschläge). Den Treffer antippen öffnet das Profil mit den öffentlichen Proofs.
  Anfragen kannst du annehmen, ablehnen oder zurückziehen. Eine rote Zahl am
  Symbol zeigt neue Anfragen. Freundschaft beenden: Profil des Freundes → ⋯.
- **Neuigkeiten:** die Glocke oben links im Feed. Dort steht, wer auf deine Proofs reagiert,
  kommentiert oder ein Live-Selfie geschickt hat, wer dir eine Anfrage geschickt und wer deine
  angenommen hat (letzte 30 Tage, höchstens 50). Die rote Zahl zählt, was seit deinem letzten
  Blick dazukam; Neues hat einen roten Punkt. Antippen öffnet den Proof, die Kommentare, die
  Selfies, die Anfragen oder das Profil. Zum Ausprobieren: als Lena starten. Eine Benachrichtigung
  aufs Handy, wenn die App zu ist, kommt erst mit Schritt 6 (Push).
- **Einladen per QR-Code oder Link:** Freunde → „QR-Code“ zeigt deinen Proof-Code. Dein Freund
  tippt bei sich auf „Code scannen“ und hält die Kamera drauf, dann geht „Freund hinzufügen“
  auf. „Teilen“ schickt deinen Namen mit Link (`proof://add/<name>`, in Expo Go ein
  `exp://…`-Link). Der Link öffnet die App nur, wenn sie installiert ist. In Expo Go klappt
  er nur, solange dein Rechner mit `npx expo start` läuft und das Handy im selben WLAN ist.
- **Streak:** Ein Tag (deutsche Zeit) ohne Proof setzt sie auf 0, ohne Ruhetage. Im Profil und
  auf „Start“ siehst du, ob du heute schon dran warst. Wenn nicht, läuft ein Countdown bis
  Mitternacht.
- **Abzeichen:** Im Profil stehen 8 Streak-Abzeichen (3, 7, 14, 30, 50, 100, 200 und 365 Tage in
  Folge). Erreichte leuchten grün, das nächste hat einen gestrichelten Rand, darunter steht, wie
  viele Tage noch fehlen. Zählt die beste Streak, also bleibt ein Abzeichen, auch wenn die Streak
  reißt.
- **Nach dem Posten:** Statt direkt zum Feed kommt „Proof gepostet“ mit deiner Streak, einem neuen
  Abzeichen (falls eins dazukam) und neuen Bestleistungen. Von dort „Als Story teilen“ oder „Zum Feed“.
- **Proof-Kalender:** Im Profil (deinem und dem von Freunden) steht ein Monatskalender, mit den
  Pfeilen geht es bis zu 12 Monate zurück. An jedem Tag mit Proof siehst du das Foto (bei mehreren
  eine kleine Zahl). Antippen zeigt die Proofs dieses Tages groß, mit Reaktionen und Kommentaren.
  „Nur ich“-Proofs von Freunden zählen als Tag mit (wie bei der Streak), sind aber nur ein grünes
  Feld ohne Foto. Heute hat einen weißen Rand. Fremde sehen keinen Kalender.
- **Bestleistungen:** Ist ein Proof länger oder schneller als alle deine früheren derselben
  Sportart, steht auf der Stats-Karte „Neue Bestleistung“ mit Pokal (auch auf dem Story-Bild).
  Der erste Proof einer Sportart zählt noch nicht. Im Profil (deinem und dem von Freunden) stehen
  unter „Bestleistungen“ längster und schnellster Lauf, längste und schnellste Radtour, längste
  Wanderung, längste Schwimmstrecke, längstes Training, längstes Spiel und längste Kletter-Session. Schnell zählt erst ab 2 km. Zum Ausprobieren: als Lena einen Lauf
  mit „Testroute abspielen“ posten, oder bei Jonas’ neuester Radtour im Feed schauen.
- **Erinnerung am Abend:** Profil → Zahnrad → „Erinnern, wenn der Proof fehlt“ einschalten und
  eine Uhrzeit wählen (18–22 Uhr, deutsche Zeit). Das Handy fragt einmal nach der Erlaubnis.
  Die Erinnerung kommt nur an Tagen ohne Proof, z. B. „Deine 12er-Streak 🔥 – Noch 4 Std.,
  sonst ist sie weg.“ Sie wird beim Öffnen der App und nach jedem Post neu geplant. Expo Go
  zeigt beim ersten Einschalten eine gelbe Warnung zu Push-Nachrichten, die kannst du
  ignorieren: Diese Erinnerung kommt vom Handy selbst, nicht vom Server. Im Browser gibt es
  sie nicht.
- **Challenges:** unten in der Leiste „Challenges“ → ＋. Name, was zählt (aktive Tage, Kilometer,
  Minuten oder Anzahl Proofs), diese oder nächste Woche, Freunde einladen. „Aktive Tage“ ist
  vorausgewählt: Jeder Tag mit mindestens einem Proof zählt einmal, egal wie lange. Eingeladene sehen die Rangliste erst,
  wenn sie „Mitmachen“ tippen. Es zählen nur Proofs (verifizierte Aktivität **mit** Post),
  Montag bis Sonntag. Wer die Challenge erstellt hat, kann sie löschen, alle anderen können
  sie verlassen.
- **Gesponserte Challenges:** stehen oben unter „Challenges“ → „Gesponsert“. Die gerade wichtigste
  steht außerdem als kleine Karte oben im Feed und auf dem Start-Screen: erst ein erreichtes Ziel,
  dessen Code du noch nicht geholt hast, dann eine laufende, bei der du dabei bist, sonst eine, bei
  der du mitmachen kannst. Proof legt sie mit einem Partner an (Laden, Halle, Marke), alle können
  mitmachen. Ziel erreichen (z. B. „an 5 von 7 Tagen aktiv“ für 20 % oder 25 km Laufen in 30 Tagen),
  dann „Code holen“ und „Kopieren“. Den Code gibt nur der Server heraus,
  wenn er deine Proofs selbst gezählt hat. Es zählen alle Proofs im Zeitraum, auch die von vor
  dem Beitritt. Von den anderen siehst du nur die Anzahl und deinen Platz, mit Namen nur dich und
  deine Freunde. Die drei Sponsoren im Prototyp sind ausgedacht und als „Beispiel“ markiert, die
  Codes sind keine echten Gutscheine. Zum Ausprobieren: als Lena einen Lauf posten, dann ist das
  25-km-Ziel erreicht. Bei „Eine Woche dranbleiben“ (Sportshop, 20 %) hat Lena nach dem
  Mitmachen schon 3 von 5 aktiven Tagen. Eine echte gesponserte Challenge legst du später mit
  `supabase/snippets/sponsored-challenge.sql` im SQL Editor von Supabase an.
- **Moderation:** Gemeldete Posts, Kommentare und Profile landen bei den Moderatoren (im Prototyp
  lena.laeuft: Profil → ⚙️ → „Moderation“, mit drei Beispiel-Meldungen). Am häufigsten Gemeldetes
  steht oben. Wer gemeldet hat, sieht niemand. Pro Meldung: „Kein Verstoß“ (bleibt stehen),
  „Entfernen“ (Post oder Kommentar ist für alle weg) oder „Account löschen“ (wie „Account löschen“
  in den Einstellungen, nur für gemeldete Leute). Apple und Google verlangen das für Apps, in
  denen Leute Fotos und Texte posten. Bis zur Anmeldung mit Apple/Google (Schritt 6) kann sich
  jemand nach dem Löschen aber neu anmelden.
- **Englisch:** Die App spricht Deutsch auf deutschen Handys und Englisch auf allen anderen.
  Umstellen unter Profil → ⚙️ → „Sprache“ (Wie das Handy, Deutsch, English), gilt nur auf diesem
  Handy. Auch Zahlen und Daten passen sich an („5,23 km“ / „5.23 km“). Was Leute schreiben
  (Kommentare, Challenge-Namen, die Beispiel-Inhalte im Prototyp) bleibt, wie es ist.
- **Große Schrift:** Proof folgt der Textgröße des Handys (iPhone: Einstellungen → Anzeige &
  Helligkeit → Textgröße, oder Bedienungshilfen → Anzeige & Textgröße → Größerer Text). Fließtext
  wächst bis aufs Doppelte. Wo der Platz fest ist (Leiste unten, Buttons, Sport-Kacheln,
  Abzeichen, Zahlen auf dem Foto), wächst die Schrift höchstens um 30 %, große Zahlen kaum, damit
  nichts überlappt. Die Story- und Rückblick-Bilder bleiben immer gleich, sie sind ja Bilder.
- **Arabisch, Hebräisch & Co.:** Die App gibt es auf Deutsch und Englisch. Auf einem Handy mit
  einer Sprache, die von rechts nach links läuft, zeigt sie Englisch und bleibt links nach rechts
  (sonst stünden Zurück-Pfeil und Leiste spiegelverkehrt). Das gilt in der echten App aus dem
  Store; Expo Go entscheidet das selbst.

## Umgebungsvariablen

Kopiere `.env.example` nach `.env` (die `.env` wird nie committet):

| Variable | Bedeutung |
| --- | --- |
| `EXPO_PUBLIC_DATA_BACKEND` | `local` (Prototyp, Standard) oder `supabase` (echter Server) |
| `EXPO_PUBLIC_SUPABASE_URL` | Project URL, z. B. `https://abcd1234.supabase.co` |
| `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable Key (`sb_publishable_…`), darf in die App |

Der **Secret Key** (`sb_secret_…`) und das Datenbank-Passwort gehören **nie** in die `.env` der
App: Alles mit `EXPO_PUBLIC_` landet in der App und kann ausgelesen werden.

## Für Entwickler

```sh
npm run check     # Typecheck + Lint + Unit-Tests + Kopie für die Edge Functions aktuell (vor jedem Commit)
npm test          # nur Unit-Tests (Vitest)
npx expo-doctor   # prüft Paketversionen
npm run preview:web  # baut die Browser-Vorschau nach dist/preview (relative Pfade, Dev-Schalter sichtbar)
EXPO_PUBLIC_FONT_SCALE_PREVIEW=2 npm run preview:web  # Vorschau mit doppelter Schrift (wie ein Handy mit großer Textgröße)

# Lokaler Supabase-Server (braucht Docker)
npx supabase start          # Datenbank, Auth, Storage, Realtime, Edge Functions auf 127.0.0.1:54321
npm run test:db             # Migration neu einspielen + RLS-Tests (SQL)
npm run test:integration    # Edge Functions + SupabaseDataStore gegen den lokalen Server
npm run sync:functions      # src/verification nach supabase/functions/_shared kopieren
```

Aufbau und Regeln: siehe [`CLAUDE.md`](./CLAUDE.md). Kurz:

- `src/app/` – nur Screens (Expo Router)
- `src/data/DataStore.ts` – einzige Schnittstelle für Daten; `local/` = Prototyp, `supabase/` = Server
- `src/verification/` – reine Prüf-Logik ohne React Native (App: Vorschau, Server: verbindlich)
- `supabase/migrations/` – Datenbankschema inkl. Row Level Security, Storage, Cron, Realtime
- `supabase/functions/` – Edge Functions `verify-activity`, `delete-account` und `moderation`

## Supabase einrichten

Supabase ist der Server: Konten, Datenbank, Fotos, Live-Feed. Der **Free Tier** kostet nichts
und reicht für den Start.

### 1. Konto und Projekt anlegen (ca. 5 Minuten)

1. Öffne https://supabase.com und tippe **Start your project**. Registriere dich mit GitHub oder
   mit E-Mail und Passwort. Bei E-Mail kommt eine Bestätigungsmail, den Link darin antippen.
2. Supabase fragt nach einer **Organization**. Name: z. B. `Proof`. Typ: **Personal**.
   Plan: **Free – $0/month**. Dann **Create organization**.
3. Jetzt **New project**:
   - **Project name:** `proof`
   - **Database Password:** auf **Generate a password** tippen und das Passwort in deinem
     Passwort-Manager speichern. Schick es niemandem, auch nicht in den Chat.
   - **Region:** **Central EU (Frankfurt)**. Das ist nah an deinen Nutzern und die Daten liegen in der EU.
   - Dann **Create new project**. Nach 1–2 Minuten ist das Projekt bereit.
4. Sag Claude Bescheid. Claude spielt dann Datenbank, Edge Functions und Einstellungen ein.
   Dafür fragt Claude dich über ein **sicheres Formular** (nicht im Chat) nach einem
   **Access Token**. Den erstellst du hier: https://supabase.com/dashboard/account/tokens →
   **Generate new token**, Name `claude-proof`. Nach dem Einrichten kannst du den Token dort
   wieder löschen.

### 2. App mit dem Server verbinden

1. Im Supabase-Dashboard oben auf **Connect** tippen (oder **Project Settings → API Keys**).
   Du brauchst zwei Werte: die **Project URL** und den **Publishable key** (`sb_publishable_…`).
2. Im Ordner `proof` die Datei `.env` anlegen (Kopie von `.env.example`) und eintragen:
   ```sh
   EXPO_PUBLIC_DATA_BACKEND=supabase
   EXPO_PUBLIC_SUPABASE_URL=https://DEIN-PROJEKT.supabase.co
   EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   ```
3. `npx expo start` neu starten (Ctrl + C, dann wieder starten) und den QR-Code scannen.

Zurück zum Prototyp: `EXPO_PUBLIC_DATA_BACKEND=local` setzen und neu starten.

### Was mit Server anders ist

- **Es gibt keine Testnutzer.** Jeder legt im Onboarding ein echtes Profil an. Zum Testen mit
  Freunden: Expo Go auf einem zweiten Handy, Profil anlegen, euch gegenseitig per
  Benutzername hinzufügen.
- **Der Account hängt am Handy**, bis Login mit Apple/Google kommt (Schritt 6). Wer Expo Go
  löscht oder die App-Daten leert, verliert seinen Account. Deshalb gibt es mit Server kein
  „Abmelden“.
- **Der Server prüft verbindlich**, mit seiner eigenen Uhrzeit. Bei falsch gestellter
  Handy-Uhr lehnt er ab („Die Uhrzeit der Aktivität passt nicht“). Beim Check-in prüft er den
  Sportplatz selbst bei OpenStreetMap.
- **Testfotos und die Check-in-Testrouten** gibt es nur im Prototyp. Mit Server brauchst du die
  echte Kamera und einen echten Platz. Lauf, Rad und Gym kannst du weiter mit „Dev:
  Testroute abspielen“ testen.
- **Neue Posts von Freunden** erscheinen live: Oben im Feed taucht „Neue Proofs“ auf.
- **GPS-Rohdaten** löscht der Server automatisch nach 7 Tagen (stündlicher Job). Kaputte Streaks
  setzt er stündlich auf 0, abgebrochene Anmeldungen räumt er nach einem Tag auf.
- **Meldungen** bearbeitest du in der App unter Einstellungen → „Moderation“, sobald du
  Moderator bist (siehe unten, `moderator.sql`).
- **Neuigkeiten** holt die App beim Öffnen des Feeds. Push-Nachrichten kommen mit Schritt 6.
- **Schlechtes Netz:** Antwortet der Server nicht, gibt die App nach 15 Sekunden auf (Fotos
  hochladen 60 s, Prüfung der Aktivität 45 s) und zeigt oben „Keine Verbindung“. Statt
  „Etwas ist schiefgelaufen“ steht dann „Keine Verbindung. Prüf dein Netz …“. Screens laden
  von selbst neu, sobald das Netz zurück ist. Ein Proof oder eine Aktivität geht dabei nicht
  verloren: „Posten“ bzw. „Beenden“ einfach nochmal tippen. Im Prototyp gibt es das nicht, er
  braucht kein Netz.

### Free Tier: gut zu wissen

- Ein Free-Projekt wird **pausiert, wenn es 7 Tage kaum benutzt wird**. Vorher kommt eine
  Warn-Mail. Wieder anschalten: Dashboard → Projekt → **Resume project** (geht bis zu 1 Jahr
  lang, Daten bleiben erhalten). Wer dauerhaft live ist, braucht später den Pro Plan.
- Anonyme Anmeldungen sind pro IP-Adresse auf 30 pro Stunde begrenzt (Schutz vor Spam).

### Selbst einspielen (ohne Claude)

Auf einem Computer mit Node.js im Ordner `proof`:
```sh
npx supabase login                          # öffnet den Browser
npx supabase link --project-ref DEIN-REF    # REF = der Teil vor .supabase.co
npx supabase db push --remote               # fragt nach dem Datenbank-Passwort
npx supabase functions deploy --use-api     # verify-activity, delete-account und moderation
```
Danach im Dashboard unter **Authentication → Sign In / Providers** die anonymen Anmeldungen
(**Allow anonymous sign-ins**) einschalten: https://supabase.com/dashboard/project/_/auth/providers

Damit du Meldungen bearbeiten kannst: In der App ein Profil anlegen, dann im **SQL Editor**
`supabase/snippets/moderator.sql` mit deinem Benutzernamen ausführen. Danach steht in der App unter
Einstellungen „Moderation“.

## Website mit Warteliste

Im Ordner `website/` liegt eine fertige Seite für Proof: Video, Screenshots aus der App, Warteliste,
Fragen und Antworten, dazu Vorlagen für Impressum und Datenschutzerklärung. Sie braucht keinen
Build und keine Installation. Zum Ansehen einfach `website/index.html` im Browser öffnen.

Die Seite setzt keine Cookies, hat kein Tracking und lädt nichts von fremden Servern (keine
Google Fonts, kein YouTube). Deshalb braucht sie auch keinen Cookie-Banner.

### Online stellen (über deine Eltern)

Domain, Hosting und E-Mail-Dienst laufen über das Konto eines Elternteils, weil die Anbieter
meist ein Mindestalter von 18 haben. In Impressum und Datenschutz steht dann auch ihr Name.

1. **E-Mail-Dienst für die Warteliste**: Konto bei [Brevo](https://www.brevo.com/de/) anlegen
   (Firma in Frankreich, Server in der EU, kostenloser Tarif reicht für den Anfang). Dort
   eine Liste „Warteliste“ und ein Anmeldeformular mit **Double-Opt-in** anlegen. Das heißt:
   Wer sich einträgt, bekommt zuerst eine Mail mit Bestätigungslink. Das ist in Deutschland
   Pflicht.
2. Im Brevo-Formular unter „Einbetten“ den HTML-Code anzeigen lassen und dort die Adresse
   hinter `action="…"` kopieren. Sie in `website/main.js` bei `waitlistUrl` eintragen.
   Steht im Code ein anderes E-Mail-Feld als `EMAIL` oder weitere versteckte Felder, diese
   bei `emailField` bzw. `extraFields` anpassen.
3. **Impressum und Datenschutz**: In `website/impressum.html` und `website/datenschutz.html`
   alle gelb markierten Stellen ausfüllen (Name und Anschrift, E-Mail, Hosting-Anbieter,
   E-Mail-Dienst) und den gelben Hinweis oben löschen. Die Texte sind eine Vorlage, keine
   Rechtsberatung. Lass sie einmal von deinen Eltern lesen.
4. **Social-Media-Links**: In `website/main.js` bei `social` die vollen Links zu TikTok,
   Instagram und YouTube eintragen. Leere Einträge werden nicht angezeigt.
5. **Hosting**: z. B. [Netlify](https://app.netlify.com/drop) oder Cloudflare Pages, beide im
   kostenlosen Tarif. Bei Netlify reicht es, den Ordner `website` auf die Seite zu ziehen.
   Mit dem Anbieter den Vertrag zur Auftragsverarbeitung (DPA) abschließen und den Anbieter
   in der Datenschutzerklärung nennen.
6. **Domain** (z. B. 10–15 € im Jahr) beim Hosting-Anbieter verbinden.
7. Danach einmal selbst testen: Adresse eintragen, Bestätigungsmail anklicken, in Brevo
   nachsehen, ob sie auf der Liste steht.

Solange `waitlistUrl` leer ist, schickt das Formular nichts ab und sagt „Die Warteliste
startet in Kürze“.

Video und Screenshots in `website/media/` stammen aus der Web-Vorschau der App (ohne echte
Personen, ohne Partner-Rabatte) und aus dem TikTok-Video „Kein Sport? Kein Post.“.

## Builds für TestFlight und Play Store

Kommt in Schritt 6. Kosten: Apple Developer Program 99 $/Jahr, Google Play Console einmalig 25 $.
Für die Karte im Android-Build braucht es außerdem einen Google-Maps-API-Key (in Expo Go
nicht nötig).
