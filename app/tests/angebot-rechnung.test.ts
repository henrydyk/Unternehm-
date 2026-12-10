import { describe, expect, it } from "vitest";
import { berechneSummen, positionsBetrag } from "@/lib/angebot-rechnung";

describe("Angebotsrechnung", () => {
  const positionen = [
    { menge: 1, einzelpreis_cent: 38000, art: "arbeit" as const },
    { menge: 1, einzelpreis_cent: 145000, art: "material" as const },
    { menge: 8, einzelpreis_cent: 6800, art: "arbeit" as const },
    { menge: 1, einzelpreis_cent: 28900, art: "material" as const },
    { menge: 1, einzelpreis_cent: 62000, art: "material" as const },
    { menge: 2, einzelpreis_cent: 4500, art: "arbeit" as const },
  ];

  it("rechnet Netto, MwSt. und Brutto in Cent", () => {
    const s = berechneSummen(positionen, 19, false);
    expect(s.netto_cent).toBe(337300);
    expect(s.mwst_cent).toBe(64087);
    expect(s.brutto_cent).toBe(401387);
  });

  it("weist den Lohnanteil nach § 35a EStG inkl. MwSt. aus", () => {
    const s = berechneSummen(positionen, 19, false);
    // Arbeit netto: 380 + 544 + 90 = 1.014,00 € → brutto 1.206,66 €
    expect(s.lohnanteil_brutto_cent).toBe(120666);
  });

  it("berechnet für Kleinunternehmer keine MwSt.", () => {
    const s = berechneSummen(positionen, 19, true);
    expect(s.mwst_cent).toBe(0);
    expect(s.brutto_cent).toBe(s.netto_cent);
    expect(s.lohnanteil_brutto_cent).toBe(101400);
  });

  it("rundet Bruchteile von Mengen kaufmännisch auf Cent", () => {
    expect(positionsBetrag({ menge: 2.5, einzelpreis_cent: 1999, art: "material" })).toBe(4998);
    expect(positionsBetrag({ menge: 0.333, einzelpreis_cent: 100, art: "arbeit" })).toBe(33);
  });

  it("kommt mit leerem Angebot zurecht", () => {
    expect(berechneSummen([], 19, false)).toEqual({ netto_cent: 0, mwst_cent: 0, brutto_cent: 0, lohnanteil_brutto_cent: 0 });
  });
});
