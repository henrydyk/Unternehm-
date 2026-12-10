import Link from "next/link";

export default function NichtGefunden() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center px-4 py-10 text-lg">
      <h1 className="mb-3 text-3xl font-bold">Seite nicht gefunden</h1>
      <p className="mb-6 text-slate-700">
        Diesen Betrieb gibt es hier leider nicht. Bitte prüfen Sie den Link oder fragen Sie den Betrieb nach der richtigen
        Adresse.
      </p>
      <Link href="/" className="font-semibold underline underline-offset-4">
        Zur Startseite
      </Link>
    </main>
  );
}
