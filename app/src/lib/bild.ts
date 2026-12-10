/**
 * Bilder im Browser verkleinern, bevor sie hochgeladen werden
 * (Handyfotos haben oft 4–8 MB; nach dem Verkleinern ca. 200–400 KB).
 */

async function ladeBild(datei: Blob): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(datei, { imageOrientation: "from-image" });
    } catch {
      // Fallback unten
    }
  }
  const url = URL.createObjectURL(datei);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    return img;
  } finally {
    // Freigabe erst nach dem Zeichnen nötig; decode() hat das Bild bereits geladen
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

function zeichne(bild: ImageBitmap | HTMLImageElement, maxKante: number): HTMLCanvasElement {
  const breite = "naturalWidth" in bild ? bild.naturalWidth : bild.width;
  const hoehe = "naturalHeight" in bild ? bild.naturalHeight : bild.height;
  const faktor = Math.min(1, maxKante / Math.max(breite, hoehe));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(breite * faktor));
  canvas.height = Math.max(1, Math.round(hoehe * faktor));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas nicht verfügbar");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bild, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/** Verkleinert auf max. 1600 px Kantenlänge als JPEG. Gibt bei Fehlern die Originaldatei zurück. */
export async function komprimiereBild(datei: File, maxKante = 1600, qualitaet = 0.78): Promise<Blob> {
  try {
    const bild = await ladeBild(datei);
    const canvas = zeichne(bild, maxKante);
    if ("close" in bild) bild.close();
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", qualitaet));
    if (!blob) throw new Error("Umwandlung fehlgeschlagen");
    // Falls das Original schon kleiner ist (z. B. kleines PNG), das kleinere nehmen
    return blob.size < datei.size || !/^image\/(jpeg|png|webp)$/.test(datei.type) ? blob : datei;
  } catch {
    return datei;
  }
}

/** Kleine Vorschau als Data-URL (ca. 5–10 KB), z. B. für die Anzeige und den Zwischenspeicher. */
export async function vorschauBild(datei: Blob, maxKante = 240): Promise<string | undefined> {
  try {
    const bild = await ladeBild(datei);
    const canvas = zeichne(bild, maxKante);
    if ("close" in bild) bild.close();
    return canvas.toDataURL("image/jpeg", 0.7);
  } catch {
    return undefined;
  }
}
