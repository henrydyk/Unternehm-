import { ClipboardCheck, Inbox, Smartphone } from "lucide-react";
import Link from "next/link";
import { KnopfLink } from "@/components/ui/knopf";
import { config } from "@/config";

export default function Startseite() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="bg-marke text-marke-text">
        <div className="mx-auto max-w-3xl px-4 py-4 text-xl font-bold">{config.produktName}</div>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 text-lg">
        <h1 className="mb-4 text-4xl font-bold leading-tight">Aufträge per Link statt Zettelwirtschaft.</h1>
        <p className="mb-8 text-xl text-slate-700">
          Ihre Kunden schicken Anfragen in unter 60 Sekunden – mit Fotos, Adresse und Wunschtermin. Ohne Registrierung,
          ohne Passwort. Sie bekommen alles sortiert aufs Handy.
        </p>
        <div className="mb-12 grid gap-3 sm:max-w-sm">
          <KnopfLink href="/b/mueller-sanitaer">Demo ansehen: Müller Sanitär</KnopfLink>
        </div>
        <ul className="grid gap-6 sm:grid-cols-3">
          <li className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
            <Smartphone className="mb-3 h-8 w-8 text-marke-akzent" aria-hidden="true" />
            <h2 className="mb-1 text-xl font-bold">Für Ihre Kunden</h2>
            <p className="text-base text-slate-700">Eine Frage pro Bildschirm, große Knöpfe, Fotos direkt aus der Kamera.</p>
          </li>
          <li className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
            <Inbox className="mb-3 h-8 w-8 text-marke-akzent" aria-hidden="true" />
            <h2 className="mb-1 text-xl font-bold">Für Sie</h2>
            <p className="text-base text-slate-700">Ein Posteingang mit Notfällen ganz oben – mit einer Hand bedienbar.</p>
          </li>
          <li className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
            <ClipboardCheck className="mb-3 h-8 w-8 text-marke-akzent" aria-hidden="true" />
            <h2 className="mb-1 text-xl font-bold">Status per Link</h2>
            <p className="text-base text-slate-700">Angebot annehmen, Termin bestätigen – Ihre Kunden sehen immer den Stand.</p>
          </li>
        </ul>
      </main>
      <footer className="mx-auto w-full max-w-3xl px-4 pb-8 text-base text-slate-600">
        <nav className="flex gap-6">
          <Link href="/impressum" className="underline underline-offset-4">Impressum</Link>
          <Link href="/datenschutz" className="underline underline-offset-4">Datenschutz</Link>
        </nav>
      </footer>
    </div>
  );
}
