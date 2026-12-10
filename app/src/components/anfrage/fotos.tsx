"use client";

import { Camera, Images, LoaderCircle, TriangleAlert, X } from "lucide-react";
import { useRef } from "react";
import { config } from "@/config";

export type FotoEintrag = {
  id: string;
  status: "laedt" | "fertig" | "fehler";
  vorschau?: string;
  pfad?: string;
};

export function Fotos({
  fotos,
  onDateien,
  onEntfernen,
}: {
  fotos: FotoEintrag[];
  onDateien: (dateien: File[]) => void;
  onEntfernen: (id: string) => void;
}) {
  const kamera = useRef<HTMLInputElement>(null);
  const galerie = useRef<HTMLInputElement>(null);
  const frei = config.maxFotos - fotos.length;

  function auswahl(e: React.ChangeEvent<HTMLInputElement>) {
    const dateien = Array.from(e.target.files ?? []).filter((f) => f.type.startsWith("image/") || f.type === "");
    e.target.value = ""; // gleiche Datei erneut wählbar
    if (dateien.length > 0) onDateien(dateien.slice(0, Math.max(0, frei)));
  }

  return (
    <div>
      {frei > 0 ? (
        <div className="grid gap-3">
          <button
            type="button"
            onClick={() => kamera.current?.click()}
            className="flex min-h-16 items-center justify-center gap-3 rounded-2xl bg-marke px-5 text-lg font-semibold text-marke-text shadow-sm"
          >
            <Camera className="h-6 w-6" aria-hidden="true" /> Foto aufnehmen
          </button>
          <button
            type="button"
            onClick={() => galerie.current?.click()}
            className="flex min-h-16 items-center justify-center gap-3 rounded-2xl border-2 border-slate-300 bg-white px-5 text-lg font-semibold text-slate-900"
          >
            <Images className="h-6 w-6 text-marke-akzent" aria-hidden="true" /> Foto aus der Galerie wählen
          </button>
          <input
            ref={kamera}
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={auswahl}
          />
          <input
            ref={galerie}
            type="file"
            accept="image/*"
            multiple
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={auswahl}
          />
        </div>
      ) : (
        <p className="rounded-2xl bg-slate-100 p-4 text-base text-slate-700">
          Sie haben die höchste Anzahl von {config.maxFotos} Fotos erreicht.
        </p>
      )}

      {fotos.length > 0 && (
        <>
          <p className="mt-6 mb-3 text-base font-medium text-slate-600" aria-live="polite">
            {fotos.length} von {config.maxFotos} Fotos
          </p>
          <ul className="grid grid-cols-3 gap-3">
            {fotos.map((f, i) => (
              <li key={f.id} className="relative aspect-square overflow-hidden rounded-xl bg-slate-200">
                {f.vorschau ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={f.vorschau} alt={`Foto ${i + 1}`} className="h-full w-full object-cover" />
                ) : null}
                {f.status === "laedt" && (
                  <span className="absolute inset-0 flex items-center justify-center bg-white/60">
                    <LoaderCircle className="h-8 w-8 animate-spin text-slate-800" aria-label="Wird hochgeladen" />
                  </span>
                )}
                {f.status === "fehler" && (
                  <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-red-50/90 p-1 text-center text-sm font-semibold text-red-800">
                    <TriangleAlert className="h-6 w-6" aria-hidden="true" />
                    Fehler
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => onEntfernen(f.id)}
                  className="absolute right-1 top-1 flex h-11 w-11 items-center justify-center rounded-full bg-black/70 text-white"
                  aria-label={`Foto ${i + 1} entfernen`}
                >
                  <X className="h-6 w-6" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
