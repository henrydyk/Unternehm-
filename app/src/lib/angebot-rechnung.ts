/**
 * Angebotsrechnung in Cent (ganze Zahlen, keine Rundungsfehler).
 *
 * Lohnanteil nach § 35a EStG: Summe der Positionen der Art "arbeit" (Arbeitszeit,
 * Anfahrt) inkl. darauf entfallender MwSt. – Privatkunden können 20 % davon
 * von der Steuer absetzen.
 */
export type Position = {
  menge: number;
  einzelpreis_cent: number;
  art: "arbeit" | "material";
};

export type Summen = {
  netto_cent: number;
  mwst_cent: number;
  brutto_cent: number;
  lohnanteil_brutto_cent: number;
};

export function positionsBetrag(p: Position): number {
  return Math.round(p.menge * p.einzelpreis_cent);
}

export function berechneSummen(positionen: Position[], mwstSatz: number, kleinunternehmer: boolean): Summen {
  const satz = kleinunternehmer ? 0 : mwstSatz;
  const netto = positionen.reduce((s, p) => s + positionsBetrag(p), 0);
  const arbeitNetto = positionen.filter((p) => p.art === "arbeit").reduce((s, p) => s + positionsBetrag(p), 0);
  const mwst = Math.round((netto * satz) / 100);
  return {
    netto_cent: netto,
    mwst_cent: mwst,
    brutto_cent: netto + mwst,
    lohnanteil_brutto_cent: Math.round(arbeitNetto * (1 + satz / 100)),
  };
}
