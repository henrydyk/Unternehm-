import "server-only";
import { cache } from "react";
import { adminClient } from "@/lib/supabase/admin";

/** Felder eines Betriebs, die öffentlich (Formular, Impressum, Status-Seite) angezeigt werden dürfen. */
export type BetriebOeffentlich = {
  id: string;
  slug: string;
  name: string;
  inhaber_name: string | null;
  telefon: string | null;
  email: string | null;
  strasse: string | null;
  plz: string | null;
  ort: string | null;
  website: string | null;
  logo_pfad: string | null;
  farbe: string;
  plz_gebiet: string[];
  rechtsform: string | null;
  registergericht: string | null;
  registernummer: string | null;
  ust_id: string | null;
  handwerkskammer: string | null;
  berufsbezeichnung: string | null;
  impressum_zusatz: string | null;
  datenschutz_zusatz: string | null;
  loeschfrist_monate: number;
};

export type Kategorie = {
  id: string;
  name: string;
  beschreibung: string | null;
  icon: string;
};

export const BETRIEB_FELDER =
  "id, slug, name, inhaber_name, telefon, email, strasse, plz, ort, website, logo_pfad, farbe, plz_gebiet, rechtsform, registergericht, registernummer, ust_id, handwerkskammer, berufsbezeichnung, impressum_zusatz, datenschutz_zusatz, loeschfrist_monate";

/** Lädt einen Betrieb anhand seines Link-Kürzels. Pro Request zwischengespeichert. */
export const ladeBetrieb = cache(async (slug: string): Promise<BetriebOeffentlich | null> => {
  if (!/^[a-z0-9-]{3,60}$/.test(slug)) return null;
  const { data, error } = await adminClient()
    .from("betriebe")
    .select(BETRIEB_FELDER)
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw new Error(`Betrieb konnte nicht geladen werden: ${error.message}`);
  return data as BetriebOeffentlich | null;
});

export const ladeKategorien = cache(async (betriebId: string): Promise<Kategorie[]> => {
  const { data, error } = await adminClient()
    .from("kategorien")
    .select("id, name, beschreibung, icon")
    .eq("betrieb_id", betriebId)
    .eq("aktiv", true)
    .order("sortierung")
    .order("name");
  if (error) throw new Error(`Kategorien konnten nicht geladen werden: ${error.message}`);
  return data ?? [];
});

export function logoUrl(pfad: string | null): string | null {
  if (!pfad) return null;
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/logos/${pfad}`;
}

/** Postanschrift in einer Zeile */
export function anschrift(b: Pick<BetriebOeffentlich, "strasse" | "plz" | "ort">): string {
  return [b.strasse, [b.plz, b.ort].filter(Boolean).join(" ")].filter(Boolean).join(", ");
}

export function telLink(telefon: string): string {
  return `tel:${telefon.replace(/[^\d+]/g, "")}`;
}
