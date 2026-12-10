import type { ComponentProps } from "react";

/**
 * Eingabefeld mit Beschriftung, Hinweis und Fehlermeldung.
 * Fehler werden per aria-describedby vorgelesen.
 */
export function Feld({
  label,
  name,
  hinweis,
  fehler,
  className = "",
  ...rest
}: ComponentProps<"input"> & { label: string; name: string; hinweis?: string; fehler?: string }) {
  const id = `feld-${name}`;
  const beschreibung = [hinweis ? `${id}-hinweis` : null, fehler ? `${id}-fehler` : null]
    .filter(Boolean)
    .join(" ");
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-2 block text-lg font-semibold text-slate-800">
        {label}
      </label>
      {hinweis && (
        <p id={`${id}-hinweis`} className="-mt-1 mb-2 text-base text-slate-600">
          {hinweis}
        </p>
      )}
      <input
        id={id}
        name={name}
        aria-invalid={fehler ? true : undefined}
        aria-describedby={beschreibung || undefined}
        className={`block min-h-14 w-full rounded-xl border-2 bg-white px-4 text-lg text-slate-900 placeholder:text-slate-400 focus:border-marke-akzent focus:outline-none ${
          fehler ? "border-red-500" : "border-slate-300"
        }`}
        {...rest}
      />
      {fehler && (
        <p id={`${id}-fehler`} className="mt-2 text-base font-medium text-red-700" role="alert">
          {fehler}
        </p>
      )}
    </div>
  );
}

export function Textfeld({
  label,
  name,
  hinweis,
  fehler,
  className = "",
  ...rest
}: ComponentProps<"textarea"> & { label: string; name: string; hinweis?: string; fehler?: string }) {
  const id = `feld-${name}`;
  const beschreibung = [hinweis ? `${id}-hinweis` : null, fehler ? `${id}-fehler` : null]
    .filter(Boolean)
    .join(" ");
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-2 block text-lg font-semibold text-slate-800">
        {label}
      </label>
      {hinweis && (
        <p id={`${id}-hinweis`} className="-mt-1 mb-2 text-base text-slate-600">
          {hinweis}
        </p>
      )}
      <textarea
        id={id}
        name={name}
        aria-invalid={fehler ? true : undefined}
        aria-describedby={beschreibung || undefined}
        className={`block w-full rounded-xl border-2 bg-white px-4 py-3 text-lg text-slate-900 placeholder:text-slate-400 focus:border-marke-akzent focus:outline-none ${
          fehler ? "border-red-500" : "border-slate-300"
        }`}
        {...rest}
      />
      {fehler && (
        <p id={`${id}-fehler`} className="mt-2 text-base font-medium text-red-700" role="alert">
          {fehler}
        </p>
      )}
    </div>
  );
}
