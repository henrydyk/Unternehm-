/** Anzeigetexte für Aufzählungswerte – in klarer, alltagsnaher Sprache. */

export type Dringlichkeit = "notfall" | "diese_woche" | "flexibel";

export const DRINGLICHKEIT: Record<Dringlichkeit, { titel: string; text: string }> = {
  notfall: { titel: "Notfall", text: "Es muss sofort jemand kommen – z. B. Wasser läuft aus." },
  diese_woche: { titel: "Diese Woche", text: "Es ist dringend, aber kein Notfall." },
  flexibel: { titel: "Flexibel", text: "Es eilt nicht. Ein Termin in den nächsten Wochen passt." },
};

export type Zeitfenster = "vormittags" | "nachmittags" | "abends" | "egal";

export const ZEITFENSTER: Record<Zeitfenster, { titel: string; text: string }> = {
  vormittags: { titel: "Vormittags", text: "8 – 12 Uhr" },
  nachmittags: { titel: "Nachmittags", text: "12 – 17 Uhr" },
  abends: { titel: "Abends", text: "17 – 20 Uhr" },
  egal: { titel: "Egal", text: "Ich bin flexibel" },
};

export type AnfrageStatus =
  | "eingegangen"
  | "angebot_erstellt"
  | "termin_bestaetigt"
  | "erledigt"
  | "rechnung"
  | "abgelehnt";

/** Reihenfolge der Schritte, wie sie der Auftraggeber sieht. */
export const STATUS_SCHRITTE: AnfrageStatus[] = [
  "eingegangen",
  "angebot_erstellt",
  "termin_bestaetigt",
  "erledigt",
  "rechnung",
];

export const STATUS: Record<AnfrageStatus, { titel: string; kunde: string }> = {
  eingegangen: {
    titel: "Eingegangen",
    kunde: "Wir haben Ihre Anfrage erhalten und melden uns so schnell wie möglich bei Ihnen.",
  },
  angebot_erstellt: {
    titel: "Angebot erstellt",
    kunde: "Wir haben Ihnen ein Angebot geschickt.",
  },
  termin_bestaetigt: {
    titel: "Termin bestätigt",
    kunde: "Ihr Termin steht fest.",
  },
  erledigt: {
    titel: "Erledigt",
    kunde: "Die Arbeiten sind abgeschlossen. Vielen Dank für Ihr Vertrauen!",
  },
  rechnung: {
    titel: "Rechnung",
    kunde: "Die Rechnung wurde erstellt.",
  },
  abgelehnt: {
    titel: "Abgesagt",
    kunde: "Leider können wir diesen Auftrag nicht übernehmen.",
  },
};

export function formatiereDatum(iso: string | Date, mitZeit = true): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  return new Intl.DateTimeFormat("de-DE", {
    timeZone: "Europe/Berlin",
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    ...(mitZeit ? { hour: "2-digit", minute: "2-digit" } : {}),
  }).format(d);
}
