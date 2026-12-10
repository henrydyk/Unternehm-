"use server";

import { after } from "next/server";
import { config } from "@/config";
import { mailBetriebAnfrageGeloescht, mailBetriebLoeschwunsch } from "@/lib/mail/vorlagen";
import { sendeMail } from "@/lib/mail/senden";
import { aufruferSchluessel, rateLimit } from "@/lib/ratelimit";
import { adminClient } from "@/lib/supabase/admin";
import { hashToken, istGueltigesTokenFormat } from "@/lib/token";
import { loescheDateienDerAnfrage } from "@/lib/loeschen";

type Ergebnis = { ok: true } | { ok: false; fehler: string };

async function findeAnfrage(token: string) {
  if (!istGueltigesTokenFormat(token)) return null;
  const { data } = await adminClient()
    .from("anfragen")
    .select("id, nummer, betrieb_id, betriebe(name, farbe, email)")
    .eq("status_token_hash", hashToken(token))
    .maybeSingle();
  return data as
    | { id: string; nummer: string; betrieb_id: string; betriebe: { name: string; farbe: string; email: string | null } }
    | null;
}

async function pruefeLimit(): Promise<boolean> {
  const ip = await aufruferSchluessel();
  return rateLimit(`kunde-aktion:${ip}`, 30, 3600);
}

/**
 * Kunde zieht die Anfrage zurück: Anfrage, Fotos, Sprachnachricht und Verlauf werden
 * sofort gelöscht. Wurde bereits ein Angebot angenommen, ist das nicht mehr ohne
 * Weiteres möglich (Aufbewahrungspflichten) – dann geht ein Löschwunsch an den Betrieb.
 */
export async function anfrageLoeschen(token: string): Promise<Ergebnis> {
  if (!(await pruefeLimit())) return { ok: false, fehler: "Bitte versuchen Sie es später noch einmal." };
  const anfrage = await findeAnfrage(token);
  if (!anfrage) return { ok: false, fehler: "Diese Anfrage wurde nicht gefunden – vielleicht ist sie bereits gelöscht." };

  const db = adminClient();
  const { count } = await db
    .from("angebote")
    .select("id", { count: "exact", head: true })
    .eq("anfrage_id", anfrage.id)
    .eq("status", "angenommen");
  if ((count ?? 0) > 0) {
    return { ok: false, fehler: "Da Sie bereits ein Angebot angenommen haben, kann die Anfrage nicht direkt gelöscht werden." };
  }

  await loescheDateienDerAnfrage(anfrage.betrieb_id, anfrage.id);
  const { error } = await db.from("anfragen").delete().eq("id", anfrage.id);
  if (error) {
    console.error("Löschen fehlgeschlagen:", error.message);
    return { ok: false, fehler: "Das Löschen hat leider nicht geklappt. Bitte versuchen Sie es erneut." };
  }

  const b = anfrage.betriebe;
  if (b.email) {
    after(async () => {
      const m = mailBetriebAnfrageGeloescht({ betriebName: b.name, farbe: b.farbe, nummer: anfrage.nummer });
      await sendeMail({ an: b.email!, betreff: m.betreff, html: m.html, text: m.text, absenderName: config.produktName });
    });
  }
  return { ok: true };
}

/** Löschwunsch an den Betrieb senden (wenn direkte Löschung nicht möglich ist). */
export async function loeschungBeantragen(token: string): Promise<Ergebnis> {
  if (!(await pruefeLimit())) return { ok: false, fehler: "Bitte versuchen Sie es später noch einmal." };
  const anfrage = await findeAnfrage(token);
  if (!anfrage) return { ok: false, fehler: "Diese Anfrage wurde nicht gefunden." };

  const { error } = await adminClient().from("verlauf").insert({
    anfrage_id: anfrage.id,
    betrieb_id: anfrage.betrieb_id,
    typ: "loeschwunsch",
    akteur: "kunde",
  });
  if (error) return { ok: false, fehler: "Das hat leider nicht geklappt. Bitte versuchen Sie es erneut." };

  const b = anfrage.betriebe;
  if (b.email) {
    after(async () => {
      const m = mailBetriebLoeschwunsch({
        betriebName: b.name,
        farbe: b.farbe,
        nummer: anfrage.nummer,
        anfrageUrl: `${config.siteUrl}/anfragen/${anfrage.id}`,
      });
      await sendeMail({ an: b.email!, betreff: m.betreff, html: m.html, text: m.text, absenderName: config.produktName });
    });
  }
  return { ok: true };
}
