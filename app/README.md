# Auftragsklar – Anfragen für Handwerksbetriebe

Mobile-first Web-App (PWA): Auftraggeber senden in unter 60 Sekunden eine strukturierte Anfrage –
ohne Registrierung, ohne Passwort. Handwerker bekommen alles sortiert aufs Handy.

> „Auftragsklar“ ist ein Arbeitstitel. Ändern über `NEXT_PUBLIC_APP_NAME` bzw. `src/config.ts`.

**Stack:** Next.js 16 (App Router, TypeScript, Tailwind 4) · Supabase (Postgres, Auth, Storage) ·
Resend (E-Mail) · Cloudflare Turnstile (Spam-Schutz) · Vercel (Hosting, Region Frankfurt)

Plan und Stand der Umsetzung: [`docs/PLAN.md`](docs/PLAN.md)

---

## Lokal starten

### Voraussetzungen

- Node.js 22 (oder 20.19+)
- Docker Desktop (für die lokale Supabase-Umgebung)

### Einrichten (einmalig)

```bash
cd app
npm install
npx supabase start          # startet Postgres, Auth, Storage und das Test-Postfach (dauert beim ersten Mal einige Minuten)
cp .env.example .env.local
npx supabase status         # "Publishable key" und "Secret key" in .env.local eintragen
npm run db:reset            # Datenbank neu aufsetzen + Demo-Daten "Müller Sanitär"
npm run dev
```

Dann öffnen:

| Was | Adresse |
|---|---|
| Startseite | http://localhost:3000 |
| Anfrage-Formular (Demo) | http://localhost:3000/b/mueller-sanitaer |
| Test-Postfach (alle E-Mails landen hier) | http://127.0.0.1:54324 |
| Datenbank-Oberfläche (Supabase Studio) | http://127.0.0.1:54323 |

`npm run seed` gibt außerdem die Links zu den Status-Seiten der 5 Beispielanfragen aus, z. B.
http://localhost:3000/s/demo-badsanierung-hausverwaltung-0003 (Angebot gesendet).

### Auf dem eigenen Handy testen

Handy und Rechner im selben WLAN, dann `http://<IP-des-Rechners>:3000/b/mueller-sanitaer` öffnen.
Hinweis: Sprachaufnahmen (Mikrofon) erlauben Browser nur über HTTPS. Dafür
`npx next dev --experimental-https` verwenden oder einen Tunnel (z. B. `cloudflared tunnel --url http://localhost:3000`).
Damit die Links in E-Mails stimmen, `NEXT_PUBLIC_SITE_URL` entsprechend setzen.

### Tests

```bash
npm test             # Unit-Tests (Angebotsrechnung, Validierung, Token, Farben …)
npm run test:db      # Datenbank-Tests: Row Level Security – Betriebe sehen nur ihre eigenen Daten
npm run test:e2e     # End-to-End im Handy-Format (Playwright), braucht laufendes Supabase + Demo-Daten
npm run typecheck && npm run lint
```

---

## Umgebungsvariablen

| Variable | Zweck |
|---|---|
| `NEXT_PUBLIC_SITE_URL` | Öffentliche Adresse der App (für Links in E-Mails), ohne `/` am Ende |
| `NEXT_PUBLIC_APP_NAME` | Produktname (Arbeitstitel) |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase-Projekt-URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Öffentlicher Schlüssel (`sb_publishable_…`) |
| `SUPABASE_SECRET_KEY` | Geheimer Server-Schlüssel (`sb_secret_…`) – **niemals** im Browser verwenden |
| `RESEND_API_KEY` | E-Mail-Versand in Produktion |
| `SMTP_HOST`, `SMTP_PORT` | Nur lokal: Test-Postfach von Supabase (127.0.0.1 / 54325) |
| `MAIL_FROM_ADRESSE` | Absenderadresse, z. B. `anfragen@deine-domain.de` (Domain bei Resend verifizieren) |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | Cloudflare Turnstile. Lokal die Test-Schlüssel aus `.env.example` |
| `RATE_LIMIT_SALT` | Zufallswert zum Hashen von IP-Adressen (`openssl rand -hex 32`) |
| `CRON_SECRET` | Schützt die tägliche Aufräum-Aufgabe (`openssl rand -hex 32`) |
| `NEXT_PUBLIC_BETREIBER_*` | Name, Anschrift, E-Mail, Telefon des Plattformbetreibers (Impressum/Datenschutz) |

Ohne `RESEND_API_KEY` und ohne `SMTP_HOST` werden E-Mails in der Entwicklung nur in der Konsole ausgegeben.
In Produktion ohne Turnstile-Schlüssel werden Anfragen bewusst abgelehnt (damit der Spam-Schutz nicht unbemerkt fehlt).

---

## Deployment (Supabase Cloud + Vercel, alles in Frankfurt)

### 1. Supabase

1. Neues Projekt auf [supabase.com](https://supabase.com) anlegen, **Region: Central EU (Frankfurt)**.
2. Schema einspielen:
   ```bash
   npx supabase login
   npx supabase link --project-ref <projekt-ref>
   npx supabase db push            # spielt supabase/migrations/* ein (inkl. RLS und Storage-Buckets)
   ```
3. Authentication → URL Configuration: **Site URL** = deine Domain, Redirect-URLs: `https://deine-domain.de/**`.
4. Authentication → Emails → Templates: „Magic Link“ und „Confirm signup“ mit dem Inhalt von
   `supabase/templates/magic_link.html` ersetzen (Link **und** 6-stelliger Code – den Code brauchen
   Handwerker in der installierten iPhone-App). Alternativ `npx supabase config push`.
5. Authentication → Emails → SMTP: eigenen SMTP-Server eintragen (z. B. Resend-SMTP, Region EU),
   sonst gelten die sehr niedrigen Versandlimits des Standard-Mailservers.
6. Auftragsverarbeitungsvertrag (DPA) im Supabase-Dashboard abschließen.

### 2. Resend

1. Konto anlegen, Domain hinzufügen und **Region EU (Irland)** wählen, DNS-Einträge setzen.
2. API-Key erzeugen → `RESEND_API_KEY`. `MAIL_FROM_ADRESSE` auf eine Adresse dieser Domain setzen.
3. DPA abschließen.

### 3. Cloudflare Turnstile

Im Cloudflare-Dashboard ein Turnstile-Widget (Modus „Managed“) für deine Domain anlegen →
Site-Key und Secret-Key eintragen.

### 4. Vercel

1. Repository importieren, **Root Directory: `app`**.
2. Alle Umgebungsvariablen aus der Tabelle oben setzen (ohne `SMTP_*`).
3. `vercel.json` legt die Server-Region auf Frankfurt (`fra1`) fest und richtet die tägliche
   Aufräum-Aufgabe ein (`/api/cron/aufraeumen`, 03:17 Uhr UTC). Vercel sendet dabei automatisch
   `CRON_SECRET` mit.
4. DPA mit Vercel abschließen.

---

## Aufbau

```
app/
├─ src/app/
│  ├─ b/[slug]/           Öffentliches Anfrage-Formular eines Betriebs (+ Impressum, Datenschutz)
│  ├─ s/[token]/          Persönliche Status-Seite des Auftraggebers (Zugang nur über geheimen Link)
│  ├─ api/cron/           Tägliches Aufräumen (verwaiste Uploads, Löschfristen, Rate-Limit-Zähler)
│  └─ page.tsx            Startseite
├─ src/components/        UI-Bausteine, Anfrage-Assistent, Status-Seite
├─ src/lib/               Datenzugriff, Validierung, E-Mail, Rate Limiting, Token, Berechnungen
├─ supabase/migrations/   Datenbankschema inkl. Row Level Security und Storage
├─ supabase/tests/        pgTAP-Tests für die Mandantentrennung
├─ scripts/seed.ts        Demo-Daten "Müller Sanitär"
├─ tests/                 Unit-Tests (Vitest)
└─ e2e/                   End-to-End-Tests (Playwright)
```

### Sicherheit & Datenschutz in Kürze

- **Mandantentrennung:** Row Level Security auf allen Tabellen und im Dateispeicher; anonyme Zugriffe
  haben gar keine Rechte. Abgesichert durch automatische Tests (`npm run test:db`).
- **Öffentliches Formular:** Honeypot-Feld, Mindest-Ausfülldauer, Rate Limiting pro (gehashter) IP und
  pro Betrieb, Cloudflare Turnstile. Uploads nur über kurzlebige, signierte Upload-URLs.
- **Status-Link:** 256 Bit Zufall, in der Datenbank nur als SHA-256-Hash gespeichert; Seite mit
  `noindex` und `Referrer-Policy: no-referrer`.
- **DSGVO:** Einwilligung mit Zeitstempel und Textversion, Datenschutzerklärung und Impressum pro Betrieb,
  Selbstlöschung durch den Auftraggeber, automatische Löschung abgesagter Anfragen nach einstellbarer
  Frist, keine Cookies/kein Tracking im Formular, IP-Adressen werden nicht gespeichert.

Die Rechtstexte sind Mustertexte und ersetzen keine Rechtsberatung.
