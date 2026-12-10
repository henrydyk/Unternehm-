import "server-only";
import { cache } from "react";
import { BETRIEB_FELDER, type BetriebOeffentlich } from "@/lib/betrieb";
import { adminClient } from "@/lib/supabase/admin";
import { hashToken, istGueltigesTokenFormat } from "@/lib/token";
import type { AnfrageStatus, Dringlichkeit, Zeitfenster } from "@/lib/texte";

/**
 * Alles, was der Auftraggeber auf seiner Status-Seite sieht.
 * Zugriff ausschließlich über den geheimen Status-Token (nur der Hash liegt in der DB).
 */
export type KundenAnsicht = {
  anfrage: {
    id: string;
    betrieb_id: string;
    nummer: string;
    kategorie_name: string | null;
    beschreibung: string;
    dringlichkeit: Dringlichkeit;
    strasse: string;
    plz: string;
    ort: string;
    zeitfenster: Zeitfenster[];
    zeit_hinweis: string | null;
    kontakt_name: string;
    status: AnfrageStatus;
    created_at: string;
    rechnung_pfad: string | null;
  };
  betrieb: BetriebOeffentlich;
  medien: { typ: "foto" | "audio"; url: string; dauer_sekunden: number | null }[];
  verlauf: { typ: string; akteur: string; daten: Record<string, unknown>; created_at: string }[];
  angebot: {
    id: string;
    nummer: string;
    status: "gesendet" | "angenommen" | "abgelehnt";
    summe_brutto_cent: number;
    lohnanteil_brutto_cent: number;
    kleinunternehmer: boolean;
    gueltig_bis: string | null;
    gesendet_am: string | null;
    pdf_pfad: string | null;
  } | null;
  termine: { id: string; runde: number; beginn: string; ende: string; status: "vorgeschlagen" | "bestaetigt" | "verworfen" }[];
  /** Zeitpunkt des Ladens (ms) – z. B. um vergangene Termine auszublenden */
  geladenAm: number;
};

export const ladeKundenAnsicht = cache(async (token: string): Promise<KundenAnsicht | null> => {
  if (!istGueltigesTokenFormat(token)) return null;
  const db = adminClient();

  const { data: anfrage } = await db
    .from("anfragen")
    .select(
      "id, betrieb_id, nummer, kategorie_name, beschreibung, dringlichkeit, strasse, plz, ort, zeitfenster, zeit_hinweis, kontakt_name, status, created_at, rechnung_pfad",
    )
    .eq("status_token_hash", hashToken(token))
    .maybeSingle();
  if (!anfrage) return null;

  const [betrieb, medien, verlauf, angebote, termine] = await Promise.all([
    db.from("betriebe").select(BETRIEB_FELDER).eq("id", anfrage.betrieb_id).single(),
    db.from("anfrage_medien").select("typ, pfad, dauer_sekunden").eq("anfrage_id", anfrage.id).order("sortierung"),
    db
      .from("verlauf")
      .select("typ, akteur, daten, created_at")
      .eq("anfrage_id", anfrage.id)
      .eq("oeffentlich", true)
      .order("created_at"),
    db
      .from("angebote")
      .select("id, nummer, status, summe_brutto_cent, lohnanteil_brutto_cent, kleinunternehmer, gueltig_bis, gesendet_am, pdf_pfad")
      .eq("anfrage_id", anfrage.id)
      .neq("status", "entwurf")
      .order("created_at", { ascending: false })
      .limit(1),
    db
      .from("termine")
      .select("id, runde, beginn, ende, status")
      .eq("anfrage_id", anfrage.id)
      .order("runde", { ascending: false })
      .order("beginn"),
  ]);

  if (!betrieb.data) return null;

  // Kurzlebige, signierte Links für Fotos/Sprachnachricht (1 Stunde)
  const pfade = (medien.data ?? []).map((m) => m.pfad);
  let urls: Record<string, string> = {};
  if (pfade.length > 0) {
    const { data } = await db.storage.from("medien").createSignedUrls(pfade, 3600);
    urls = Object.fromEntries((data ?? []).filter((d) => d.signedUrl).map((d) => [d.path, d.signedUrl]));
  }

  return {
    anfrage: anfrage as KundenAnsicht["anfrage"],
    betrieb: betrieb.data as BetriebOeffentlich,
    medien: (medien.data ?? [])
      .filter((m) => urls[m.pfad])
      .map((m) => ({ typ: m.typ, url: urls[m.pfad], dauer_sekunden: m.dauer_sekunden })),
    verlauf: (verlauf.data ?? []) as KundenAnsicht["verlauf"],
    angebot: (angebote.data?.[0] as KundenAnsicht["angebot"]) ?? null,
    termine: (termine.data ?? []) as KundenAnsicht["termine"],
    geladenAm: Date.now(),
  };
});
