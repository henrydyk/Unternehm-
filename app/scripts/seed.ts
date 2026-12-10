/**
 * Demo-Daten: Betrieb "Müller Sanitär" mit 5 Beispielanfragen in allen Stadien.
 *
 * Aufruf:  npm run seed
 * (liest .env.local; läuft nur gegen eine lokale Datenbank, außer mit --erzwingen)
 *
 * Kann beliebig oft ausgeführt werden – der Demo-Betrieb wird jeweils neu angelegt.
 */
import { createClient } from "@supabase/supabase-js";
import { createHash } from "node:crypto";
import sharp from "sharp";
import { berechneSummen } from "../src/lib/angebot-rechnung";

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const KEY = process.env.SUPABASE_SECRET_KEY!;
const SITE = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");

if (!URL_ || !KEY) {
  console.error("NEXT_PUBLIC_SUPABASE_URL und SUPABASE_SECRET_KEY fehlen (.env.local).");
  process.exit(1);
}
if (!/127\.0\.0\.1|localhost/.test(URL_) && !process.argv.includes("--erzwingen")) {
  console.error(`Abbruch: ${URL_} ist keine lokale Datenbank. Mit --erzwingen trotzdem ausführen.`);
  process.exit(1);
}

const db = createClient(URL_, KEY, { auth: { persistSession: false, autoRefreshToken: false } });

const SLUG = "mueller-sanitaer";
const DEMO_EMAIL = "demo@example.com";

// --------------------------------------------------------------------------
// Hilfsfunktionen
// --------------------------------------------------------------------------

function pruefe<T>(r: { data: T; error: { message: string } | null }, was: string): NonNullable<T> {
  if (r.error || r.data === null || r.data === undefined) throw new Error(`${was}: ${r.error?.message ?? "keine Daten"}`);
  return r.data as NonNullable<T>;
}

const sha256 = (s: string) => createHash("sha256").update(s, "utf8").digest("hex");

/** Zeitpunkt relativ zu jetzt (in Minuten) */
const vor = (minuten: number) => new Date(Date.now() - minuten * 60_000).toISOString();

/** Uhrzeit in deutscher Zeit, n Tage ab heute */
function berlin(tage: number, stunde: number, minute = 0): string {
  const basis = new Date(Date.now() + tage * 86_400_000);
  const teile = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" }).format(basis);
  const offset = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Berlin", timeZoneName: "longOffset" })
    .formatToParts(basis)
    .find((p) => p.type === "timeZoneName")!
    .value.replace("GMT", "") || "+00:00";
  return new Date(`${teile}T${String(stunde).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00${offset}`).toISOString();
}

/** Einfache gezeichnete Beispielfotos (keine echten Fotos nötig) */
async function beispielfoto(motiv: "rohr" | "keller" | "hahn" | "bad" | "heizung"): Promise<Buffer> {
  const motive: Record<typeof motiv, string> = {
    rohr: `<rect width="1200" height="900" fill="#9ca3af"/><rect y="640" width="1200" height="260" fill="#6b7280"/>
      <rect x="0" y="300" width="1200" height="70" fill="#b45309"/><rect x="560" y="290" width="80" height="90" fill="#78350f"/>
      ${Array.from({ length: 40 }, (_, i) => `<circle cx="${600 + Math.sin(i) * (40 + i * 6)}" cy="${380 + i * 7}" r="${6 + (i % 5)}" fill="#3b82f6" opacity="0.8"/>`).join("")}
      <ellipse cx="600" cy="760" rx="420" ry="60" fill="#60a5fa" opacity="0.7"/>`,
    keller: `<rect width="1200" height="900" fill="#a8a29e"/><rect y="560" width="1200" height="340" fill="#78716c"/>
      <ellipse cx="600" cy="720" rx="560" ry="140" fill="#3b82f6" opacity="0.55"/>
      <rect x="120" y="260" width="180" height="300" fill="#57534e"/><rect x="860" y="200" width="220" height="360" fill="#e7e5e4"/>`,
    hahn: `<rect width="1200" height="900" fill="#e5e7eb"/><rect y="600" width="1200" height="300" fill="#d1d5db"/>
      <rect x="520" y="250" width="160" height="70" rx="20" fill="#9ca3af"/><rect x="580" y="320" width="40" height="160" fill="#9ca3af"/>
      <path d="M600 480 Q600 540 680 540 L780 540 L780 500 L680 500 Q640 500 640 480 Z" fill="#6b7280"/>
      <circle cx="770" cy="600" r="14" fill="#3b82f6"/><circle cx="770" cy="660" r="10" fill="#3b82f6"/>`,
    bad: `<rect width="1200" height="900" fill="#f1f5f9"/>
      ${Array.from({ length: 12 }, (_, x) => Array.from({ length: 9 }, (_, y) => `<rect x="${x * 100 + 2}" y="${y * 100 + 2}" width="96" height="96" fill="${(x + y) % 2 ? "#e2e8f0" : "#cbd5e1"}"/>`).join("")).join("")}
      <rect x="150" y="520" width="800" height="260" rx="60" fill="#ffffff" stroke="#94a3b8" stroke-width="10"/>`,
    heizung: `<rect width="1200" height="900" fill="#fef3c7"/><rect y="700" width="1200" height="200" fill="#d6d3d1"/>
      ${Array.from({ length: 10 }, (_, i) => `<rect x="${250 + i * 70}" y="320" width="50" height="340" rx="20" fill="#f5f5f4" stroke="#a8a29e" stroke-width="6"/>`).join("")}
      <circle cx="1000" cy="380" r="30" fill="#ef4444"/>`,
  };
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900">${motive[motiv]}
    <rect x="24" y="24" width="300" height="64" rx="14" fill="#000" opacity="0.55"/>
    <text x="48" y="68" font-family="Arial, sans-serif" font-size="34" fill="#fff">Beispielfoto</text></svg>`;
  return sharp(Buffer.from(svg)).jpeg({ quality: 78 }).toBuffer();
}

// --------------------------------------------------------------------------
// Ablauf
// --------------------------------------------------------------------------

async function main() {
  // 1) Demo-Login (Handwerker)
  const { data: liste } = await db.auth.admin.listUsers({ perPage: 1000 });
  let user = liste?.users.find((u) => u.email === DEMO_EMAIL);
  if (!user) {
    const r = await db.auth.admin.createUser({ email: DEMO_EMAIL, email_confirm: true });
    if (r.error || !r.data.user) throw new Error(`Demo-Nutzer anlegen: ${r.error?.message}`);
    user = r.data.user;
  }

  // 2) Alten Demo-Betrieb samt Dateien entfernen
  const { data: alt } = await db.from("betriebe").select("id").eq("slug", SLUG).maybeSingle();
  if (alt) {
    for (const bucket of ["medien", "dokumente"]) {
      const { data: ordner } = await db.storage.from(bucket).list(alt.id, { limit: 1000 });
      for (const o of ordner ?? []) {
        const { data: dateien } = await db.storage.from(bucket).list(`${alt.id}/${o.name}`, { limit: 1000 });
        const pfade = (dateien ?? []).map((d) => `${alt.id}/${o.name}/${d.name}`);
        if (pfade.length) await db.storage.from(bucket).remove(pfade);
      }
    }
    pruefe(await db.from("betriebe").delete().eq("id", alt.id), "Alten Betrieb löschen");
  }

  // 3) Betrieb
  const betrieb = pruefe(
    await db
      .from("betriebe")
      .insert({
        slug: SLUG,
        name: "Müller Sanitär",
        inhaber_name: "Thomas Müller",
        telefon: "0711 1234567",
        email: "buero@mueller-sanitaer.example",
        strasse: "Hauptstraße 12",
        plz: "70173",
        ort: "Stuttgart",
        farbe: "#0e7490",
        plz_gebiet: ["70", "71", "73"],
        rechtsform: "Einzelunternehmen",
        ust_id: "DE123456789",
        handwerkskammer: "Handwerkskammer Region Stuttgart",
        berufsbezeichnung: "Installateur- und Heizungsbauermeister",
        angebot_fusszeile: "Bankverbindung: Musterbank · IBAN DE00 0000 0000 0000 0000 00",
      })
      .select("id")
      .single(),
    "Betrieb anlegen",
  );
  const B = betrieb.id as string;
  pruefe(await db.from("betrieb_mitglieder").insert({ betrieb_id: B, user_id: user.id, rolle: "inhaber" }), "Mitglied");

  // 4) Kategorien
  const kategorien = pruefe(
    await db
      .from("kategorien")
      .insert([
        { betrieb_id: B, name: "Rohrbruch & Wasserschaden", beschreibung: "Wasser tritt aus", icon: "wasser", sortierung: 1 },
        { betrieb_id: B, name: "Verstopfung", beschreibung: "Abfluss, WC, Spüle", icon: "wc", sortierung: 2 },
        { betrieb_id: B, name: "Heizung", beschreibung: "Kalt, Geräusche, Ausfall", icon: "heizung", sortierung: 3 },
        { betrieb_id: B, name: "Bad & Sanitär", beschreibung: "Armaturen, Dusche, Umbau", icon: "bad", sortierung: 4 },
        { betrieb_id: B, name: "Warmwasser", beschreibung: "Boiler, Durchlauferhitzer", icon: "dusche", sortierung: 5 },
        { betrieb_id: B, name: "Sonstiges", beschreibung: "Etwas anderes", icon: "sonstiges", sortierung: 6 },
      ])
      .select("id, name"),
    "Kategorien",
  );
  const kat = (name: string) => kategorien.find((k) => k.name === name)!;

  // 5) Anfragen
  type Demo = {
    token: string;
    kategorie: string;
    beschreibung: string;
    dringlichkeit: "notfall" | "diese_woche" | "flexibel";
    strasse: string;
    plz: string;
    ort: string;
    zeitfenster: string[];
    zeit_hinweis?: string;
    name: string;
    telefon: string;
    email: string;
    status: string;
    minutenAlt: number;
    gelesen: boolean;
    fotos: Parameters<typeof beispielfoto>[0][];
    statusVerlauf: { nach: string; minutenAlt: number }[];
  };

  const demos: Demo[] = [
    {
      token: "demo-rohrbruch-keller-status-link-0001",
      kategorie: "Rohrbruch & Wasserschaden",
      beschreibung: "Im Keller ist ein Rohr geplatzt, das Wasser steht schon ca. 2 cm hoch. Den Hauptwasserhahn habe ich zugedreht.",
      dringlichkeit: "notfall",
      strasse: "Lindenstraße 5",
      plz: "70180",
      ort: "Stuttgart",
      zeitfenster: [],
      name: "Erika Schneider",
      telefon: "0170 1111111",
      email: "erika.schneider@example.com",
      status: "eingegangen",
      minutenAlt: 25,
      gelesen: false,
      fotos: ["rohr", "keller"],
      statusVerlauf: [],
    },
    {
      token: "demo-wasserhahn-kueche-status-link-0002",
      kategorie: "Bad & Sanitär",
      beschreibung: "Der Wasserhahn in der Küche tropft ständig, auch wenn er ganz zugedreht ist.",
      dringlichkeit: "flexibel",
      strasse: "Rosenweg 17",
      plz: "70469",
      ort: "Stuttgart",
      zeitfenster: ["vormittags"],
      zeit_hinweis: "Freitags geht es nicht.",
      name: "Hans Weber",
      telefon: "0711 2222222",
      email: "hans.weber@example.com",
      status: "eingegangen",
      minutenAlt: 180,
      gelesen: false,
      fotos: ["hahn"],
      statusVerlauf: [],
    },
    {
      token: "demo-badsanierung-hausverwaltung-0003",
      kategorie: "Bad & Sanitär",
      beschreibung:
        "Badsanierung in Wohnung 3. OG links nach Mieterwechsel: Wanne raus, bodengleiche Dusche, neue Armaturen und Wand-WC. Schlüssel liegt beim Hausmeister.",
      dringlichkeit: "flexibel",
      strasse: "Sonnenhofstraße 40",
      plz: "71032",
      ort: "Böblingen",
      zeitfenster: ["vormittags", "nachmittags"],
      name: "Sabine Keller (Hausverwaltung Sonnenhof)",
      telefon: "07031 333333",
      email: "s.keller@hv-sonnenhof.example",
      status: "angebot_erstellt",
      minutenAlt: 5 * 24 * 60,
      gelesen: true,
      fotos: ["bad", "hahn"],
      statusVerlauf: [{ nach: "angebot_erstellt", minutenAlt: 3 * 24 * 60 }],
    },
    {
      token: "demo-heizung-obergeschoss-status-0004",
      kategorie: "Heizung",
      beschreibung: "Die Heizkörper im Obergeschoss werden nicht mehr warm, unten geht alles.",
      dringlichkeit: "diese_woche",
      strasse: "Am Weinberg 3",
      plz: "73728",
      ort: "Esslingen",
      zeitfenster: ["nachmittags", "abends"],
      name: "Mehmet Yilmaz",
      telefon: "0160 4444444",
      email: "m.yilmaz@example.com",
      status: "termin_bestaetigt",
      minutenAlt: 2 * 24 * 60,
      gelesen: true,
      fotos: ["heizung"],
      statusVerlauf: [{ nach: "termin_bestaetigt", minutenAlt: 20 * 60 }],
    },
    {
      token: "demo-wc-spuelung-erledigt-status-0005",
      kategorie: "Bad & Sanitär",
      beschreibung: "Die Spülung im Gäste-WC läuft ständig nach.",
      dringlichkeit: "flexibel",
      strasse: "Birkenallee 8",
      plz: "70597",
      ort: "Stuttgart",
      zeitfenster: ["egal"],
      name: "Gerda Fischer",
      telefon: "0711 5555555",
      email: "gerda.fischer@example.com",
      status: "rechnung",
      minutenAlt: 14 * 24 * 60,
      gelesen: true,
      fotos: [],
      statusVerlauf: [
        { nach: "termin_bestaetigt", minutenAlt: 13 * 24 * 60 },
        { nach: "erledigt", minutenAlt: 10 * 24 * 60 },
        { nach: "rechnung", minutenAlt: 9 * 24 * 60 },
      ],
    },
  ];

  const ausgabe: string[] = [];
  const ids: Record<string, string> = {};

  // Älteste zuerst, damit die Nummern chronologisch sind
  for (const d of [...demos].sort((a, b) => b.minutenAlt - a.minutenAlt)) {
    const k = kat(d.kategorie);
    const erstellt = vor(d.minutenAlt);
    const anfrage = pruefe(
      await db
        .from("anfragen")
        .insert({
          betrieb_id: B,
          kategorie_id: k.id,
          kategorie_name: k.name,
          beschreibung: d.beschreibung,
          dringlichkeit: d.dringlichkeit,
          strasse: d.strasse,
          plz: d.plz,
          ort: d.ort,
          zeitfenster: d.zeitfenster,
          zeit_hinweis: d.zeit_hinweis ?? null,
          kontakt_name: d.name,
          kontakt_telefon: d.telefon,
          kontakt_email: d.email,
          status: d.status,
          status_geaendert_am: d.statusVerlauf.length ? vor(d.statusVerlauf.at(-1)!.minutenAlt) : erstellt,
          status_token_hash: sha256(d.token),
          einwilligung_am: erstellt,
          einwilligung_version: "2026-12-v1",
          gelesen_am: d.gelesen ? vor(d.minutenAlt - 30) : null,
          created_at: erstellt,
        })
        .select("id, nummer")
        .single(),
      `Anfrage ${d.name}`,
    );
    ids[d.token] = anfrage.id;

    // Zeitstempel des automatischen Eingangs-Eintrags anpassen + Statusverlauf
    pruefe(await db.from("verlauf").update({ created_at: erstellt }).eq("anfrage_id", anfrage.id), "Verlauf Eingang");
    let von = "eingegangen";
    for (const s of d.statusVerlauf) {
      pruefe(
        await db.from("verlauf").insert({
          anfrage_id: anfrage.id,
          betrieb_id: B,
          typ: "status",
          akteur: s.nach === "termin_bestaetigt" ? "kunde" : "betrieb",
          daten: { von, nach: s.nach },
          created_at: vor(s.minutenAlt),
        }),
        "Verlauf",
      );
      von = s.nach;
    }

    // Fotos hochladen
    for (const [i, motiv] of d.fotos.entries()) {
      const pfad = `${B}/${anfrage.id}/foto-${i + 1}.jpg`;
      pruefe(
        await db.storage.from("medien").upload(pfad, await beispielfoto(motiv), { contentType: "image/jpeg", upsert: true }),
        "Foto hochladen",
      );
      pruefe(
        await db.from("anfrage_medien").insert({
          anfrage_id: anfrage.id,
          betrieb_id: B,
          typ: "foto",
          pfad,
          mime_type: "image/jpeg",
          sortierung: i,
        }),
        "Foto speichern",
      );
    }

    ausgabe.push(`  ${anfrage.nummer}  ${d.status.padEnd(18)} ${SITE}/s/${d.token}`);
  }

  // 6) Angebot für die Badsanierung (gesendet, wartet auf Antwort)
  const badId = ids["demo-badsanierung-hausverwaltung-0003"];
  const positionen = [
    { beschreibung: "Demontage Badewanne inkl. Entsorgung", menge: 1, einheit: "pauschal", einzelpreis_cent: 38000, art: "arbeit" as const },
    { beschreibung: "Bodengleiche Dusche mit Ablaufrinne, inkl. Abdichtung", menge: 1, einheit: "Stk", einzelpreis_cent: 145000, art: "material" as const },
    { beschreibung: "Montage Dusche und Armaturen", menge: 8, einheit: "Std", einzelpreis_cent: 6800, art: "arbeit" as const },
    { beschreibung: "Thermostat-Armatur Dusche", menge: 1, einheit: "Stk", einzelpreis_cent: 28900, art: "material" as const },
    { beschreibung: "Wand-WC mit Vorwandelement", menge: 1, einheit: "Stk", einzelpreis_cent: 62000, art: "material" as const },
    { beschreibung: "Anfahrt", menge: 2, einheit: "pauschal", einzelpreis_cent: 4500, art: "arbeit" as const },
  ];
  const summen = berechneSummen(positionen, 19, false);
  const angebot = pruefe(
    await db
      .from("angebote")
      .insert({
        anfrage_id: badId,
        betrieb_id: B,
        status: "gesendet",
        einleitung: "Sehr geehrte Frau Keller,\nvielen Dank für Ihre Anfrage. Gerne bieten wir Ihnen folgende Leistungen an:",
        schlusstext: "Wir freuen uns auf Ihren Auftrag. Bei Fragen erreichen Sie uns jederzeit telefonisch.",
        gueltig_bis: berlin(27, 12).slice(0, 10),
        mwst_satz: 19,
        summe_netto_cent: summen.netto_cent,
        summe_mwst_cent: summen.mwst_cent,
        summe_brutto_cent: summen.brutto_cent,
        lohnanteil_brutto_cent: summen.lohnanteil_brutto_cent,
        gesendet_am: vor(3 * 24 * 60),
        created_at: vor(3 * 24 * 60 + 30),
      })
      .select("id")
      .single(),
    "Angebot",
  );
  pruefe(
    await db
      .from("angebot_positionen")
      .insert(positionen.map((p, i) => ({ ...p, angebot_id: angebot.id, betrieb_id: B, position: i + 1 }))),
    "Positionen",
  );
  pruefe(
    await db.from("verlauf").insert({
      anfrage_id: badId,
      betrieb_id: B,
      typ: "angebot_gesendet",
      akteur: "betrieb",
      daten: { angebot_id: angebot.id },
      created_at: vor(3 * 24 * 60),
    }),
    "Verlauf Angebot",
  );

  // 7) Termine
  const heizungId = ids["demo-heizung-obergeschoss-status-0004"];
  pruefe(
    await db.from("termine").insert([
      { anfrage_id: heizungId, betrieb_id: B, runde: 1, beginn: berlin(1, 9), ende: berlin(1, 11), status: "bestaetigt" },
      { anfrage_id: heizungId, betrieb_id: B, runde: 1, beginn: berlin(2, 14), ende: berlin(2, 16), status: "verworfen" },
    ]),
    "Termine Heizung",
  );
  const wcId = ids["demo-wc-spuelung-erledigt-status-0005"];
  pruefe(
    await db
      .from("termine")
      .insert({ anfrage_id: wcId, betrieb_id: B, runde: 1, beginn: berlin(-10, 14), ende: berlin(-10, 15), status: "bestaetigt" }),
    "Termin WC",
  );

  console.log(`\n✔ Demo-Betrieb „Müller Sanitär" angelegt.\n`);
  console.log(`  Anfrage-Formular:  ${SITE}/b/${SLUG}`);
  console.log(`  Handwerker-Login:  ${DEMO_EMAIL} (Code/Link im Test-Postfach: http://127.0.0.1:54324)\n`);
  console.log("  Status-Seiten der Beispielanfragen:");
  console.log(ausgabe.join("\n") + "\n");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
