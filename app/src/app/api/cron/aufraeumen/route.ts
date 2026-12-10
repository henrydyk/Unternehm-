import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { loescheDateienDerAnfrage } from "@/lib/loeschen";
import { adminClient } from "@/lib/supabase/admin";

/**
 * Tägliche Aufräum-Aufgabe (Vercel Cron, siehe vercel.json).
 * Geschützt über CRON_SECRET (Vercel sendet "Authorization: Bearer <CRON_SECRET>").
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const erhalten = request.headers.get("authorization") ?? "";
  const erwartet = `Bearer ${secret}`;
  if (
    !secret ||
    erhalten.length !== erwartet.length ||
    !timingSafeEqual(Buffer.from(erhalten), Buffer.from(erwartet))
  ) {
    return NextResponse.json({ fehler: "Nicht berechtigt" }, { status: 401 });
  }

  const db = adminClient();
  const ergebnis = { entwurfsdateien: 0, anfragen: 0, rateLimits: 0 };

  // 1) Verwaiste Entwurfs-Uploads
  const { data: entwuerfe } = await db.rpc("alte_entwurfsdateien", { p_stunden: 24 });
  const pfade = ((entwuerfe ?? []) as { pfad: string }[]).map((e) => e.pfad);
  if (pfade.length > 0) {
    const { error } = await db.storage.from("medien").remove(pfade);
    if (!error) ergebnis.entwurfsdateien = pfade.length;
  }

  // 2) Abgesagte Anfragen nach Ablauf der Löschfrist
  const { data: faellig } = await db.rpc("faellige_loeschungen");
  for (const f of (faellig ?? []) as { anfrage_id: string; betrieb_id: string }[]) {
    await loescheDateienDerAnfrage(f.betrieb_id, f.anfrage_id);
    const { error } = await db.from("anfragen").delete().eq("id", f.anfrage_id);
    if (!error) ergebnis.anfragen++;
  }

  // 3) Alte Rate-Limit-Zähler
  const { data: rl } = await db.rpc("rate_limits_aufraeumen");
  ergebnis.rateLimits = typeof rl === "number" ? rl : 0;

  return NextResponse.json(ergebnis);
}
