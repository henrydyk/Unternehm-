/**
 * Zentrale Einstellungen der Plattform.
 *
 * Der Produktname ist ein Arbeitstitel und kann hier (oder per Umgebungsvariable)
 * jederzeit geändert werden.
 */
export const config = {
  produktName: process.env.NEXT_PUBLIC_APP_NAME || "Auftragsklar",
  /** Öffentliche Basis-URL ohne abschließenden Schrägstrich */
  siteUrl: (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, ""),

  /** Version des Einwilligungstextes im Formular. Bei Textänderung hochzählen. */
  einwilligungVersion: "2026-12-v1",

  /** Grenzen für das öffentliche Formular */
  maxFotos: 5,
  maxAudioSekunden: 120,

  /**
   * Angaben zum Betreiber der Plattform (Impressum/Datenschutz der Plattform selbst,
   * Auftragsverarbeiter in der Datenschutzerklärung der Betriebe).
   * Bitte vor dem Livegang über Umgebungsvariablen befüllen.
   */
  betreiber: {
    name: process.env.NEXT_PUBLIC_BETREIBER_NAME || "[Name des Plattformbetreibers]",
    anschrift: process.env.NEXT_PUBLIC_BETREIBER_ANSCHRIFT || "[Straße Nr., PLZ Ort]",
    email: process.env.NEXT_PUBLIC_BETREIBER_EMAIL || "[kontakt@example.com]",
    telefon: process.env.NEXT_PUBLIC_BETREIBER_TELEFON || "",
  },
} as const;
