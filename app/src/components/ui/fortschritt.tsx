export function Fortschritt({ schritt, von }: { schritt: number; von: number }) {
  const prozent = Math.round((schritt / von) * 100);
  return (
    <div className="mb-6">
      <p className="mb-2 text-base font-medium text-slate-600" aria-live="polite">
        Schritt {schritt} von {von}
      </p>
      <div
        className="h-3 w-full overflow-hidden rounded-full bg-slate-200"
        role="progressbar"
        aria-valuemin={1}
        aria-valuemax={von}
        aria-valuenow={schritt}
        aria-label="Fortschritt"
      >
        <div className="h-full rounded-full bg-marke transition-all duration-300" style={{ width: `${prozent}%` }} />
      </div>
    </div>
  );
}
