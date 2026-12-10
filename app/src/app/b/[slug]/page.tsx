import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Assistent } from "@/components/anfrage/assistent";
import { BetriebRahmen } from "@/components/betrieb-rahmen";
import { ladeBetrieb, ladeKategorien } from "@/lib/betrieb";

export async function generateMetadata({ params }: PageProps<"/b/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const betrieb = await ladeBetrieb(slug);
  if (!betrieb) return { title: "Nicht gefunden" };
  return {
    title: `Anfrage an ${betrieb.name}`,
    description: `Schnell und einfach eine Anfrage an ${betrieb.name} senden – ohne Registrierung.`,
  };
}

export default async function AnfragePage({ params }: PageProps<"/b/[slug]">) {
  const { slug } = await params;
  const betrieb = await ladeBetrieb(slug);
  if (!betrieb) notFound();
  const kategorien = await ladeKategorien(betrieb.id);

  return (
    <BetriebRahmen betrieb={betrieb} leisteUnten>
      <Assistent
        slug={betrieb.slug}
        betriebName={betrieb.name}
        telefon={betrieb.telefon}
        plzGebiet={betrieb.plz_gebiet}
        kategorien={kategorien}
      />
    </BetriebRahmen>
  );
}
