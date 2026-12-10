import { expect, test } from "@playwright/test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";

test("Auftraggeber sendet eine Anfrage, sieht den Status und löscht sie wieder", async ({ page }) => {
  // Großes "Handyfoto" erzeugen
  const foto = join(mkdtempSync(join(tmpdir(), "e2e-")), "foto.jpg");
  writeFileSync(
    foto,
    await sharp({ create: { width: 4000, height: 3000, channels: 3, background: { r: 120, g: 160, b: 200 } } })
      .jpeg({ quality: 95 })
      .toBuffer(),
  );

  await page.goto("/b/mueller-sanitaer");
  await expect(page.getByRole("heading", { name: "Worum geht es?" })).toBeVisible();
  await expect(page.getByText("Schritt 1 von 7")).toBeVisible();
  await page.getByRole("button", { name: /Rohrbruch/ }).click();

  await expect(page.getByRole("heading", { name: "Was ist passiert?" })).toBeVisible();
  await page.getByRole("button", { name: "Weiter", exact: true }).click();
  await expect(page.getByText(/Bitte beschreiben Sie kurz das Problem/)).toBeVisible();
  await page.getByLabel("Beschreibung").fill("Unter der Spüle tropft es seit gestern Abend.");
  await page.getByRole("button", { name: "Weiter", exact: true }).click();

  await expect(page.getByRole("heading", { name: "Haben Sie Fotos?" })).toBeVisible();
  await page.locator("input[type=file][multiple]").setInputFiles(foto);
  await expect(page.getByText("1 von 5 Fotos")).toBeVisible();
  await expect(page.getByLabel("Wird hochgeladen")).toHaveCount(0, { timeout: 20_000 });
  await page.getByRole("button", { name: "Weiter", exact: true }).click();

  await expect(page.getByRole("heading", { name: "Wie dringend ist es?" })).toBeVisible();
  await page.getByRole("radio", { name: /Diese Woche/ }).click();

  await expect(page.getByRole("heading", { name: "Wo sollen wir hinkommen?" })).toBeVisible();
  // Zurück-Taste des Browsers funktioniert schrittweise
  await page.goBack();
  await expect(page.getByRole("heading", { name: "Wie dringend ist es?" })).toBeVisible();
  await page.goForward();
  await page.getByLabel("Straße und Hausnummer").fill("Teststraße 1");
  await page.getByLabel("PLZ", { exact: true }).fill("80331");
  await page.getByLabel("Ort", { exact: true }).fill("München");
  await expect(page.getByText(/außerhalb unseres üblichen Einsatzgebiets/)).toBeVisible();
  await page.getByRole("button", { name: "Weiter", exact: true }).click();

  await expect(page.getByRole("heading", { name: "Wann passt es Ihnen am besten?" })).toBeVisible();
  await page.getByRole("button", { name: /Vormittags/ }).click();
  await page.getByRole("button", { name: "Weiter", exact: true }).click();

  await expect(page.getByRole("heading", { name: "Wie erreichen wir Sie?" })).toBeVisible();
  // Neu laden: Eingaben bleiben erhalten
  await page.reload();
  await expect(page.getByRole("heading", { name: "Wie erreichen wir Sie?" })).toBeVisible();
  await page.getByLabel("Ihr Name").fill("Max Tester");
  await page.getByLabel("Telefonnummer").fill("0170 9999999");
  await page.getByLabel("E-Mail-Adresse").fill("max.tester@example.com");
  await page.getByRole("button", { name: "Anfrage absenden" }).click();
  await expect(page.getByText("Bitte stimmen Sie der Verarbeitung Ihrer Angaben zu.")).toBeVisible();
  await page.getByRole("checkbox").check();
  await page.waitForTimeout(4000); // Mindest-Ausfülldauer (Spam-Schutz)
  await page.getByRole("button", { name: "Anfrage absenden" }).click();

  await expect(page.getByRole("heading", { name: /Vielen Dank, Max/ })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/A-\d{4}-\d{4}/)).toBeVisible();

  await page.getByRole("link", { name: "Stand meiner Anfrage ansehen" }).click();
  await expect(page.getByRole("heading", { name: "Ihre Anfrage" })).toBeVisible();
  await expect(page.locator('img[alt="Foto 1"]')).toBeVisible();
  await expect(page.getByText("Teststraße 1, 80331 München")).toBeVisible();

  await page.getByRole("button", { name: /Anfrage zurückziehen/ }).click();
  await page.getByRole("button", { name: "Ja, endgültig löschen" }).click();
  await expect(page.getByText("Ihre Anfrage wurde gelöscht.")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Anfrage nicht gefunden" })).toBeVisible();
});

test("Honeypot: Bots bekommen eine Scheinbestätigung, es wird nichts gespeichert", async ({ page }) => {
  await page.goto("/b/mueller-sanitaer");
  await page.getByRole("button", { name: /Heizung/ }).click();
  await page.getByLabel("Beschreibung").fill("Bot-Text");
  await page.getByRole("button", { name: "Weiter", exact: true }).click();
  await page.getByRole("button", { name: "Ohne Fotos weiter" }).click();
  await page.getByRole("radio", { name: /Flexibel/ }).click();
  await page.getByLabel("Straße und Hausnummer").fill("Botweg 1");
  await page.getByLabel("PLZ", { exact: true }).fill("70173");
  await page.getByLabel("Ort", { exact: true }).fill("Stuttgart");
  await page.getByRole("button", { name: "Weiter", exact: true }).click();
  await page.getByRole("button", { name: /Egal/ }).click();
  await page.getByRole("button", { name: "Weiter", exact: true }).click();
  await page.getByLabel("Ihr Name").fill("Bot");
  await page.getByLabel("Telefonnummer").fill("0123 456789");
  await page.getByLabel("E-Mail-Adresse").fill("bot@example.com");
  await page.locator("#website").fill("http://spam.example", { force: true });
  await page.getByRole("checkbox").check();
  await page.waitForTimeout(4000);
  await page.getByRole("button", { name: "Anfrage absenden" }).click();
  await expect(page.getByText("A-0000")).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("link", { name: "Stand meiner Anfrage ansehen" })).toHaveCount(0);
});

test("Impressum und Datenschutz sind vom Formular aus antippbar (nicht von der Knopfleiste verdeckt)", async ({ page }) => {
  await page.goto("/b/mueller-sanitaer");
  await page.getByRole("link", { name: "Datenschutz" }).click();
  await expect(page.getByRole("heading", { name: "Datenschutz", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Impressum" }).click();
  await expect(page.getByRole("heading", { name: "Impressum", exact: true })).toBeVisible();
});

test("Demo-Status-Seiten und Rechtstexte sind erreichbar", async ({ page }) => {
  await page.goto("/s/demo-badsanierung-hausverwaltung-0003");
  await expect(page.getByText("Ihr Angebot AN-")).toBeVisible();
  await page.goto("/s/ungueltiger-token-0000000000000000000000");
  await expect(page.getByRole("heading", { name: "Anfrage nicht gefunden" })).toBeVisible();
  await page.goto("/b/mueller-sanitaer/impressum");
  await expect(page.getByText("Angaben gemäß § 5 DDG")).toBeVisible();
  await page.goto("/b/mueller-sanitaer/datenschutz");
  await expect(page.getByRole("heading", { name: "6. Ihre Rechte" })).toBeVisible();
});
