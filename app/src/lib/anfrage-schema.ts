import { z } from "zod";

/**
 * Gemeinsame Validierung für das Anfrage-Formular (Browser und Server).
 * Fehlermeldungen in einfacher Sprache, Sie-Form.
 */

const PLZ = /^[0-9]{5}$/;

export const schrittSchemas = {
  kategorie: z.object({
    kategorieId: z.string().uuid({ message: "Bitte wählen Sie aus, worum es geht." }),
  }),
  beschreibung: z
    .object({
      beschreibung: z.string().trim().max(5000, "Der Text ist zu lang (höchstens 5000 Zeichen)."),
      hatAudio: z.boolean(),
    })
    .refine((d) => d.hatAudio || d.beschreibung.length >= 3, {
      message: "Bitte beschreiben Sie kurz das Problem – Stichworte genügen. Oder nehmen Sie eine Sprachnachricht auf.",
      path: ["beschreibung"],
    }),
  dringlichkeit: z.object({
    dringlichkeit: z.enum(["notfall", "diese_woche", "flexibel"], {
      message: "Bitte wählen Sie aus, wie dringend es ist.",
    }),
  }),
  adresse: z.object({
    strasse: z.string().trim().min(3, "Bitte geben Sie Straße und Hausnummer ein.").max(120),
    plz: z.string().trim().regex(PLZ, "Die Postleitzahl hat 5 Ziffern."),
    ort: z.string().trim().min(2, "Bitte geben Sie den Ort ein.").max(80),
  }),
  zeit: z.object({
    zeitfenster: z
      .array(z.enum(["vormittags", "nachmittags", "abends", "egal"]))
      .min(1, "Bitte wählen Sie mindestens eine Tageszeit aus."),
    zeitHinweis: z.string().trim().max(500).optional(),
  }),
  kontakt: z.object({
    name: z.string().trim().min(2, "Bitte geben Sie Ihren Namen ein.").max(120),
    telefon: z
      .string()
      .trim()
      .max(40)
      .refine((t) => (t.match(/\d/g) || []).length >= 6, "Bitte geben Sie eine Telefonnummer ein, unter der wir Sie erreichen."),
    email: z.string().trim().max(200).email("Bitte prüfen Sie die E-Mail-Adresse – sie scheint nicht vollständig zu sein."),
    einwilligung: z.literal(true, { message: "Bitte stimmen Sie der Verarbeitung Ihrer Angaben zu." }),
  }),
};

/** Daten, die beim Absenden an den Server gehen. */
export const anfrageSchema = z.object({
  slug: z.string().min(3).max(60),
  entwurfId: z.string().uuid(),
  kategorieId: z.string().uuid(),
  beschreibung: z.string().trim().max(5000),
  dringlichkeit: z.enum(["notfall", "diese_woche", "flexibel"]),
  strasse: z.string().trim().min(3).max(120),
  plz: z.string().trim().regex(PLZ),
  ort: z.string().trim().min(2).max(80),
  zeitfenster: z.array(z.enum(["vormittags", "nachmittags", "abends", "egal"])).max(4),
  zeitHinweis: z.string().trim().max(500).optional(),
  name: z.string().trim().min(2).max(120),
  telefon: z.string().trim().min(5).max(40),
  email: z.string().trim().email().max(200),
  einwilligung: z.literal(true),
  /** Pfade der hochgeladenen Dateien (Fotos, Sprachnachricht) im Entwurfsordner */
  dateien: z
    .array(
      z.object({
        pfad: z.string().max(300),
        typ: z.enum(["foto", "audio"]),
        dauerSekunden: z.number().int().min(0).max(600).optional(),
      }),
    )
    .max(6),
  /** Spam-Schutz */
  website: z.string().max(200).optional(), // Honeypot – muss leer bleiben
  gestartetAm: z.number().int(),
  turnstileToken: z.string().max(4096).optional(),
});

export type AnfrageDaten = z.infer<typeof anfrageSchema>;

/** Erste Fehlermeldung je Feld, für die Anzeige unter den Eingabefeldern. */
export function fehlerJeFeld(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "_");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
