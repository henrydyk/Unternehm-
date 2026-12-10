import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BetriebRahmen } from "@/components/betrieb-rahmen";
import { ladeBetrieb } from "@/lib/betrieb";

export async function generateMetadata({ params }: PageProps<"/b/[slug]/impressum">): Promise<Metadata> {
  const { slug } = await params;
  const betrieb = await ladeBetrieb(slug);
  return { title: betrieb ? `Impressum – ${betrieb.name}` : "Impressum" };
}

export default async function ImpressumPage({ params }: PageProps<"/b/[slug]/impressum">) {
  const { slug } = await params;
  const b = await ladeBetrieb(slug);
  if (!b) notFound();

  return (
    <BetriebRahmen betrieb={b}>
      <article className="space-y-6 [&_h2]:mb-2 [&_h2]:text-xl [&_h2]:font-bold">
        <h1 className="text-3xl font-bold">Impressum</h1>

        <section>
          <h2>Angaben gemäß § 5 DDG</h2>
          <p>
            {b.name}
            {b.rechtsform ? ` (${b.rechtsform})` : ""}
            {b.inhaber_name && (
              <>
                <br />
                Inhaber/Vertreten durch: {b.inhaber_name}
              </>
            )}
            {(b.strasse || b.plz || b.ort) && (
              <>
                <br />
                {b.strasse}
                <br />
                {b.plz} {b.ort}
              </>
            )}
          </p>
        </section>

        <section>
          <h2>Kontakt</h2>
          <p>
            {b.telefon && (
              <>
                Telefon: {b.telefon}
                <br />
              </>
            )}
            {b.email && <>E-Mail: {b.email}</>}
          </p>
        </section>

        {(b.registergericht || b.registernummer) && (
          <section>
            <h2>Registereintrag</h2>
            <p>
              {b.registergericht && (
                <>
                  Registergericht: {b.registergericht}
                  <br />
                </>
              )}
              {b.registernummer && <>Registernummer: {b.registernummer}</>}
            </p>
          </section>
        )}

        {b.ust_id && (
          <section>
            <h2>Umsatzsteuer-ID</h2>
            <p>Umsatzsteuer-Identifikationsnummer gemäß § 27a Umsatzsteuergesetz: {b.ust_id}</p>
          </section>
        )}

        {(b.berufsbezeichnung || b.handwerkskammer) && (
          <section>
            <h2>Berufsrechtliche Angaben</h2>
            <p>
              {b.berufsbezeichnung && (
                <>
                  Berufsbezeichnung: {b.berufsbezeichnung} (verliehen in der Bundesrepublik Deutschland)
                  <br />
                </>
              )}
              {b.handwerkskammer && (
                <>
                  Zuständige Kammer: {b.handwerkskammer}
                  <br />
                </>
              )}
              Es gilt die Handwerksordnung (HwO), einsehbar unter{" "}
              <a href="https://www.gesetze-im-internet.de/hwo/" className="underline" rel="noopener" target="_blank">
                www.gesetze-im-internet.de/hwo
              </a>
              .
            </p>
          </section>
        )}

        <section>
          <h2>Verbraucherstreitbeilegung</h2>
          <p>
            Wir sind nicht bereit oder verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle
            teilzunehmen.
          </p>
        </section>

        {b.impressum_zusatz && (
          <section>
            <p className="whitespace-pre-line">{b.impressum_zusatz}</p>
          </section>
        )}
      </article>
    </BetriebRahmen>
  );
}
