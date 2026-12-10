import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

/**
 * Große, gut treffbare Schaltflächen (mind. 56 px hoch).
 * Varianten: primaer (Markenfarbe), sekundaer (weiß mit Rand), gefahr (rot), leise (nur Text).
 */
type Variante = "primaer" | "sekundaer" | "gefahr" | "leise" | "erfolg" | "notfall";

const basis =
  "inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl px-5 text-lg font-semibold transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 select-none";

const varianten: Record<Variante, string> = {
  primaer: "bg-marke text-marke-text shadow-sm hover:brightness-110",
  sekundaer: "border-2 border-slate-300 bg-white text-slate-900 hover:bg-slate-50",
  gefahr: "border-2 border-red-200 bg-white text-red-700 hover:bg-red-50",
  leise: "text-slate-700 underline-offset-4 hover:underline",
  erfolg: "bg-green-700 text-white shadow-sm hover:bg-green-800",
  notfall: "bg-red-600 text-white shadow-sm hover:bg-red-700",
};

export function knopfKlassen(variante: Variante = "primaer", breit = true, extra = ""): string {
  return [basis, varianten[variante], breit ? "w-full" : "", extra].filter(Boolean).join(" ");
}

export function Knopf({
  variante = "primaer",
  breit = true,
  className = "",
  ...rest
}: ComponentProps<"button"> & { variante?: Variante; breit?: boolean }) {
  return <button type="button" className={knopfKlassen(variante, breit, className)} {...rest} />;
}

export function KnopfLink({
  variante = "primaer",
  breit = true,
  className = "",
  href,
  children,
  extern = false,
  ...rest
}: Omit<ComponentProps<"a">, "href"> & {
  href: string;
  variante?: Variante;
  breit?: boolean;
  extern?: boolean;
  children: ReactNode;
}) {
  const klassen = knopfKlassen(variante, breit, className);
  if (extern || href.startsWith("tel:") || href.startsWith("mailto:") || href.startsWith("http")) {
    return (
      <a href={href} className={klassen} {...rest}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={klassen} {...rest}>
      {children}
    </Link>
  );
}
