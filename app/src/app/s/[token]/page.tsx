import type { Metadata } from "next";
import { Check, Mail, Phone } from "lucide-react";
import { BetriebRahmen } from "@/components/betrieb-rahmen";
import { Loeschen } from "@/components/status/loeschen";
import { KnopfLink } from "@/components/ui/knopf";
import { telLink } from "@/lib/betrieb";
import { euro } from "@/lib/geld";
import { ladeKundenAnsicht, type KundenAnsicht } from "@/lib/kunde";
import { DRINGLICHKEIT, STATUS, STATUS_SCHRITTE, ZEITFENSTER, formatiereDatum, type AnfrageStatus } from "@/lib/texte";

// Status-Seiten sind privat: nicht indexieren, Token nicht per Referer weitergeben
export const metadata: Metadata = {
  title: "Stand Ihrer Anfrage",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function StatusPage({ params }: PageProps<"/s/[token]">) {
  const { token } = await params;
  const ansicht = await ladeKundenAnsicht(token);

  if (!ansicht) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center px-4 py-10 text-lg">
        <h1 className="mb-3 text-3xl font-bold">Anfrage nicht gefunden</h1>
        <p className="text-slate-700">
          Dieser Link ist ungültig oder die Anfrage wurde gelöscht. Bitte prüfen Sie, ob Sie den Link aus Ihrer E-Mail
          vollständig geöffnet haben.
        </p>
      </main>
    );
  }

  const { anfrage, betrieb, medien, verlauf, angebot, termine } = ansicht;
  const fotos = medien.filter((m) => m.typ === "foto");
  const audio = medien.find((m) => m.typ === "audio");
  const loeschwunsch = verlauf.some((v) => v.typ === "loeschwunsch");
  const angebotAngenommen = angebot?.status === "angenommen";

  return (
    <BetriebRahmen betrieb={betrieb}>
      <h1 className="text-3xl font-bold">Ihre Anfrage</h1>
      <p className="mt-1 mb-6 text-lg text-slate-600">
        {anfrage.nummer} · {anfrage.kategorie_name} · vom {formatiereDatum(anfrage.created_at, false)}
      </p>

      {anfrage.status === "abgelehnt" ? (
        <div className="mb-8 rounded-2xl border-2 border-amber-200 bg-amber-50 p-5">
          <p className="text-xl font-bold text-amber-900">{STATUS.abgelehnt.titel}</p>
          <p className="mt-2 text-lg text-amber-900">
            {STATUS.abgelehnt.kunde} Bitte entschuldigen Sie. Bei Fragen erreichen Sie uns gerne telefonisch.
          </p>
        </div>
      ) : (
        <Fortschrittsanzeige status={anfrage.status} verlauf={verlauf} />
      )}

      <AngebotUndTermine angebot={angebot} termine={termine} jetzt={ansicht.geladenAm} />

      {/* Kontakt */}
      <section className="mb-8 grid gap-3" aria-label="Kontakt">
        {betrieb.telefon && (
          <KnopfLink href={telLink(betrieb.telefon)} variante="primaer">
            <Phone className="h-5 w-5" aria-hidden="true" /> {betrieb.name} anrufen
          </KnopfLink>
        )}
        {betrieb.email && (
          <KnopfLink href={`mailto:${betrieb.email}?subject=${encodeURIComponent(`Anfrage ${anfrage.nummer}`)}`} variante="sekundaer">
            <Mail className="h-5 w-5" aria-hidden="true" /> E-Mail schreiben
          </KnopfLink>
        )}
      </section>

      {/* Angaben */}
      <section className="mb-8 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <h2 className="mb-4 text-2xl font-bold">Ihre Angaben</h2>
        <dl className="space-y-4">
          {anfrage.beschreibung && (
            <div>
              <dt className="text-base font-semibold text-slate-600">Beschreibung</dt>
              <dd className="whitespace-pre-line">{anfrage.beschreibung}</dd>
            </div>
          )}
          {audio && (
            <div>
              <dt className="text-base font-semibold text-slate-600">Sprachnachricht</dt>
              <dd>
                <audio controls preload="none" src={audio.url} className="mt-1 w-full" />
              </dd>
            </div>
          )}
          {fotos.length > 0 && (
            <div>
              <dt className="mb-2 text-base font-semibold text-slate-600">Fotos</dt>
              <dd>
                <ul className="grid grid-cols-3 gap-2">
                  {fotos.map((f, i) => (
                    <li key={f.url}>
                      <a href={f.url} target="_blank" rel="noopener noreferrer" className="block aspect-square overflow-hidden rounded-xl bg-slate-100">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={f.url} alt={`Foto ${i + 1}`} className="h-full w-full object-cover" loading="lazy" />
                      </a>
                    </li>
                  ))}
                </ul>
              </dd>
            </div>
          )}
          <div>
            <dt className="text-base font-semibold text-slate-600">Dringlichkeit</dt>
            <dd>{DRINGLICHKEIT[anfrage.dringlichkeit].titel}</dd>
          </div>
          <div>
            <dt className="text-base font-semibold text-slate-600">Adresse</dt>
            <dd>
              {anfrage.strasse}, {anfrage.plz} {anfrage.ort}
            </dd>
          </div>
          {anfrage.zeitfenster.length > 0 && (
            <div>
              <dt className="text-base font-semibold text-slate-600">Wunschzeit</dt>
              <dd>
                {anfrage.zeitfenster.map((z) => ZEITFENSTER[z]?.titel ?? z).join(", ")}
                {anfrage.zeit_hinweis ? ` – ${anfrage.zeit_hinweis}` : ""}
              </dd>
            </div>
          )}
        </dl>
      </section>

      {/* Löschen */}
      <section className="mb-4">
        <h2 className="mb-3 text-xl font-bold">Anfrage nicht mehr nötig?</h2>
        <Loeschen token={token} direktMoeglich={!angebotAngenommen} wunschGesendet={loeschwunsch} />
      </section>
    </BetriebRahmen>
  );
}

function Fortschrittsanzeige({ status, verlauf }: { status: AnfrageStatus; verlauf: KundenAnsicht["verlauf"] }) {
  const aktuell = STATUS_SCHRITTE.indexOf(status);
  // Wann wurde welcher Status erreicht?
  const erreicht = new Map<string, string>();
  for (const v of verlauf) {
    if (v.typ === "eingegangen") erreicht.set("eingegangen", v.created_at);
    if (v.typ === "status" && typeof v.daten?.nach === "string") erreicht.set(v.daten.nach, v.created_at);
  }

  return (
    <section className="mb-8 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200" aria-label="Stand Ihrer Anfrage">
      <ol>
        {STATUS_SCHRITTE.map((s, i) => {
          const fertig = i < aktuell;
          const istAktuell = i === aktuell;
          const uebersprungen = fertig && !erreicht.has(s);
          const datum = erreicht.get(s);
          const letzter = i === STATUS_SCHRITTE.length - 1;
          return (
            <li key={s} className="relative flex gap-4 pb-6 last:pb-0" aria-current={istAktuell ? "step" : undefined}>
              {!letzter && (
                <span
                  className={`absolute left-[17px] top-10 h-[calc(100%-2.5rem)] w-0.5 ${fertig ? "bg-green-600" : "bg-slate-200"}`}
                  aria-hidden="true"
                />
              )}
              <span
                className={`relative z-[1] flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 text-base font-bold ${
                  fertig && !uebersprungen
                    ? "border-green-600 bg-green-600 text-white"
                    : istAktuell
                      ? "border-marke bg-marke text-marke-text"
                      : uebersprungen
                        ? "border-dashed border-slate-300 bg-white text-slate-400"
                        : "border-slate-300 bg-white text-slate-400"
                }`}
                aria-hidden="true"
              >
                {fertig && !uebersprungen ? <Check className="h-5 w-5" /> : uebersprungen ? "–" : i + 1}
              </span>
              <div className="pt-1">
                <p className={`text-lg font-bold ${(!fertig && !istAktuell) || uebersprungen ? "text-slate-400" : ""}`}>
                  {STATUS[s].titel}
                  <span className="sr-only">
                    {fertig ? (uebersprungen ? " – übersprungen" : " – erledigt") : istAktuell ? " – aktueller Stand" : " – noch offen"}
                  </span>
                </p>
                {uebersprungen && <p className="text-base text-slate-500">Nicht nötig</p>}
                {datum && (fertig || istAktuell) && <p className="text-base text-slate-500">{formatiereDatum(datum)}</p>}
                {istAktuell && <p className="mt-1 text-lg text-slate-800">{STATUS[s].kunde}</p>}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function AngebotUndTermine({ angebot, termine, jetzt }: Pick<KundenAnsicht, "angebot" | "termine"> & { jetzt: number }) {
  // Nur kommende Termine anzeigen
  const bestaetigt = termine.find((t) => t.status === "bestaetigt" && new Date(t.ende).getTime() > jetzt);
  const offeneRunde = termine.length > 0 ? termine[0].runde : null;
  const vorschlaege = termine.filter((t) => t.status === "vorgeschlagen" && t.runde === offeneRunde);

  if (!angebot && !bestaetigt && vorschlaege.length === 0) return null;

  return (
    <div className="mb-8 grid gap-4">
      {bestaetigt && (
        <section className="rounded-2xl border-2 border-green-200 bg-green-50 p-5">
          <h2 className="mb-1 text-xl font-bold text-green-900">Ihr Termin</h2>
          <p className="text-2xl font-bold">{formatiereDatum(bestaetigt.beginn, false)}</p>
          <p className="text-lg">
            {zeitspanne(bestaetigt.beginn, bestaetigt.ende)}
          </p>
        </section>
      )}

      {!bestaetigt && vorschlaege.length > 0 && (
        <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
          <h2 className="mb-3 text-xl font-bold">Terminvorschläge</h2>
          <ul className="space-y-2">
            {vorschlaege.map((t) => (
              <li key={t.id} className="rounded-xl border-2 border-slate-200 p-3">
                <p className="text-lg font-bold">{formatiereDatum(t.beginn, false)}</p>
                <p className="text-base">{zeitspanne(t.beginn, t.ende)}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {angebot && (
        <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
          <h2 className="mb-1 text-xl font-bold">Ihr Angebot {angebot.nummer}</h2>
          <p className="text-2xl font-bold">{euro(angebot.summe_brutto_cent)}</p>
          <p className="text-base text-slate-600">
            {angebot.kleinunternehmer ? "Gemäß § 19 UStG ohne Umsatzsteuer" : "inkl. Mehrwertsteuer"}
            {angebot.gueltig_bis ? ` · gültig bis ${formatiereDatum(angebot.gueltig_bis, false)}` : ""}
          </p>
          {angebot.status === "angenommen" && (
            <p className="mt-3 rounded-xl bg-green-50 p-3 text-lg font-semibold text-green-900">Sie haben das Angebot angenommen.</p>
          )}
          {angebot.status === "abgelehnt" && (
            <p className="mt-3 rounded-xl bg-slate-100 p-3 text-lg text-slate-800">Sie haben das Angebot abgelehnt.</p>
          )}
        </section>
      )}
    </div>
  );
}

function zeitspanne(beginn: string, ende: string): string {
  const f = new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", hour: "2-digit", minute: "2-digit" });
  return `${f.format(new Date(beginn))} – ${f.format(new Date(ende))} Uhr`;
}
