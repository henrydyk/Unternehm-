import "server-only";
import { adminClient } from "@/lib/supabase/admin";

/**
 * Löscht alle Dateien einer Anfrage (Fotos, Sprachnachricht, PDFs) aus dem Speicher.
 * Bewusst NICHT in einer "use server"-Datei, damit sie nicht von außen aufrufbar ist.
 */
export async function loescheDateienDerAnfrage(betriebId: string, anfrageId: string): Promise<void> {
  const db = adminClient();
  const ordner = `${betriebId}/${anfrageId}`;
  for (const bucket of ["medien", "dokumente"]) {
    const { data } = await db.storage.from(bucket).list(ordner, { limit: 1000 });
    const pfade = (data ?? []).map((f) => `${ordner}/${f.name}`);
    if (pfade.length > 0) await db.storage.from(bucket).remove(pfade);
  }
}
