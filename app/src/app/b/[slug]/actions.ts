"use server";

import { after } from "next/server";
import { headers } from "next/headers";
import { config } from "@/config";
import { anfrageSchema, type AnfrageDaten } from "@/lib/anfrage-schema";
import { ladeBetrieb } from "@/lib/betrieb";
import { mailBetriebNeueAnfrage, mailKundeEingang } from "@/lib/mail/vorlagen";
import { sendeMail } from "@/lib/mail/senden";
import { imEinzugsgebiet } from "@/lib/plz";
import { aufruferSchluessel, rateLimit } from "@/lib/ratelimit";
import { adminClient } from "@/lib/supabase/admin";
import { neuerStatusToken } from "@/lib/token";
import { pruefeTurnstile } from "@/lib/turnstile";
import { benachrichtigeBetriebPush } from "@/lib/push";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ERLAUBTE_TYPEN: Record<"foto" | "audio", Record<string, string>> = {
  foto: { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic", "image/heif": "heif" },
  audio: { "audio/webm": "webm", "audio/mp4": "m4a", "audio/mpeg": "mp3", "audio/ogg": "ogg", "audio/aac": "aac", "audio/x-m4a": "m4a" },
};

function entwurfOrdner(betriebId: string, entwurfId: string) {
  return `entwuerfe/${betriebId}/${entwurfId}`;
}

// -----------------------------------------------------------------------------
// Upload-Ziel: signierte URL, mit der der Browser direkt in den Speicher hochlädt
// -----------------------------------------------------------------------------

export type UploadZiel = { ok: true; pfad: string; token: string } | { ok: false; fehler: string };

export async function holeUploadZiel(eingabe: {
  slug: string;
  entwurfId: string;
  typ: "foto" | "audio";
  mimeType: string;
}): Promise<UploadZiel> {
  const { slug, entwurfId, typ } = eingabe;
  const mime = String(eingabe.mimeType || "").split(";")[0].trim().toLowerCase();
  const endung = ERLAUBTE_TYPEN[typ]?.[mime];
  if (!UUID.test(entwurfId) || !endung) {
    return { ok: false, fehler: "Diese Datei kann leider nicht hochgeladen werden." };
  }

  const ip = await aufruferSchluessel();
  if (!(await rateLimit(`upload:${ip}`, 60, 3600))) {
    return { ok: false, fehler: "Zu viele Uploads. Bitte versuchen Sie es später noch einmal." };
  }

  const betrieb = await ladeBetrieb(slug);
  if (!betrieb) return { ok: false, fehler: "Betrieb nicht gefunden." };

  const speicher = adminClient().storage.from("medien");
  const ordner = entwurfOrdner(betrieb.id, entwurfId);
  const { data: vorhanden } = await speicher.list(ordner, { limit: 50 });
  if ((vorhanden?.length ?? 0) >= config.maxFotos + 3) {
    return { ok: false, fehler: `Sie können höchstens ${config.maxFotos} Fotos hochladen.` };
  }

  const pfad = `${ordner}/${typ}-${crypto.randomUUID()}.${endung}`;
  const { data, error } = await speicher.createSignedUploadUrl(pfad);
  if (error || !data) {
    console.error("Upload-URL fehlgeschlagen:", error?.message);
    return { ok: false, fehler: "Das Hochladen hat nicht geklappt. Bitte versuchen Sie es erneut." };
  }
  return { ok: true, pfad: data.path, token: data.token };
}

// -----------------------------------------------------------------------------
// Anfrage absenden
// -----------------------------------------------------------------------------

export type AbsendenErgebnis =
  | { ok: true; nummer: string; statusPfad: string | null }
  | { ok: false; fehler: string; turnstileNeu?: boolean };

export async function anfrageAbsenden(eingabe: AnfrageDaten): Promise<AbsendenErgebnis> {
  const geprueft = anfrageSchema.safeParse(eingabe);
  if (!geprueft.success) {
    return { ok: false, fehler: "Einige Angaben fehlen oder sind unvollständig. Bitte prüfen Sie Ihre Eingaben." };
  }
  const d = geprueft.data;

  // 1) Spam-Schutz: Honeypot und Mindest-Ausfülldauer. Bots bekommen eine
  //    scheinbare Erfolgsmeldung, damit sie nichts über den Schutz lernen.
  const zuSchnell = Date.now() - d.gestartetAm < 4000;
  if ((d.website && d.website.trim() !== "") || zuSchnell) {
    return { ok: true, nummer: "A-0000", statusPfad: null };
  }

  // 2) Rate Limit (pro gehashter IP)
  const ip = await aufruferSchluessel();
  const okKurz = await rateLimit(`anfrage:${ip}:10min`, 5, 600);
  const okTag = await rateLimit(`anfrage:${ip}:tag`, 20, 86400);
  if (!okKurz || !okTag) {
    return {
      ok: false,
      fehler: "Sie haben in kurzer Zeit sehr viele Anfragen gesendet. Bitte warten Sie einige Minuten oder rufen Sie uns an.",
    };
  }

  // 3) Cloudflare Turnstile
  const h = await headers();
  const echteIp = h.get("x-real-ip") || h.get("x-forwarded-for")?.split(",")[0]?.trim() || undefined;
  if (!(await pruefeTurnstile(d.turnstileToken, echteIp))) {
    return {
      ok: false,
      fehler: "Die Sicherheitsprüfung hat nicht geklappt. Bitte tippen Sie noch einmal auf „Anfrage absenden“.",
      turnstileNeu: true,
    };
  }

  // 4) Betrieb und Kategorie prüfen
  const betrieb = await ladeBetrieb(d.slug);
  if (!betrieb) return { ok: false, fehler: "Dieser Betrieb wurde nicht gefunden." };

  const okBetrieb = await rateLimit(`anfrage-betrieb:${betrieb.id}`, 120, 3600);
  if (!okBetrieb) {
    return { ok: false, fehler: "Gerade gehen sehr viele Anfragen ein. Bitte versuchen Sie es in ein paar Minuten erneut." };
  }

  const db = adminClient();
  const { data: kategorie } = await db
    .from("kategorien")
    .select("id, name")
    .eq("id", d.kategorieId)
    .eq("betrieb_id", betrieb.id)
    .maybeSingle();
  if (!kategorie) return { ok: false, fehler: "Bitte wählen Sie aus, worum es geht." };

  // 5) Anfrage speichern
  const { token, hash } = neuerStatusToken();
  const ausserhalbGebiet = !imEinzugsgebiet(d.plz, betrieb.plz_gebiet);
  const zeitfenster = d.dringlichkeit === "notfall" ? [] : d.zeitfenster;

  const { data: anfrage, error } = await db
    .from("anfragen")
    .insert({
      betrieb_id: betrieb.id,
      kategorie_id: kategorie.id,
      kategorie_name: kategorie.name,
      beschreibung: d.beschreibung,
      dringlichkeit: d.dringlichkeit,
      strasse: d.strasse,
      plz: d.plz,
      ort: d.ort,
      zeitfenster,
      zeit_hinweis: d.zeitHinweis || null,
      kontakt_name: d.name,
      kontakt_telefon: d.telefon,
      kontakt_email: d.email.toLowerCase(),
      ausserhalb_gebiet: ausserhalbGebiet,
      status_token_hash: hash,
      einwilligung_am: new Date().toISOString(),
      einwilligung_version: config.einwilligungVersion,
    })
    .select("id, nummer")
    .single();

  if (error || !anfrage) {
    console.error("Anfrage speichern fehlgeschlagen:", error?.message);
    return { ok: false, fehler: "Das Absenden hat leider nicht geklappt. Bitte versuchen Sie es noch einmal." };
  }

  // 6) Hochgeladene Dateien aus dem Entwurfsordner übernehmen
  const { anzahlFotos, hatAudio } = await uebernehmeDateien(betrieb.id, anfrage.id, d);

  // 7) Benachrichtigungen erst nach der Antwort an den Browser versenden
  const statusPfad = `/s/${token}`;
  after(async () => {
    const statusUrl = `${config.siteUrl}${statusPfad}`;
    const kunde = mailKundeEingang({
      betriebName: betrieb.name,
      farbe: betrieb.farbe,
      betriebTelefon: betrieb.telefon,
      kundeName: d.name,
      nummer: anfrage.nummer,
      statusUrl,
      dringlichkeit: d.dringlichkeit,
    });
    await sendeMail({
      an: d.email,
      betreff: kunde.betreff,
      html: kunde.html,
      text: kunde.text,
      absenderName: betrieb.name,
      antwortAn: betrieb.email ?? undefined,
    });

    const adresse = `${d.strasse}, ${d.plz} ${d.ort}`;
    if (betrieb.email) {
      const intern = mailBetriebNeueAnfrage({
        betriebName: betrieb.name,
        farbe: betrieb.farbe,
        nummer: anfrage.nummer,
        anfrageUrl: `${config.siteUrl}/anfragen/${anfrage.id}`,
        kategorie: kategorie.name,
        dringlichkeit: d.dringlichkeit,
        beschreibung: d.beschreibung,
        adresse,
        kundeName: d.name,
        kundeTelefon: d.telefon,
        anzahlFotos,
        hatAudio,
        ausserhalbGebiet,
      });
      await sendeMail({
        an: betrieb.email,
        betreff: intern.betreff,
        html: intern.html,
        text: intern.text,
        absenderName: config.produktName,
        antwortAn: d.email,
      });
    }

    await benachrichtigeBetriebPush(betrieb.id, {
      titel: d.dringlichkeit === "notfall" ? `🚨 Notfall: ${kategorie.name}` : `Neue Anfrage: ${kategorie.name}`,
      text: `${d.name} · ${d.plz} ${d.ort}`,
      url: `/anfragen/${anfrage.id}`,
    });
  });

  return { ok: true, nummer: anfrage.nummer, statusPfad };
}

async function uebernehmeDateien(betriebId: string, anfrageId: string, d: AnfrageDaten) {
  const speicher = adminClient().storage.from("medien");
  const ordner = entwurfOrdner(betriebId, d.entwurfId);
  const { data: liste } = await speicher.list(ordner, { limit: 50 });
  const vorhanden = new Set((liste ?? []).map((f) => `${ordner}/${f.name}`));

  let anzahlFotos = 0;
  let hatAudio = false;
  const zeilen: Record<string, unknown>[] = [];

  for (const datei of d.dateien) {
    if (!vorhanden.has(datei.pfad)) continue;
    if (datei.typ === "foto" && anzahlFotos >= config.maxFotos) continue;
    if (datei.typ === "audio" && hatAudio) continue;

    const name = datei.pfad.slice(ordner.length + 1);
    const ziel = `${betriebId}/${anfrageId}/${name}`;
    const { error } = await speicher.move(datei.pfad, ziel);
    if (error) {
      console.error("Datei verschieben fehlgeschlagen:", error.message);
      continue;
    }
    vorhanden.delete(datei.pfad);
    const endung = name.split(".").pop() ?? "";
    const mime =
      Object.entries(ERLAUBTE_TYPEN[datei.typ]).find(([, e]) => e === endung)?.[0] ??
      (datei.typ === "foto" ? "image/jpeg" : "audio/webm");
    zeilen.push({
      anfrage_id: anfrageId,
      betrieb_id: betriebId,
      typ: datei.typ,
      pfad: ziel,
      mime_type: mime,
      dauer_sekunden: datei.dauerSekunden ?? null,
      sortierung: zeilen.length,
    });
    if (datei.typ === "foto") anzahlFotos++;
    else hatAudio = true;
  }

  if (zeilen.length > 0) {
    const { error } = await adminClient().from("anfrage_medien").insert(zeilen);
    if (error) console.error("Medien speichern fehlgeschlagen:", error.message);
  }

  // Nicht verwendete Entwurfsdateien (z. B. wieder entfernte Fotos) löschen
  if (vorhanden.size > 0) {
    await speicher.remove([...vorhanden]);
  }

  return { anzahlFotos, hatAudio };
}
