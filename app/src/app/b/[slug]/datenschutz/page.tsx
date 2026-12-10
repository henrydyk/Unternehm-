import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BetriebRahmen } from "@/components/betrieb-rahmen";
import { config } from "@/config";
import { anschrift, ladeBetrieb } from "@/lib/betrieb";

export async function generateMetadata({ params }: PageProps<"/b/[slug]/datenschutz">): Promise<Metadata> {
  const { slug } = await params;
  const betrieb = await ladeBetrieb(slug);
  return { title: betrieb ? `Datenschutz – ${betrieb.name}` : "Datenschutz" };
}

/**
 * Datenschutzerklärung für das Anfrage-Formular eines Betriebs.
 * Mustertext – ersetzt keine Rechtsberatung. Betriebe können eigene Ergänzungen hinterlegen.
 */
export default async function DatenschutzPage({ params }: PageProps<"/b/[slug]/datenschutz">) {
  const { slug } = await params;
  const b = await ladeBetrieb(slug);
  if (!b) notFound();
  const betreiber = config.betreiber;

  return (
    <BetriebRahmen betrieb={b}>
      <article className="space-y-6 leading-relaxed [&_h2]:mb-2 [&_h2]:text-xl [&_h2]:font-bold [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-6">
        <h1 className="text-3xl font-bold">Datenschutz</h1>
        <p>
          Hier erklären wir in einfachen Worten, was mit Ihren Angaben passiert, wenn Sie uns über dieses Formular eine
          Anfrage senden.
        </p>

        <section>
          <h2>1. Wer ist verantwortlich?</h2>
          <p>
            {b.name}
            {b.inhaber_name ? `, ${b.inhaber_name}` : ""}
            <br />
            {anschrift(b) || "Anschrift siehe Impressum"}
            {b.telefon && (
              <>
                <br />
                Telefon: {b.telefon}
              </>
            )}
            {b.email && (
              <>
                <br />
                E-Mail: {b.email}
              </>
            )}
          </p>
        </section>

        <section>
          <h2>2. Welche Daten verarbeiten wir?</h2>
          <ul>
            <li>Worum es geht (Kategorie) und Ihre Beschreibung des Problems</li>
            <li>Fotos und eine Sprachnachricht, wenn Sie diese freiwillig mitsenden</li>
            <li>Dringlichkeit und Ihre Wunschzeiten</li>
            <li>Die Adresse des Einsatzorts</li>
            <li>Ihren Namen, Ihre Telefonnummer und Ihre E-Mail-Adresse</li>
            <li>
              Technische Daten zum Schutz vor Missbrauch: Ihre IP-Adresse wird nicht gespeichert, sondern nur in
              unkenntlich gemachter Form (als Prüfsumme) kurzzeitig gezählt, um massenhafte Spam-Anfragen zu verhindern.
            </li>
          </ul>
          <p className="mt-2">
            Bitte fotografieren Sie nach Möglichkeit keine Personen und keine Dokumente mit persönlichen Angaben.
          </p>
        </section>

        <section>
          <h2>3. Wofür und auf welcher Rechtsgrundlage?</h2>
          <ul>
            <li>
              Bearbeitung Ihrer Anfrage, Erstellung von Angeboten, Abstimmung von Terminen und Durchführung des Auftrags
              (Art. 6 Abs. 1 lit. b DSGVO – Vertragsanbahnung und Vertragserfüllung).
            </li>
            <li>
              Fotos und Sprachnachricht verarbeiten wir auf Grundlage Ihrer Einwilligung (Art. 6 Abs. 1 lit. a DSGVO). Sie
              können die Einwilligung jederzeit mit Wirkung für die Zukunft widerrufen.
            </li>
            <li>
              Schutz des Formulars vor Spam und Missbrauch (Art. 6 Abs. 1 lit. f DSGVO – unser berechtigtes Interesse an
              einem sicheren Betrieb).
            </li>
            <li>
              Erfüllung gesetzlicher Aufbewahrungspflichten, z. B. für angenommene Angebote und Rechnungen (Art. 6 Abs. 1
              lit. c DSGVO).
            </li>
          </ul>
        </section>

        <section>
          <h2>4. Wer bekommt Ihre Daten?</h2>
          <p className="mb-2">
            Ihre Angaben sehen nur wir. Für den technischen Betrieb setzen wir sorgfältig ausgewählte Dienstleister ein, mit
            denen Verträge zur Auftragsverarbeitung (Art. 28 DSGVO) bestehen:
          </p>
          <ul>
            <li>
              {betreiber.name}, {betreiber.anschrift} – Betreiber der Anfrage-Plattform „{config.produktName}“
            </li>
            <li>Supabase – Datenbank und Dateispeicher, Rechenzentrum in Frankfurt am Main (EU)</li>
            <li>Vercel Inc. – Bereitstellung der Webseite, Serverstandort Frankfurt am Main (EU)</li>
            <li>Resend – Versand von E-Mails (EU-Region)</li>
            <li>Cloudflare Inc. – Spam-Schutz „Turnstile“ im Formular</li>
          </ul>
          <p className="mt-2">
            Einige dieser Anbieter haben ihren Sitz in den USA. Eine Übermittlung dorthin ist nicht ausgeschlossen; sie ist
            durch das EU-US Data Privacy Framework bzw. EU-Standardvertragsklauseln abgesichert. Wir verkaufen Ihre Daten
            nicht und geben sie nicht für Werbung weiter.
          </p>
        </section>

        <section>
          <h2>5. Wie lange speichern wir Ihre Daten?</h2>
          <p>
            So lange, wie wir sie für die Bearbeitung Ihrer Anfrage und die Durchführung des Auftrags brauchen. Anfragen,
            aus denen kein Auftrag wird, löschen wir automatisch spätestens {b.loeschfrist_monate} Monate nach der Absage.
            Gesetzliche Aufbewahrungsfristen (z. B. 6 Jahre für Geschäftsbriefe wie angenommene Angebote, 8 Jahre für
            Rechnungen) bleiben unberührt.
          </p>
        </section>

        <section>
          <h2>6. Ihre Rechte</h2>
          <p className="mb-2">Sie haben jederzeit das Recht auf:</p>
          <ul>
            <li>Auskunft über Ihre gespeicherten Daten (Art. 15 DSGVO)</li>
            <li>Berichtigung falscher Daten (Art. 16 DSGVO)</li>
            <li>Löschung (Art. 17 DSGVO) und Einschränkung der Verarbeitung (Art. 18 DSGVO)</li>
            <li>Datenübertragbarkeit (Art. 20 DSGVO)</li>
            <li>Widerspruch gegen die Verarbeitung (Art. 21 DSGVO)</li>
            <li>Widerruf einer Einwilligung (Art. 7 Abs. 3 DSGVO)</li>
            <li>Beschwerde bei einer Datenschutz-Aufsichtsbehörde (Art. 77 DSGVO)</li>
          </ul>
          <p className="mt-2">
            <strong>Am einfachsten:</strong> Über Ihren persönlichen Link aus der Bestätigungs-E-Mail können Sie Ihre
            Anfrage jederzeit selbst zurückziehen und löschen. Oder Sie schreiben uns formlos.
          </p>
        </section>

        <section>
          <h2>7. Cookies und Speicher im Browser</h2>
          <p>
            Wir verwenden keine Werbe- oder Analyse-Cookies und kein Tracking. Damit nichts verloren geht, merkt sich Ihr
            Browser Ihre Eingaben bis zum Absenden (lokaler Speicher auf Ihrem Gerät); nach dem Absenden werden sie dort
            gelöscht. Der Spam-Schutz Turnstile kann technisch notwendige Informationen im Browser verarbeiten.
          </p>
        </section>

        {b.datenschutz_zusatz && (
          <section>
            <h2>8. Ergänzende Hinweise</h2>
            <p className="whitespace-pre-line">{b.datenschutz_zusatz}</p>
          </section>
        )}

        <p className="text-base text-slate-500">Stand: Dezember 2026</p>
      </article>
    </BetriebRahmen>
  );
}
