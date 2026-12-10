import type { Metadata } from "next";
import { config } from "@/config";

export const metadata: Metadata = { title: "Datenschutz" };

export default function Datenschutz() {
  const b = config.betreiber;
  return (
    <main className="mx-auto max-w-xl space-y-4 px-4 py-10 text-lg leading-relaxed [&_h2]:mt-6 [&_h2]:text-xl [&_h2]:font-bold">
      <h1 className="text-3xl font-bold">Datenschutz</h1>
      <p>
        Verantwortlich für diese Startseite und für die Konten der Handwerksbetriebe ist {b.name}, {b.anschrift}, E-Mail:{" "}
        {b.email}.
      </p>
      <h2>Anfragen an Handwerksbetriebe</h2>
      <p>
        Wenn Sie über die Seite eines Handwerksbetriebs eine Anfrage senden, ist der jeweilige Betrieb verantwortlich. Wir
        verarbeiten diese Daten nur in seinem Auftrag (Art. 28 DSGVO). Details finden Sie in der Datenschutzerklärung auf
        der Anfrageseite des Betriebs.
      </p>
      <h2>Konten für Handwerksbetriebe</h2>
      <p>
        Für die Anmeldung speichern wir die E-Mail-Adresse und die Angaben zum Betrieb (Art. 6 Abs. 1 lit. b DSGVO).
        Für die Anmeldung wird ein technisch notwendiges Cookie gesetzt. Wir verwenden kein Tracking und keine
        Analyse-Werkzeuge.
      </p>
      <h2>Dienstleister</h2>
      <p>
        Supabase (Datenbank, Frankfurt am Main), Vercel (Hosting, Frankfurt am Main), Resend (E-Mail-Versand, EU),
        Cloudflare (Spam-Schutz). Übermittlungen in die USA sind durch das EU-US Data Privacy Framework bzw.
        Standardvertragsklauseln abgesichert.
      </p>
      <h2>Ihre Rechte</h2>
      <p>
        Auskunft, Berichtigung, Löschung, Einschränkung, Datenübertragbarkeit, Widerspruch sowie Beschwerde bei einer
        Aufsichtsbehörde (Art. 15–21, 77 DSGVO).
      </p>
    </main>
  );
}
