"use client";

import { CircleCheck, Phone } from "lucide-react";
import { useEffect, useRef } from "react";
import { KnopfLink } from "@/components/ui/knopf";

export function Danke({
  name,
  email,
  nummer,
  statusPfad,
  notfall,
  telefon,
  betriebName,
}: {
  name: string;
  email: string;
  nummer: string;
  statusPfad: string | null;
  notfall: boolean;
  telefon: string | null;
  betriebName: string;
}) {
  const ueberschrift = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    ueberschrift.current?.focus();
  }, []);

  return (
    <section className="text-center">
      <CircleCheck className="mx-auto mb-4 h-20 w-20 text-green-700" aria-hidden="true" />
      <h1 ref={ueberschrift} tabIndex={-1} className="mb-3 text-3xl font-bold outline-none">
        Vielen Dank{name ? `, ${name.split(" ")[0]}` : ""}!
      </h1>
      <p className="mb-2 text-xl">Ihre Anfrage ist bei uns eingegangen.</p>
      <p className="mb-8 text-lg text-slate-600">
        Ihre Anfrage-Nummer: <strong className="text-slate-900">{nummer}</strong>
      </p>

      {notfall && telefon && (
        <div className="mb-8 rounded-2xl border-2 border-red-200 bg-red-50 p-4 text-left">
          <p className="mb-3 text-lg font-bold text-red-800">Notfall? Bitte rufen Sie uns zusätzlich an.</p>
          <KnopfLink href={`tel:${telefon.replace(/[^\d+]/g, "")}`} variante="notfall">
            <Phone className="h-5 w-5" aria-hidden="true" /> {telefon}
          </KnopfLink>
        </div>
      )}

      <div className="mb-8 rounded-2xl bg-white p-5 text-left shadow-sm ring-1 ring-slate-200">
        <h2 className="mb-3 text-xl font-bold">So geht es weiter</h2>
        <ol className="space-y-3 text-lg">
          <li className="flex gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-marke font-bold text-marke-text">1</span>
            <span>{betriebName} sieht sich Ihre Anfrage an.</span>
          </li>
          <li className="flex gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-marke font-bold text-marke-text">2</span>
            <span>Wir melden uns bei Ihnen – meist mit einem Angebot oder einem Terminvorschlag.</span>
          </li>
          <li className="flex gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-marke font-bold text-marke-text">3</span>
            <span>Sie bestätigen bequem per Klick – ganz ohne Passwort.</span>
          </li>
        </ol>
      </div>

      <p className="mb-6 text-lg text-slate-700">
        Wir haben Ihnen eine E-Mail an <strong className="break-words">{email}</strong> geschickt. Darin finden Sie Ihren
        persönlichen Link zum Stand Ihrer Anfrage.
      </p>

      {statusPfad && (
        <KnopfLink href={statusPfad} variante="sekundaer">
          Stand meiner Anfrage ansehen
        </KnopfLink>
      )}
    </section>
  );
}
