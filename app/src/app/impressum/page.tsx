import type { Metadata } from "next";
import { config } from "@/config";

export const metadata: Metadata = { title: "Impressum" };

export default function Impressum() {
  const b = config.betreiber;
  return (
    <main className="mx-auto max-w-xl px-4 py-10 text-lg [&_h2]:mb-2 [&_h2]:mt-6 [&_h2]:text-xl [&_h2]:font-bold">
      <h1 className="text-3xl font-bold">Impressum</h1>
      <h2>Angaben gemäß § 5 DDG</h2>
      <p className="whitespace-pre-line">
        {b.name}
        {"\n"}
        {b.anschrift}
      </p>
      <h2>Kontakt</h2>
      <p>
        E-Mail: {b.email}
        {b.telefon && (
          <>
            <br />
            Telefon: {b.telefon}
          </>
        )}
      </p>
      <p className="mt-8 text-base text-slate-600">
        Die Impressen der einzelnen Handwerksbetriebe finden Sie auf deren jeweiligen Anfrageseiten.
      </p>
    </main>
  );
}
