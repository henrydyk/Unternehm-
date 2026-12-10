export default function Laden() {
  return (
    <div className="flex min-h-dvh flex-col" aria-busy="true" aria-live="polite">
      <div className="h-16 bg-slate-300" />
      <div className="mx-auto w-full max-w-xl px-4 py-6">
        <p className="sr-only">Wird geladen …</p>
        <div className="mb-6 h-3 w-full rounded-full bg-slate-200" />
        <div className="mb-6 h-9 w-2/3 rounded-lg bg-slate-200" />
        <div className="grid grid-cols-2 gap-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-32 animate-pulse rounded-2xl bg-slate-200" />
          ))}
        </div>
      </div>
    </div>
  );
}
