"use client";

import { CircleCheck, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { anfrageLoeschen, loeschungBeantragen } from "@/app/s/[token]/actions";
import { Knopf } from "@/components/ui/knopf";

/**
 * "Anfrage zurückziehen und Daten löschen" mit Sicherheitsabfrage.
 * Nach angenommenem Angebot: stattdessen Löschwunsch an den Betrieb.
 */
export function Loeschen({
  token,
  direktMoeglich,
  wunschGesendet,
}: {
  token: string;
  direktMoeglich: boolean;
  wunschGesendet: boolean;
}) {
  const [schritt, setSchritt] = useState<"start" | "frage" | "geloescht" | "beantragt">(
    wunschGesendet ? "beantragt" : "start",
  );
  const [fehler, setFehler] = useState<string | null>(null);
  const [laeuft, starten] = useTransition();

  if (schritt === "geloescht") {
    return (
      <div className="rounded-2xl bg-green-50 p-5 text-center" role="status">
        <CircleCheck className="mx-auto mb-2 h-12 w-12 text-green-700" aria-hidden="true" />
        <p className="text-xl font-bold">Ihre Anfrage wurde gelöscht.</p>
        <p className="mt-2 text-lg text-slate-700">Alle Angaben, Fotos und Sprachnachrichten wurden entfernt.</p>
      </div>
    );
  }

  if (schritt === "beantragt") {
    return (
      <p className="rounded-2xl bg-slate-100 p-4 text-lg text-slate-800" role="status">
        Ihr Löschwunsch wurde an den Betrieb gesendet. Sie erhalten innerhalb eines Monats eine Rückmeldung.
      </p>
    );
  }

  if (!direktMoeglich) {
    return (
      <div>
        <p className="mb-4 text-lg text-slate-700">
          Da Sie bereits ein Angebot angenommen haben, müssen wir manche Unterlagen gesetzlich aufbewahren. Sie können uns
          aber bitten, alle übrigen Daten zu löschen.
        </p>
        {fehler && (
          <p className="mb-3 text-base font-medium text-red-700" role="alert">
            {fehler}
          </p>
        )}
        <Knopf
          variante="gefahr"
          disabled={laeuft}
          onClick={() =>
            starten(async () => {
              const r = await loeschungBeantragen(token);
              if (r.ok) setSchritt("beantragt");
              else setFehler(r.fehler);
            })
          }
        >
          Löschung meiner Daten beantragen
        </Knopf>
      </div>
    );
  }

  if (schritt === "frage") {
    return (
      <div className="rounded-2xl border-2 border-red-200 bg-red-50 p-4" role="alertdialog" aria-labelledby="loeschen-frage">
        <p id="loeschen-frage" className="mb-4 text-lg font-bold text-red-900">
          Wirklich zurückziehen? Ihre Anfrage wird mit allen Fotos endgültig gelöscht. Das kann nicht rückgängig gemacht
          werden.
        </p>
        {fehler && (
          <p className="mb-3 text-base font-medium text-red-700" role="alert">
            {fehler}
          </p>
        )}
        <div className="grid gap-3">
          <Knopf
            variante="notfall"
            disabled={laeuft}
            onClick={() =>
              starten(async () => {
                const r = await anfrageLoeschen(token);
                if (r.ok) setSchritt("geloescht");
                else setFehler(r.fehler);
              })
            }
          >
            {laeuft ? "Wird gelöscht …" : "Ja, endgültig löschen"}
          </Knopf>
          <Knopf variante="sekundaer" onClick={() => setSchritt("start")} disabled={laeuft}>
            Nein, behalten
          </Knopf>
        </div>
      </div>
    );
  }

  return (
    <Knopf variante="gefahr" onClick={() => setSchritt("frage")}>
      <Trash2 className="h-5 w-5" aria-hidden="true" />
      Anfrage zurückziehen und Daten löschen
    </Knopf>
  );
}
