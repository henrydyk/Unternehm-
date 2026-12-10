import type { CSSProperties } from "react";

/**
 * Farb-Hilfen: Jeder Betrieb wählt seine Markenfarbe. Damit Texte immer
 * lesbar bleiben (WCAG AA, Kontrast >= 4,5:1), wird die Schriftfarbe auf
 * Flächen in der Markenfarbe automatisch gewählt.
 */

function kanal(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

export function luminanz(hex: string): number {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!m) return 0;
  const [r, g, b] = [m[1], m[2], m[3]].map((x) => parseInt(x, 16));
  return 0.2126 * kanal(r) + 0.7152 * kanal(g) + 0.0722 * kanal(b);
}

export function kontrast(a: string, b: string): number {
  const la = luminanz(a);
  const lb = luminanz(b);
  const [hell, dunkel] = la > lb ? [la, lb] : [lb, la];
  return (hell + 0.05) / (dunkel + 0.05);
}

const WEISS = "#ffffff";
const DUNKEL = "#0f172a";

/** Schriftfarbe für Text auf einer Fläche in der Markenfarbe. */
export function textAufFarbe(farbe: string): string {
  return kontrast(farbe, WEISS) >= 4.5 ? WEISS : DUNKEL;
}

/** Farbe für Akzent-Text auf weißem Grund (Links, Icons). Zu helle Farben werden durch Dunkelgrau ersetzt. */
export function akzentAufWeiss(farbe: string): string {
  return kontrast(farbe, WEISS) >= 4.5 ? farbe : "#1e293b";
}

export function markenStil(farbe: string): CSSProperties {
  const f = /^#[0-9a-f]{6}$/i.test(farbe) ? farbe : "#1d4ed8";
  return {
    ["--marke" as string]: f,
    ["--marke-text" as string]: textAufFarbe(f),
    ["--marke-akzent" as string]: akzentAufWeiss(f),
  };
}
