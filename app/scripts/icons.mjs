// Erzeugt die App-Icons (PWA, Apple, Favicon) aus einer SVG-Vorlage.
// Aufruf: node scripts/icons.mjs
import sharp from "sharp";
import { mkdirSync } from "node:fs";

const farbe = "#1d4ed8";
// Klemmbrett mit Haken – "Auftrag klar"
const symbol = (groesse, rand) => {
  const s = groesse - 2 * rand;
  return `<g transform="translate(${rand} ${rand}) scale(${s / 24})" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <rect x="5" y="4" width="14" height="17" rx="2.2"/>
    <path d="M9 4.2V3.4c0-.5.4-.9.9-.9h4.2c.5 0 .9.4.9.9v.8"/>
    <path d="m8.6 13 2.4 2.4 4.6-4.8"/>
  </g>`;
};
const svg = (groesse, rundung, rand) =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${groesse}" height="${groesse}">
  <rect width="${groesse}" height="${groesse}" rx="${rundung}" fill="${farbe}"/>
  ${symbol(groesse, rand)}
</svg>`);

mkdirSync("public/icons", { recursive: true });
await sharp(svg(512, 112, 96)).png().toFile("public/icons/icon-512.png");
await sharp(svg(512, 112, 96)).resize(192).png().toFile("public/icons/icon-192.png");
// "maskable": Symbol mit mehr Abstand, kein abgerundeter Rand (das Betriebssystem schneidet zu)
await sharp(svg(512, 0, 140)).png().toFile("public/icons/maskable-512.png");
await sharp(svg(180, 0, 34)).png().toFile("src/app/apple-icon.png");
await sharp(svg(64, 14, 10)).png().toFile("src/app/icon.png");
console.log("Icons erstellt.");
