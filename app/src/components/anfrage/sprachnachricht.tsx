"use client";

import { Mic, Square, Trash2, LoaderCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { config } from "@/config";

/**
 * Sprachnachricht aufnehmen (MediaRecorder). Bevorzugt audio/mp4, weil das auf
 * allen Geräten (auch iPhone) abspielbar ist; sonst WebM/Opus.
 */

function besterMimeTyp(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  const kandidaten = ["audio/mp4", "audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus"];
  return kandidaten.find((t) => MediaRecorder.isTypeSupported(t));
}

function formatDauer(s: number): string {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export type Aufnahme = {
  status: "laedt" | "fertig" | "fehler";
  dauerSekunden: number;
  /** Lokale Abspiel-URL (nur in dieser Sitzung) */
  abspielUrl?: string;
};

export function Sprachnachricht({
  aufnahme,
  onAufgenommen,
  onLoeschen,
}: {
  aufnahme: Aufnahme | null;
  onAufgenommen: (blob: Blob, dauerSekunden: number, abspielUrl: string) => void;
  onLoeschen: () => void;
}) {
  const [nimmtAuf, setNimmtAuf] = useState(false);
  const [sekunden, setSekunden] = useState(0);
  const [fehler, setFehler] = useState<string | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const stueckchen = useRef<Blob[]>([]);
  const start = useRef(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const stream = useRef<MediaStream | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current) clearInterval(timer.current);
      stream.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  async function starten() {
    setFehler(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setFehler("Ihr Gerät unterstützt hier leider keine Sprachaufnahme. Schreiben Sie einfach ein paar Stichworte.");
      return;
    }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.current = s;
      const mime = besterMimeTyp();
      const r = new MediaRecorder(s, mime ? { mimeType: mime } : undefined);
      stueckchen.current = [];
      r.ondataavailable = (e) => {
        if (e.data.size > 0) stueckchen.current.push(e.data);
      };
      r.onstop = () => {
        s.getTracks().forEach((t) => t.stop());
        const typ = (r.mimeType || mime || "audio/webm").split(";")[0];
        const blob = new Blob(stueckchen.current, { type: typ });
        const dauer = Math.max(1, Math.round((Date.now() - start.current) / 1000));
        if (blob.size > 0) onAufgenommen(blob, dauer, URL.createObjectURL(blob));
      };
      recorder.current = r;
      start.current = Date.now();
      setSekunden(0);
      r.start(1000);
      setNimmtAuf(true);
      timer.current = setInterval(() => {
        const s2 = Math.round((Date.now() - start.current) / 1000);
        setSekunden(s2);
        if (s2 >= config.maxAudioSekunden) stoppen();
      }, 250);
    } catch {
      setFehler(
        "Wir konnten nicht auf das Mikrofon zugreifen. Bitte erlauben Sie den Zugriff – oder schreiben Sie einfach ein paar Stichworte.",
      );
    }
  }

  function stoppen() {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    if (recorder.current && recorder.current.state !== "inactive") recorder.current.stop();
    setNimmtAuf(false);
  }

  if (aufnahme) {
    return (
      <div className="rounded-2xl border-2 border-slate-200 bg-white p-4">
        <p className="mb-3 flex items-center gap-2 text-lg font-semibold">
          {aufnahme.status === "laedt" && <LoaderCircle className="h-5 w-5 animate-spin" aria-hidden="true" />}
          Sprachnachricht ({formatDauer(aufnahme.dauerSekunden)})
          {aufnahme.status === "laedt" && <span className="font-normal text-slate-600">– wird gespeichert …</span>}
        </p>
        {aufnahme.status === "fehler" && (
          <p className="mb-3 text-base font-medium text-red-700" role="alert">
            Die Sprachnachricht konnte nicht gespeichert werden. Bitte nehmen Sie sie erneut auf.
          </p>
        )}
        {aufnahme.abspielUrl && (
          <audio controls src={aufnahme.abspielUrl} className="mb-3 w-full" />
        )}
        <button
          type="button"
          onClick={onLoeschen}
          className="flex min-h-12 items-center gap-2 rounded-xl px-3 text-base font-semibold text-red-700 hover:bg-red-50"
        >
          <Trash2 className="h-5 w-5" aria-hidden="true" /> Sprachnachricht löschen
        </button>
      </div>
    );
  }

  return (
    <div>
      {nimmtAuf ? (
        <button
          type="button"
          onClick={stoppen}
          className="flex min-h-16 w-full items-center justify-center gap-3 rounded-2xl bg-red-600 px-5 text-lg font-semibold text-white"
        >
          <span className="h-3 w-3 animate-pulse rounded-full bg-white" aria-hidden="true" />
          <Square className="h-5 w-5" aria-hidden="true" />
          Aufnahme beenden ({formatDauer(sekunden)})
        </button>
      ) : (
        <button
          type="button"
          onClick={starten}
          className="flex min-h-16 w-full items-center justify-center gap-3 rounded-2xl border-2 border-slate-300 bg-white px-5 text-lg font-semibold text-slate-900 hover:bg-slate-50"
        >
          <Mic className="h-6 w-6 text-marke-akzent" aria-hidden="true" />
          Sprachnachricht aufnehmen
        </button>
      )}
      {nimmtAuf && (
        <p className="mt-2 text-base text-slate-600">
          Sprechen Sie jetzt. Höchstens {Math.round(config.maxAudioSekunden / 60)} Minuten.
        </p>
      )}
      {fehler && (
        <p className="mt-2 text-base font-medium text-red-700" role="alert">
          {fehler}
        </p>
      )}
    </div>
  );
}
