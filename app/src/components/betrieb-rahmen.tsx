import Link from "next/link";
import { Phone } from "lucide-react";
import type { ReactNode } from "react";
import { config } from "@/config";
import { logoUrl, telLink, type BetriebOeffentlich } from "@/lib/betrieb";
import { markenStil } from "@/lib/farbe";

/**
 * Rahmen für alle öffentlichen Seiten eines Betriebs: Kopfzeile mit Logo/Name
 * und Anruf-Knopf, Fußzeile mit Impressum und Datenschutz.
 */
export function BetriebRahmen({
  betrieb,
  children,
  kopfLink = true,
  leisteUnten = false,
}: {
  betrieb: BetriebOeffentlich;
  children: ReactNode;
  kopfLink?: boolean;
  /** Platz für eine fest unten angeheftete Knopfleiste lassen, damit sie nichts verdeckt */
  leisteUnten?: boolean;
}) {
  const logo = logoUrl(betrieb.logo_pfad);
  const name = (
    <span className="flex min-w-0 items-center gap-3">
      {logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logo} alt="" className="h-10 w-10 shrink-0 rounded-lg bg-white object-contain" />
      ) : null}
      <span className="truncate text-xl font-bold">{betrieb.name}</span>
    </span>
  );

  return (
    <div style={markenStil(betrieb.farbe)} className="flex min-h-dvh flex-col">
      <header className="bg-marke text-marke-text">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-3 px-4 py-3">
          {kopfLink ? (
            <Link href={`/b/${betrieb.slug}`} className="min-w-0">
              {name}
            </Link>
          ) : (
            name
          )}
          {betrieb.telefon && (
            <a
              href={telLink(betrieb.telefon)}
              className="flex h-12 shrink-0 items-center gap-2 rounded-full bg-white/15 px-4 text-base font-semibold ring-1 ring-current/30"
              aria-label={`${betrieb.name} anrufen: ${betrieb.telefon}`}
            >
              <Phone className="h-5 w-5" aria-hidden="true" />
              <span>Anrufen</span>
            </a>
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-xl flex-1 px-4 py-6 text-lg">{children}</main>

      <footer className={`mx-auto w-full max-w-xl px-4 pt-4 text-base text-slate-600 ${leisteUnten ? "pb-32" : "pb-8"}`}>
        <nav className="flex flex-wrap gap-x-6 gap-y-2" aria-label="Rechtliches">
          <Link href={`/b/${betrieb.slug}/impressum`} className="underline underline-offset-4">
            Impressum
          </Link>
          <Link href={`/b/${betrieb.slug}/datenschutz`} className="underline underline-offset-4">
            Datenschutz
          </Link>
        </nav>
        <p className="mt-3 text-sm text-slate-500">Bereitgestellt über {config.produktName}</p>
      </footer>
    </div>
  );
}
