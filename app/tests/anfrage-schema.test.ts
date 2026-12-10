import { describe, expect, it } from "vitest";
import { schrittSchemas } from "@/lib/anfrage-schema";

describe("Formular-Validierung", () => {
  it("Beschreibung: Text oder Sprachnachricht genügt", () => {
    expect(schrittSchemas.beschreibung.safeParse({ beschreibung: "", hatAudio: false }).success).toBe(false);
    expect(schrittSchemas.beschreibung.safeParse({ beschreibung: "", hatAudio: true }).success).toBe(true);
    expect(schrittSchemas.beschreibung.safeParse({ beschreibung: "Hahn tropft", hatAudio: false }).success).toBe(true);
  });

  it("Adresse: PLZ mit 5 Ziffern", () => {
    const ok = schrittSchemas.adresse.safeParse({ strasse: "Hauptstr. 1", plz: "70173", ort: "Stuttgart" });
    const falsch = schrittSchemas.adresse.safeParse({ strasse: "Hauptstr. 1", plz: "7017", ort: "Stuttgart" });
    expect(ok.success).toBe(true);
    expect(falsch.success).toBe(false);
    if (!falsch.success) expect(falsch.error.issues[0].message).toBe("Die Postleitzahl hat 5 Ziffern.");
  });

  it("Kontakt: Einwilligung ist Pflicht, Fehlermeldungen in Sie-Form", () => {
    const r = schrittSchemas.kontakt.safeParse({ name: "Max", telefon: "0170 1234567", email: "max@example.com", einwilligung: false });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0].message).toMatch(/Bitte stimmen Sie/);
  });

  it("Kontakt: Telefonnummer braucht mindestens 6 Ziffern", () => {
    const r = schrittSchemas.kontakt.safeParse({ name: "Max", telefon: "12-34", email: "max@example.com", einwilligung: true });
    expect(r.success).toBe(false);
  });
});
