# LeadFinder – Firmen ohne Website finden

> **Neu in diesem Repository:** Im Ordner [`app/`](app/) liegt die Handwerker-Anfrage-App
> (Next.js + Supabase). Einrichtung und Deployment siehe [`app/README.md`](app/README.md).

Ein einzelnes HTML-Tool, mit dem du gezielt lokale Unternehmen findest, die
schon ein paar Google-Bewertungen haben (also existieren und aktiv sind),
aber noch keine eigene Website – perfekt, um ihnen dein Website-Angebot
anzubieten.

## Was das Tool macht

- Du gibst Ort + Branche ein (z.B. "Friseursalon" in "Musterstadt").
- Das Tool fragt die **Google Places API** ab und filtert automatisch:
  - hat eine Telefonnummer
  - hat Bewertungen im von dir eingestellten Bereich (z.B. 3–25 – existiert,
    aber ist noch klein/unbekannt)
  - hat **keine** hinterlegte Website
- Treffer werden als Leads gespeichert (im Browser, lokal), mit:
  - Klick-zum-Anrufen-Link
  - Klick-zum-SMS-Link (Nachricht wird automatisch aus deiner Vorlage befüllt)
  - Google-Maps-Link
  - Status (Neu / Kontaktiert / Interessiert / Verkauft / Kein Interesse)
  - Notizfeld
- Dashboard zeigt Anzahl Leads, Kontakte und geschätzten Umsatz (Verkäufe × 190€).
- CSV-Export für alle Leads.

Das Tool automatisiert die **Recherche**, nicht den Kontakt – Anrufen/SMS
schreiben machst du bewusst noch selbst per Klick (siehe rechtlicher Hinweis
unten).

## Einrichtung (einmalig)

1. Gehe zu [console.cloud.google.com](https://console.cloud.google.com/) und
   lege ein (kostenloses) Projekt an.
2. Unter „APIs & Dienste" → „Bibliothek" die **„Places API (New)"** aktivieren.
3. Unter „Anmeldedaten" einen neuen **API-Key** erstellen.
4. Den Key am besten einschränken auf „Places API (New)" und auf die Domain,
   auf der du die Seite hostest (bzw. `localhost` zum Testen).
5. Google gibt jeden Monat ein Startguthaben – für gelegentliche Suchen
   reicht das meist aus. Behalte die Kosten trotzdem im
   [Cloud-Console-Dashboard](https://console.cloud.google.com/billing) im Auge.
6. Den Key in der Seite unter „⚙️ Einrichtung" eintragen und speichern – er
   wird nur lokal in deinem Browser gespeichert (`localStorage`), nirgendwo
   sonst hin geschickt.

## Benutzen

Einfach `index.html` im Browser öffnen – kein Server, kein Build nötig.

Für den Zugriff von unterwegs (Handy) kannst du die Datei kostenlos hosten,
z.B. über **GitHub Pages**:

1. Repository-Einstellungen → „Pages" → Branch auswählen, auf dem
   `index.html` liegt.
2. Die Seite ist danach unter `https://<dein-user>.github.io/<repo>/`
   erreichbar.

## Rechtlicher Hinweis

Das Tool sammelt nur öffentlich sichtbare Firmendaten (Name, Adresse,
Bewertungen, Telefonnummer) – keine E-Mail-Adressen, kein automatischer
Versand. In Deutschland ist unaufgeforderte Werbung per SMS/E-Mail ohne
vorherige Zustimmung nach dem UWG grundsätzlich unzulässig. Ein
**Telefonanruf** bei einem Unternehmen ist deutlich unkritischer, wenn ein
sachliches Interesse vermutet werden kann. Am sichersten: anrufen, dich kurz
persönlich vorstellen und fragen, ob Interesse an einer Website besteht. SMS
nur persönlich formuliert nach Erstkontakt nutzen – nicht als Massenversand.
Das ersetzt keine Rechtsberatung.
