import "server-only";
import { config } from "@/config";
import { textAufFarbe } from "@/lib/farbe";
import { DRINGLICHKEIT, type Dringlichkeit } from "@/lib/texte";

/** HTML-Sonderzeichen maskieren – alle Nutzereingaben laufen hier durch. */
export function esc(s: string | null | undefined): string {
  return (s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

type Rahmen = { betriebName: string; farbe: string };

function knopf(href: string, text: string, farbe: string): string {
  return `<a href="${esc(href)}" style="display:inline-block;background:${farbe};color:${textAufFarbe(farbe)};text-decoration:none;font-size:18px;font-weight:bold;padding:14px 24px;border-radius:12px">${esc(text)}</a>`;
}

function layout(r: Rahmen, inhalt: string): string {
  return `<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>
<body style="margin:0;padding:24px 12px;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#0f172a">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden">
<tr><td style="background:${r.farbe};color:${textAufFarbe(r.farbe)};padding:18px 28px;font-size:20px;font-weight:bold">${esc(r.betriebName)}</td></tr>
<tr><td style="padding:28px;font-size:17px;line-height:1.55">${inhalt}</td></tr>
<tr><td style="padding:16px 28px 24px;font-size:13px;color:#64748b;border-top:1px solid #e2e8f0">Gesendet über ${esc(config.produktName)} im Auftrag von ${esc(r.betriebName)}.</td></tr>
</table></body></html>`;
}

function zeile(label: string, wert: string): string {
  return `<tr><td style="padding:4px 12px 4px 0;color:#64748b;vertical-align:top;white-space:nowrap">${esc(label)}</td><td style="padding:4px 0">${esc(wert)}</td></tr>`;
}

// -----------------------------------------------------------------------------

export function mailKundeEingang(p: {
  betriebName: string;
  farbe: string;
  betriebTelefon: string | null;
  kundeName: string;
  nummer: string;
  statusUrl: string;
  dringlichkeit: Dringlichkeit;
}) {
  const betreff = `Ihre Anfrage ${p.nummer} ist eingegangen – ${p.betriebName}`;
  const notfall =
    p.dringlichkeit === "notfall" && p.betriebTelefon
      ? `<p style="background:#fef2f2;border-radius:12px;padding:14px;margin:0 0 20px"><strong>Notfall?</strong> Rufen Sie uns bitte zusätzlich direkt an: <a href="tel:${esc(p.betriebTelefon.replace(/[^\d+]/g, ""))}">${esc(p.betriebTelefon)}</a></p>`
      : "";
  const html = layout(
    { betriebName: p.betriebName, farbe: p.farbe },
    `<h1 style="font-size:22px;margin:0 0 16px">Vielen Dank, ${esc(p.kundeName)}!</h1>
<p style="margin:0 0 16px">Wir haben Ihre Anfrage erhalten. Ihre Anfrage-Nummer lautet <strong>${esc(p.nummer)}</strong>.</p>
${notfall}
<p style="margin:0 0 20px">Über diesen persönlichen Link sehen Sie jederzeit, wie weit wir sind. Dort können Sie später auch Angebote annehmen und Termine bestätigen:</p>
<p style="margin:0 0 24px">${knopf(p.statusUrl, "Status meiner Anfrage ansehen", p.farbe)}</p>
<p style="margin:0;font-size:14px;color:#64748b">Bitte geben Sie diesen Link nicht weiter – er ist nur für Sie bestimmt. Sie brauchen kein Passwort.</p>`,
  );
  const text = `Vielen Dank, ${p.kundeName}!

Wir haben Ihre Anfrage erhalten. Ihre Anfrage-Nummer: ${p.nummer}
${p.dringlichkeit === "notfall" && p.betriebTelefon ? `\nNotfall? Rufen Sie uns bitte zusätzlich direkt an: ${p.betriebTelefon}\n` : ""}
Status Ihrer Anfrage ansehen:
${p.statusUrl}

Bitte geben Sie diesen Link nicht weiter – er ist nur für Sie bestimmt.

${p.betriebName}`;
  return { betreff, html, text };
}

export function mailBetriebNeueAnfrage(p: {
  betriebName: string;
  farbe: string;
  nummer: string;
  anfrageUrl: string;
  kategorie: string;
  dringlichkeit: Dringlichkeit;
  beschreibung: string;
  adresse: string;
  kundeName: string;
  kundeTelefon: string;
  anzahlFotos: number;
  hatAudio: boolean;
  ausserhalbGebiet: boolean;
}) {
  const istNotfall = p.dringlichkeit === "notfall";
  const betreff = `${istNotfall ? "🚨 NOTFALL: " : "Neue Anfrage: "}${p.kategorie} – ${p.adresse} (${p.nummer})`;
  const medien = [
    p.anzahlFotos > 0 ? `${p.anzahlFotos} Foto${p.anzahlFotos > 1 ? "s" : ""}` : null,
    p.hatAudio ? "Sprachnachricht" : null,
  ]
    .filter(Boolean)
    .join(", ");
  const html = layout(
    { betriebName: p.betriebName, farbe: p.farbe },
    `<h1 style="font-size:22px;margin:0 0 16px">${istNotfall ? "🚨 Notfall-Anfrage" : "Neue Anfrage"} ${esc(p.nummer)}</h1>
<table role="presentation" style="margin:0 0 20px;font-size:16px">
${zeile("Worum", p.kategorie)}
${zeile("Dringlichkeit", DRINGLICHKEIT[p.dringlichkeit].titel)}
${zeile("Adresse", p.adresse + (p.ausserhalbGebiet ? " (außerhalb Ihres Gebiets)" : ""))}
${zeile("Kunde", `${p.kundeName}, ${p.kundeTelefon}`)}
${medien ? zeile("Anhänge", medien) : ""}
</table>
${p.beschreibung ? `<p style="margin:0 0 20px;white-space:pre-line;background:#f8fafc;border-radius:12px;padding:14px">${esc(p.beschreibung)}</p>` : ""}
<p style="margin:0">${knopf(p.anfrageUrl, "Anfrage öffnen", p.farbe)}</p>`,
  );
  const text = `${istNotfall ? "NOTFALL-" : "Neue "}Anfrage ${p.nummer}

Worum: ${p.kategorie}
Dringlichkeit: ${DRINGLICHKEIT[p.dringlichkeit].titel}
Adresse: ${p.adresse}${p.ausserhalbGebiet ? " (außerhalb Ihres Gebiets)" : ""}
Kunde: ${p.kundeName}, ${p.kundeTelefon}
${medien ? `Anhänge: ${medien}\n` : ""}
${p.beschreibung}

Anfrage öffnen: ${p.anfrageUrl}`;
  return { betreff, html, text };
}

export function mailBetriebAnfrageGeloescht(p: { betriebName: string; farbe: string; nummer: string }) {
  const betreff = `Anfrage ${p.nummer} wurde vom Kunden zurückgezogen`;
  const html = layout(
    { betriebName: p.betriebName, farbe: p.farbe },
    `<h1 style="font-size:22px;margin:0 0 16px">Anfrage zurückgezogen</h1>
<p style="margin:0">Der Kunde hat die Anfrage <strong>${esc(p.nummer)}</strong> zurückgezogen und die Löschung seiner Daten veranlasst. Die Anfrage wurde mit allen Fotos gelöscht.</p>`,
  );
  const text = `Der Kunde hat die Anfrage ${p.nummer} zurückgezogen und die Löschung seiner Daten veranlasst. Die Anfrage wurde mit allen Fotos gelöscht.`;
  return { betreff, html, text };
}

export function mailBetriebLoeschwunsch(p: { betriebName: string; farbe: string; nummer: string; anfrageUrl: string }) {
  const betreff = `Löschwunsch zu Anfrage ${p.nummer}`;
  const html = layout(
    { betriebName: p.betriebName, farbe: p.farbe },
    `<h1 style="font-size:22px;margin:0 0 16px">Kunde wünscht Löschung</h1>
<p style="margin:0 0 16px">Der Kunde zur Anfrage <strong>${esc(p.nummer)}</strong> bittet um Löschung seiner Daten. Da bereits ein Angebot angenommen wurde, konnte die Anfrage nicht automatisch gelöscht werden.</p>
<p style="margin:0 0 20px">Bitte prüfen Sie, ob Aufbewahrungspflichten bestehen, und löschen Sie die Anfrage andernfalls. Die Frist für die Antwort beträgt nach DSGVO einen Monat.</p>
<p style="margin:0">${knopf(p.anfrageUrl, "Anfrage öffnen", p.farbe)}</p>`,
  );
  const text = `Der Kunde zur Anfrage ${p.nummer} bittet um Löschung seiner Daten. Bitte prüfen Sie Aufbewahrungspflichten und löschen Sie die Anfrage andernfalls (Frist nach DSGVO: ein Monat).\n\n${p.anfrageUrl}`;
  return { betreff, html, text };
}
