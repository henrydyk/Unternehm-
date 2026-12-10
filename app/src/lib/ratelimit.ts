import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { adminClient } from "@/lib/supabase/admin";

/**
 * IP-Adresse des Aufrufers als Hash (die IP selbst wird nirgends gespeichert).
 */
export async function aufruferSchluessel(): Promise<string> {
  const h = await headers();
  const ip =
    h.get("x-real-ip") ||
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unbekannt";
  const salz = process.env.RATE_LIMIT_SALT || "lokal-entwicklung";
  return createHash("sha256").update(`${salz}:${ip}`).digest("hex").slice(0, 32);
}

/**
 * Zählt einen Aufruf und gibt false zurück, wenn das Limit im Zeitfenster überschritten ist.
 * Bei Datenbankfehlern wird (bewusst) durchgelassen, damit echte Kunden nicht ausgesperrt werden.
 */
export async function rateLimit(schluessel: string, max: number, fensterSekunden: number): Promise<boolean> {
  const { data, error } = await adminClient().rpc("rate_limit_pruefen", {
    p_schluessel: schluessel,
    p_max: max,
    p_fenster_sekunden: fensterSekunden,
  });
  if (error) {
    console.error("Rate-Limit-Prüfung fehlgeschlagen:", error.message);
    return true;
  }
  return data === true;
}
