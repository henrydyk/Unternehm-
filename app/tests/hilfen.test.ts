import { describe, expect, it } from "vitest";
import { kontrast, textAufFarbe, akzentAufWeiss } from "@/lib/farbe";
import { imEinzugsgebiet } from "@/lib/plz";
import { hashToken, istGueltigesTokenFormat, neuerStatusToken } from "@/lib/token";
import { esc } from "@/lib/mail/vorlagen";

describe("Einzugsgebiet", () => {
  it("ohne Angabe ist alles im Gebiet", () => {
    expect(imEinzugsgebiet("80331", [])).toBe(true);
  });
  it("prüft PLZ-Anfänge", () => {
    expect(imEinzugsgebiet("70173", ["70", "71"])).toBe(true);
    expect(imEinzugsgebiet("80331", ["70", "71"])).toBe(false);
    expect(imEinzugsgebiet("85521", ["85521"])).toBe(true);
  });
});

describe("Farben", () => {
  it("wählt lesbare Schrift auf Markenfarbe (WCAG AA)", () => {
    for (const farbe of ["#0e7490", "#1d4ed8", "#facc15", "#ffffff", "#000000", "#22c55e"]) {
      expect(kontrast(farbe, textAufFarbe(farbe))).toBeGreaterThanOrEqual(4.5);
    }
  });
  it("ersetzt zu helle Akzentfarben auf Weiß", () => {
    expect(akzentAufWeiss("#facc15")).not.toBe("#facc15");
    expect(akzentAufWeiss("#1d4ed8")).toBe("#1d4ed8");
  });
});

describe("Status-Token", () => {
  it("ist lang, zufällig und wird nur als Hash gespeichert", () => {
    const a = neuerStatusToken();
    const b = neuerStatusToken();
    expect(a.token).not.toBe(b.token);
    expect(a.token.length).toBeGreaterThanOrEqual(43);
    expect(istGueltigesTokenFormat(a.token)).toBe(true);
    expect(a.hash).toBe(hashToken(a.token));
    expect(a.hash).toMatch(/^[0-9a-f]{64}$/);
  });
  it("lehnt offensichtlich ungültige Tokens ab", () => {
    expect(istGueltigesTokenFormat("kurz")).toBe(false);
    expect(istGueltigesTokenFormat("../../etc/passwd-xxxxxxxxxxxxxxxxxxxxxxxx")).toBe(false);
  });
});

describe("E-Mail-Vorlagen", () => {
  it("maskiert HTML in Nutzereingaben", () => {
    expect(esc(`<script>alert("x")</script>`)).toBe("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;");
  });
});
