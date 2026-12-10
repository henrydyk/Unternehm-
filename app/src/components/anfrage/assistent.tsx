"use client";

import { ChevronLeft, Phone, Siren } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { anfrageAbsenden, holeUploadZiel } from "@/app/b/[slug]/actions";
import { Knopf, KnopfLink } from "@/components/ui/knopf";
import { Feld, Textfeld } from "@/components/ui/feld";
import { Fortschritt } from "@/components/ui/fortschritt";
import { Fotos, type FotoEintrag } from "@/components/anfrage/fotos";
import { Sprachnachricht, type Aufnahme } from "@/components/anfrage/sprachnachricht";
import { Turnstile, type TurnstileHandle } from "@/components/anfrage/turnstile";
import { Danke } from "@/components/anfrage/danke";
import { config } from "@/config";
import { schrittSchemas, fehlerJeFeld } from "@/lib/anfrage-schema";
import { komprimiereBild, vorschauBild } from "@/lib/bild";
import { KategorieIcon } from "@/lib/icons";
import { imEinzugsgebiet } from "@/lib/plz";
import { browserClient } from "@/lib/supabase/browser";
import { DRINGLICHKEIT, ZEITFENSTER, type Dringlichkeit, type Zeitfenster } from "@/lib/texte";
import { neueUuid } from "@/lib/uuid";

// -----------------------------------------------------------------------------
// Typen und Zwischenspeicher
// -----------------------------------------------------------------------------

type Kategorie = { id: string; name: string; beschreibung: string | null; icon: string };

type Entwurf = {
  entwurfId: string;
  gestartetAm: number;
  kategorieId?: string;
  beschreibung: string;
  dringlichkeit?: Dringlichkeit;
  strasse: string;
  plz: string;
  ort: string;
  zeitfenster: Zeitfenster[];
  zeitHinweis: string;
  name: string;
  telefon: string;
  email: string;
  einwilligung: boolean;
  fotos: FotoEintrag[];
  audio: { pfad?: string; dauerSekunden: number; status: Aufnahme["status"] } | null;
};

type SchrittName = "kategorie" | "beschreibung" | "fotos" | "dringlichkeit" | "adresse" | "zeit" | "kontakt";

const SPEICHER_PREFIX = "anfrage-entwurf:";
const DATEIEN_GUELTIG_MS = 20 * 60 * 60 * 1000; // Entwurfsdateien werden nach 24 h aufgeräumt
const ENTWURF_GUELTIG_MS = 7 * 24 * 60 * 60 * 1000;

function leererEntwurf(): Entwurf {
  return {
    entwurfId: neueUuid(),
    gestartetAm: Date.now(),
    beschreibung: "",
    strasse: "",
    plz: "",
    ort: "",
    zeitfenster: [],
    zeitHinweis: "",
    name: "",
    telefon: "",
    email: "",
    einwilligung: false,
    fotos: [],
    audio: null,
  };
}

function ladeEntwurf(slug: string): Entwurf | null {
  try {
    const roh = localStorage.getItem(SPEICHER_PREFIX + slug);
    if (!roh) return null;
    const e = JSON.parse(roh) as Entwurf;
    const alter = Date.now() - e.gestartetAm;
    if (alter > ENTWURF_GUELTIG_MS) return null;
    // Nur fertig hochgeladene Dateien übernehmen – und nur, solange sie noch existieren
    const dateienGueltig = alter < DATEIEN_GUELTIG_MS;
    return {
      ...leererEntwurf(),
      ...e,
      einwilligung: false,
      fotos: dateienGueltig ? (e.fotos ?? []).filter((f) => f.status === "fertig") : [],
      audio: dateienGueltig && e.audio?.status === "fertig" ? e.audio : null,
    };
  } catch {
    return null;
  }
}

// -----------------------------------------------------------------------------
// Komponente
// -----------------------------------------------------------------------------

export function Assistent({
  slug,
  betriebName,
  telefon,
  plzGebiet,
  kategorien,
}: {
  slug: string;
  betriebName: string;
  telefon: string | null;
  plzGebiet: string[];
  kategorien: Kategorie[];
}) {
  const [e, setE] = useState<Entwurf>(leererEntwurf);
  const [geladen, setGeladen] = useState(false);
  const [fehler, setFehler] = useState<Record<string, string>>({});
  const [abschickFehler, setAbschickFehler] = useState<string | null>(null);
  const [sendet, setSendet] = useState(false);
  const [ergebnis, setErgebnis] = useState<{ nummer: string; statusPfad: string | null } | null>(null);
  const [turnstileToken, setTurnstileToken] = useState<string | undefined>();
  const [abspielUrl, setAbspielUrl] = useState<string | undefined>();
  const [website, setWebsite] = useState(""); // Honeypot
  const turnstile = useRef<TurnstileHandle>(null);
  const ueberschrift = useRef<HTMLHeadingElement>(null);
  const searchParams = useSearchParams();

  const nurEineKategorie = kategorien.length === 1;

  // Entwurf aus dem Gerätespeicher wiederherstellen
  useEffect(() => {
    const gespeichert = ladeEntwurf(slug);
    const basis = gespeichert ?? leererEntwurf();
    // Gibt es nur eine Kategorie, entfällt die Auswahl
    if (nurEineKategorie) basis.kategorieId = kategorien[0].id;
    // Gespeicherte Kategorie existiert evtl. nicht mehr
    else if (basis.kategorieId && !kategorien.some((k) => k.id === basis.kategorieId)) basis.kategorieId = undefined;
    // Wiederherstellen aus dem Gerätespeicher ist nur im Browser möglich (nicht beim Server-Rendern)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setE(basis);
    setGeladen(true);
  }, [slug, nurEineKategorie, kategorien]);

  // Entwurf bei jeder Änderung speichern (ohne Einwilligung – die soll bewusst gegeben werden)
  useEffect(() => {
    if (!geladen || ergebnis) return;
    try {
      localStorage.setItem(SPEICHER_PREFIX + slug, JSON.stringify({ ...e, einwilligung: false }));
    } catch {
      // Speicher voll oder gesperrt (privater Modus) – kein Problem
    }
  }, [e, geladen, ergebnis, slug]);

  const aendern = useCallback((teil: Partial<Entwurf>) => {
    setE((alt) => ({ ...alt, ...teil }));
    setFehler((alt) => {
      const neu = { ...alt };
      for (const k of Object.keys(teil)) delete neu[k];
      return neu;
    });
  }, []);

  // Schrittfolge: Bei Notfall entfällt die Frage nach der Tageszeit,
  // bei nur einer Kategorie die Kategorie-Auswahl.
  const schritte = useMemo<SchrittName[]>(() => {
    const alle: SchrittName[] = ["kategorie", "beschreibung", "fotos", "dringlichkeit", "adresse", "zeit", "kontakt"];
    return alle.filter((s) => !(s === "zeit" && e.dringlichkeit === "notfall") && !(s === "kategorie" && nurEineKategorie));
  }, [e.dringlichkeit, nurEineKategorie]);

  // Schritt aus der URL (?schritt=3) – so funktioniert auch die Zurück-Taste des Handys
  const gewuenscht = Math.max(1, Math.min(schritte.length, Number(searchParams.get("schritt")) || 1)) - 1;

  const pruefeSchritt = useCallback(
    (name: SchrittName): Record<string, string> => {
      let r;
      switch (name) {
        case "kategorie":
          r = schrittSchemas.kategorie.safeParse({ kategorieId: e.kategorieId });
          break;
        case "beschreibung":
          r = schrittSchemas.beschreibung.safeParse({ beschreibung: e.beschreibung, hatAudio: !!e.audio });
          break;
        case "fotos":
          if (e.fotos.some((f) => f.status === "laedt")) return { fotos: "Bitte warten Sie, bis alle Fotos hochgeladen sind." };
          return {};
        case "dringlichkeit":
          r = schrittSchemas.dringlichkeit.safeParse({ dringlichkeit: e.dringlichkeit });
          break;
        case "adresse":
          r = schrittSchemas.adresse.safeParse({ strasse: e.strasse, plz: e.plz, ort: e.ort });
          break;
        case "zeit":
          r = schrittSchemas.zeit.safeParse({ zeitfenster: e.zeitfenster, zeitHinweis: e.zeitHinweis });
          break;
        case "kontakt":
          r = schrittSchemas.kontakt.safeParse({ name: e.name, telefon: e.telefon, email: e.email, einwilligung: e.einwilligung });
          break;
      }
      return r && !r.success ? fehlerJeFeld(r.error) : {};
    },
    [e],
  );

  // Nicht weiter springen als bis zum ersten unvollständigen Schritt (z. B. nach Neuladen)
  const index = useMemo(() => {
    for (let i = 0; i < gewuenscht; i++) {
      if (Object.keys(pruefeSchritt(schritte[i])).length > 0) return i;
    }
    return gewuenscht;
  }, [gewuenscht, schritte, pruefeSchritt]);

  const schritt = schritte[index];

  // Beim Schrittwechsel Überschrift fokussieren (Screenreader) und nach oben scrollen
  const letzterIndex = useRef<number | null>(null);
  useEffect(() => {
    if (!geladen) return;
    if (letzterIndex.current !== null && letzterIndex.current !== index) {
      window.scrollTo({ top: 0 });
      ueberschrift.current?.focus({ preventScroll: true });
    }
    letzterIndex.current = index;
  }, [index, geladen]);

  function geheZu(i: number) {
    window.history.pushState(null, "", `?schritt=${i + 1}`);
  }

  function weiter(naechsterIndex = index + 1) {
    const f = pruefeSchritt(schritt);
    setFehler(f);
    if (Object.keys(f).length > 0) return;
    if (naechsterIndex < schritte.length) geheZu(naechsterIndex);
  }

  function zurueck() {
    if (index > 0) window.history.back();
  }

  // ---------------------------------------------------------------------------
  // Uploads
  // ---------------------------------------------------------------------------

  async function ladeHoch(typ: "foto" | "audio", blob: Blob): Promise<string | null> {
    const ziel = await holeUploadZiel({ slug, entwurfId: e.entwurfId, typ, mimeType: blob.type });
    if (!ziel.ok) {
      setFehler((f) => ({ ...f, [typ === "foto" ? "fotos" : "beschreibung"]: ziel.fehler }));
      return null;
    }
    const { error } = await browserClient()
      .storage.from("medien")
      .uploadToSignedUrl(ziel.pfad, ziel.token, blob, { contentType: blob.type.split(";")[0] });
    if (error) {
      console.error(error);
      return null;
    }
    return ziel.pfad;
  }

  async function fotosHinzufuegen(dateien: File[]) {
    setFehler((f) => ({ ...f, fotos: "" }));
    const neue = await Promise.all(
      dateien.map(async (datei) => ({ id: neueUuid(), datei, vorschau: await vorschauBild(datei) })),
    );
    setE((alt) => ({
      ...alt,
      fotos: [...alt.fotos, ...neue.map((n) => ({ id: n.id, status: "laedt" as const, vorschau: n.vorschau }))].slice(
        0,
        config.maxFotos,
      ),
    }));
    for (const n of neue) {
      const blob = await komprimiereBild(n.datei);
      const pfad = await ladeHoch("foto", blob);
      setE((alt) => ({
        ...alt,
        fotos: alt.fotos.map((f) => (f.id === n.id ? { ...f, status: pfad ? "fertig" : "fehler", pfad: pfad ?? undefined } : f)),
      }));
    }
  }

  async function audioAufgenommen(blob: Blob, dauerSekunden: number, url: string) {
    setAbspielUrl(url);
    aendern({ audio: { dauerSekunden, status: "laedt" } });
    const pfad = await ladeHoch("audio", blob);
    setE((alt) => ({
      ...alt,
      audio: alt.audio ? { ...alt.audio, status: pfad ? "fertig" : "fehler", pfad: pfad ?? undefined } : null,
    }));
  }

  // ---------------------------------------------------------------------------
  // Absenden
  // ---------------------------------------------------------------------------

  async function absenden() {
    const f = pruefeSchritt("kontakt");
    setFehler(f);
    setAbschickFehler(null);
    if (Object.keys(f).length > 0) return;
    if (e.audio?.status === "laedt" || e.fotos.some((x) => x.status === "laedt")) {
      setAbschickFehler("Einen Moment bitte – Ihre Fotos werden noch hochgeladen.");
      return;
    }
    if (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && !turnstileToken) {
      setAbschickFehler("Die Sicherheitsprüfung läuft noch. Bitte warten Sie einen Moment und tippen Sie dann erneut.");
      return;
    }

    setSendet(true);
    try {
      const dateien = [
        ...e.fotos.filter((x) => x.status === "fertig" && x.pfad).map((x) => ({ pfad: x.pfad!, typ: "foto" as const })),
        ...(e.audio?.status === "fertig" && e.audio.pfad
          ? [{ pfad: e.audio.pfad, typ: "audio" as const, dauerSekunden: e.audio.dauerSekunden }]
          : []),
      ];
      const r = await anfrageAbsenden({
        slug,
        entwurfId: e.entwurfId,
        kategorieId: e.kategorieId!,
        beschreibung: e.beschreibung,
        dringlichkeit: e.dringlichkeit!,
        strasse: e.strasse,
        plz: e.plz,
        ort: e.ort,
        zeitfenster: e.zeitfenster,
        zeitHinweis: e.zeitHinweis || undefined,
        name: e.name,
        telefon: e.telefon,
        email: e.email,
        einwilligung: true,
        dateien,
        website,
        gestartetAm: e.gestartetAm,
        turnstileToken,
      });
      if (r.ok) {
        localStorage.removeItem(SPEICHER_PREFIX + slug);
        setErgebnis({ nummer: r.nummer, statusPfad: r.statusPfad });
        window.history.replaceState(null, "", window.location.pathname);
        window.scrollTo({ top: 0 });
      } else {
        setAbschickFehler(r.fehler);
        if (r.turnstileNeu) turnstile.current?.zuruecksetzen();
      }
    } catch (err) {
      console.error(err);
      setAbschickFehler("Keine Verbindung. Bitte prüfen Sie Ihre Internetverbindung und tippen Sie erneut auf „Anfrage absenden“.");
      turnstile.current?.zuruecksetzen();
    } finally {
      setSendet(false);
    }
  }

  // ---------------------------------------------------------------------------
  // Darstellung
  // ---------------------------------------------------------------------------

  if (ergebnis) {
    return (
      <Danke
        name={e.name}
        email={e.email}
        nummer={ergebnis.nummer}
        statusPfad={ergebnis.statusPfad}
        notfall={e.dringlichkeit === "notfall"}
        telefon={telefon}
        betriebName={betriebName}
      />
    );
  }

  if (!geladen) {
    return <div className="h-96 animate-pulse rounded-2xl bg-slate-100" aria-hidden="true" />;
  }

  const kopf = (titel: string, text?: string) => (
    <>
      <Fortschritt schritt={index + 1} von={schritte.length} />
      <h1 ref={ueberschrift} tabIndex={-1} className="mb-2 text-3xl font-bold leading-tight outline-none">
        {titel}
      </h1>
      {text && <p className="mb-6 text-lg text-slate-600">{text}</p>}
      {!text && <div className="mb-6" />}
    </>
  );

  const ausserhalb = e.plz.length === 5 && !imEinzugsgebiet(e.plz, plzGebiet);

  return (
    <div className="pb-6">
      {schritt === "kategorie" && (
        <section>
          {kopf("Worum geht es?", "Tippen Sie auf das passende Feld.")}
          <ul className="grid grid-cols-2 gap-3">
            {kategorien.map((k) => {
              const aktiv = e.kategorieId === k.id;
              return (
                <li key={k.id}>
                  <button
                    type="button"
                    aria-pressed={aktiv}
                    onClick={() => {
                      aendern({ kategorieId: k.id });
                      geheZu(index + 1);
                    }}
                    className={`flex h-full min-h-32 w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 bg-white p-3 text-center shadow-sm transition ${
                      aktiv ? "border-marke ring-4 ring-marke/30" : "border-slate-200 hover:border-slate-400"
                    }`}
                  >
                    <KategorieIcon name={k.icon} className="h-10 w-10 text-marke-akzent" />
                    <span className="text-lg font-semibold leading-tight">{k.name}</span>
                    {k.beschreibung && <span className="text-sm leading-snug text-slate-600">{k.beschreibung}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
          {fehler.kategorieId && (
            <p className="mt-3 text-base font-medium text-red-700" role="alert">
              {fehler.kategorieId}
            </p>
          )}
        </section>
      )}

      {schritt === "beschreibung" && (
        <section>
          {kopf("Was ist passiert?", "Beschreiben Sie kurz das Problem. Stichworte genügen.")}
          <Textfeld
            label="Beschreibung"
            name="beschreibung"
            rows={5}
            value={e.beschreibung}
            onChange={(ev) => aendern({ beschreibung: ev.target.value })}
            placeholder="z. B. Unter der Spüle tropft es seit gestern."
            fehler={fehler.beschreibung}
            maxLength={5000}
          />
          <p className="my-4 text-center text-base text-slate-600">oder</p>
          <Sprachnachricht
            aufnahme={e.audio ? { ...e.audio, abspielUrl } : null}
            onAufgenommen={audioAufgenommen}
            onLoeschen={() => {
              setAbspielUrl(undefined);
              aendern({ audio: null });
            }}
          />
        </section>
      )}

      {schritt === "fotos" && (
        <section>
          {kopf("Haben Sie Fotos?", "Fotos helfen uns sehr, das Problem einzuschätzen. Sie können bis zu 5 Fotos senden.")}
          <Fotos
            fotos={e.fotos}
            onDateien={fotosHinzufuegen}
            onEntfernen={(id) => setE((alt) => ({ ...alt, fotos: alt.fotos.filter((f) => f.id !== id) }))}
          />
          {fehler.fotos && (
            <p className="mt-3 text-base font-medium text-red-700" role="alert">
              {fehler.fotos}
            </p>
          )}
        </section>
      )}

      {schritt === "dringlichkeit" && (
        <section>
          {kopf("Wie dringend ist es?")}
          <div className="grid gap-3" role="radiogroup" aria-label="Dringlichkeit">
            {(Object.keys(DRINGLICHKEIT) as Dringlichkeit[]).map((d) => {
              const aktiv = e.dringlichkeit === d;
              const notfall = d === "notfall";
              return (
                <button
                  key={d}
                  type="button"
                  role="radio"
                  aria-checked={aktiv}
                  onClick={() => {
                    aendern({ dringlichkeit: d });
                    if (!notfall) geheZu(index + 1);
                  }}
                  className={`flex min-h-20 w-full items-start gap-4 rounded-2xl border-2 bg-white p-4 text-left shadow-sm transition ${
                    aktiv
                      ? notfall
                        ? "border-red-600 ring-4 ring-red-200"
                        : "border-marke ring-4 ring-marke/30"
                      : "border-slate-200 hover:border-slate-400"
                  }`}
                >
                  <span
                    className={`mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 ${
                      aktiv ? (notfall ? "border-red-600" : "border-marke") : "border-slate-400"
                    }`}
                    aria-hidden="true"
                  >
                    {aktiv && <span className={`h-3.5 w-3.5 rounded-full ${notfall ? "bg-red-600" : "bg-marke"}`} />}
                  </span>
                  <span>
                    <span className={`flex items-center gap-2 text-xl font-bold ${notfall ? "text-red-700" : ""}`}>
                      {notfall && <Siren className="h-6 w-6" aria-hidden="true" />}
                      {DRINGLICHKEIT[d].titel}
                    </span>
                    <span className="mt-1 block text-base text-slate-600">{DRINGLICHKEIT[d].text}</span>
                  </span>
                </button>
              );
            })}
          </div>
          {e.dringlichkeit === "notfall" && (
            <div className="mt-6 rounded-2xl border-2 border-red-200 bg-red-50 p-4" role="note">
              <p className="mb-2 text-lg font-bold text-red-800">Bei einem Notfall</p>
              <ul className="mb-4 list-disc space-y-1 pl-5 text-base text-red-900">
                <li>Bei Wasser: Hauptwasserhahn zudrehen.</li>
                <li>Bei Gasgeruch: Fenster öffnen, keine Schalter betätigen, Haus verlassen und 112 anrufen.</li>
                <li>Bei Strom: Sicherung ausschalten, nichts berühren.</li>
              </ul>
              {telefon && (
                <KnopfLink href={`tel:${telefon.replace(/[^\d+]/g, "")}`} variante="notfall" className="mb-3">
                  <Phone className="h-5 w-5" aria-hidden="true" /> Jetzt anrufen: {telefon}
                </KnopfLink>
              )}
              <p className="text-base text-red-900">Sie können die Anfrage zusätzlich absenden, damit wir alle Infos und Fotos haben.</p>
            </div>
          )}
          {fehler.dringlichkeit && (
            <p className="mt-3 text-base font-medium text-red-700" role="alert">
              {fehler.dringlichkeit}
            </p>
          )}
        </section>
      )}

      {schritt === "adresse" && (
        <section>
          {kopf("Wo sollen wir hinkommen?", "Die Adresse, an der die Arbeit erledigt werden soll.")}
          <div className="grid gap-5">
            <Feld
              label="Straße und Hausnummer"
              name="strasse"
              autoComplete="street-address"
              value={e.strasse}
              onChange={(ev) => aendern({ strasse: ev.target.value })}
              fehler={fehler.strasse}
              enterKeyHint="next"
            />
            <div className="grid grid-cols-[8rem_1fr] gap-3">
              <Feld
                label="PLZ"
                name="plz"
                inputMode="numeric"
                autoComplete="postal-code"
                maxLength={5}
                value={e.plz}
                onChange={(ev) => aendern({ plz: ev.target.value.replace(/\D/g, "").slice(0, 5) })}
                fehler={fehler.plz}
                enterKeyHint="next"
              />
              <Feld
                label="Ort"
                name="ort"
                autoComplete="address-level2"
                value={e.ort}
                onChange={(ev) => aendern({ ort: ev.target.value })}
                fehler={fehler.ort}
                enterKeyHint="next"
              />
            </div>
            {ausserhalb && (
              <p className="rounded-2xl bg-amber-50 p-4 text-base text-amber-900" role="note">
                Diese Postleitzahl liegt eventuell außerhalb unseres üblichen Einsatzgebiets. Senden Sie Ihre Anfrage
                trotzdem gerne ab – wir melden uns in jedem Fall.
              </p>
            )}
          </div>
        </section>
      )}

      {schritt === "zeit" && (
        <section>
          {kopf("Wann passt es Ihnen am besten?", "Sie können mehrere Zeiten auswählen.")}
          <div className="grid grid-cols-2 gap-3" role="group" aria-label="Bevorzugte Tageszeit">
            {(Object.keys(ZEITFENSTER) as Zeitfenster[]).map((z) => {
              const aktiv = e.zeitfenster.includes(z);
              return (
                <button
                  key={z}
                  type="button"
                  aria-pressed={aktiv}
                  onClick={() => {
                    let neu: Zeitfenster[];
                    if (z === "egal") neu = aktiv ? [] : ["egal"];
                    else neu = aktiv ? e.zeitfenster.filter((x) => x !== z) : [...e.zeitfenster.filter((x) => x !== "egal"), z];
                    aendern({ zeitfenster: neu });
                  }}
                  className={`flex min-h-20 flex-col items-center justify-center rounded-2xl border-2 bg-white p-3 text-center shadow-sm ${
                    aktiv ? "border-marke bg-marke/5 ring-4 ring-marke/30" : "border-slate-200"
                  }`}
                >
                  <span className="text-lg font-bold">{ZEITFENSTER[z].titel}</span>
                  <span className="text-base text-slate-600">{ZEITFENSTER[z].text}</span>
                </button>
              );
            })}
          </div>
          {fehler.zeitfenster && (
            <p className="mt-3 text-base font-medium text-red-700" role="alert">
              {fehler.zeitfenster}
            </p>
          )}
          <Textfeld
            className="mt-6"
            label="Hinweis (freiwillig)"
            name="zeitHinweis"
            rows={2}
            value={e.zeitHinweis}
            onChange={(ev) => aendern({ zeitHinweis: ev.target.value })}
            placeholder="z. B. Freitags geht es nicht."
            maxLength={500}
          />
        </section>
      )}

      {schritt === "kontakt" && (
        <section>
          {kopf("Wie erreichen wir Sie?", "Wir melden uns per Telefon oder E-Mail bei Ihnen.")}
          <form
            id="kontakt-formular"
            className="grid gap-5"
            onSubmit={(ev) => {
              ev.preventDefault();
              void absenden();
            }}
            noValidate
          >
            <Feld
              label="Ihr Name"
              name="name"
              autoComplete="name"
              value={e.name}
              onChange={(ev) => aendern({ name: ev.target.value })}
              fehler={fehler.name}
              enterKeyHint="next"
            />
            <Feld
              label="Telefonnummer"
              name="telefon"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={e.telefon}
              onChange={(ev) => aendern({ telefon: ev.target.value })}
              fehler={fehler.telefon}
              enterKeyHint="next"
            />
            <Feld
              label="E-Mail-Adresse"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              hinweis="Hierhin schicken wir Ihren persönlichen Link, unter dem Sie den Stand Ihrer Anfrage sehen."
              value={e.email}
              onChange={(ev) => aendern({ email: ev.target.value })}
              fehler={fehler.email}
              enterKeyHint="done"
            />

            {/* Honeypot: für Menschen unsichtbar, Bots füllen es aus */}
            <div className="absolute -left-[9999px] h-px w-px overflow-hidden" aria-hidden="true">
              <label htmlFor="website">Website</label>
              <input
                id="website"
                name="website"
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={website}
                onChange={(ev) => setWebsite(ev.target.value)}
              />
            </div>

            <div>
              <label className="flex cursor-pointer items-start gap-4 rounded-2xl border-2 border-slate-200 bg-white p-4">
                <input
                  type="checkbox"
                  checked={e.einwilligung}
                  onChange={(ev) => aendern({ einwilligung: ev.target.checked })}
                  className="mt-1 h-7 w-7 shrink-0 accent-[var(--marke)]"
                  aria-describedby={fehler.einwilligung ? "einwilligung-fehler" : undefined}
                />
                <span className="text-base leading-relaxed text-slate-800">
                  Ich bin einverstanden, dass {betriebName} meine Angaben, Fotos und Sprachnachricht zur Bearbeitung meiner
                  Anfrage speichert und verwendet. Ich kann die Anfrage jederzeit löschen lassen. Mehr dazu in der{" "}
                  <a href={`/b/${slug}/datenschutz`} target="_blank" rel="noopener" className="font-semibold text-marke-akzent underline">
                    Datenschutzerklärung
                  </a>
                  .
                </span>
              </label>
              {fehler.einwilligung && (
                <p id="einwilligung-fehler" className="mt-2 text-base font-medium text-red-700" role="alert">
                  {fehler.einwilligung}
                </p>
              )}
            </div>

            <Turnstile ref={turnstile} onToken={setTurnstileToken} />

            {abschickFehler && (
              <p className="rounded-2xl bg-red-50 p-4 text-base font-medium text-red-800" role="alert">
                {abschickFehler}
              </p>
            )}

          </form>
        </section>
      )}

      {/* Navigationsleiste unten (im Daumenbereich) */}
      <nav
        className="pb-sicher fixed inset-x-0 bottom-0 z-10 border-t border-slate-200 bg-white/95 px-4 pt-3 backdrop-blur"
        aria-label="Schritte"
      >
        <div className="mx-auto flex max-w-xl gap-3">
          {index > 0 && (
            <Knopf variante="sekundaer" breit={false} onClick={zurueck} className="px-4" aria-label="Zurück">
              <ChevronLeft className="h-6 w-6" aria-hidden="true" />
              <span className="sr-only sm:not-sr-only">Zurück</span>
            </Knopf>
          )}
          {schritt !== "kontakt" && schritt !== "kategorie" && !(schritt === "dringlichkeit" && e.dringlichkeit !== "notfall") && (
            <Knopf onClick={() => weiter()} className="flex-1">
              {schritt === "fotos" && e.fotos.length === 0 ? "Ohne Fotos weiter" : "Weiter"}
            </Knopf>
          )}
          {schritt === "kontakt" && (
            <Knopf type="submit" form="kontakt-formular" disabled={sendet} className="flex-1">
              {sendet ? "Wird gesendet …" : "Anfrage absenden"}
            </Knopf>
          )}
          {schritt === "kategorie" && index === 0 && (
            <p className="flex min-h-14 items-center text-base text-slate-600">Ihre Anfrage dauert nur etwa eine Minute.</p>
          )}
          {schritt === "dringlichkeit" && e.dringlichkeit !== "notfall" && (
            <p className="flex min-h-14 items-center text-base text-slate-600">Tippen Sie auf eine Auswahl.</p>
          )}
        </div>
      </nav>
    </div>
  );
}
