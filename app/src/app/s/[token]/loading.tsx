export default function Laden() {
  return (
    <div className="flex min-h-dvh flex-col" aria-busy="true">
      <div className="h-16 bg-slate-300" />
      <div className="mx-auto w-full max-w-xl px-4 py-6">
        <p className="sr-only">Wird geladen …</p>
        <div className="mb-3 h-9 w-1/2 rounded-lg bg-slate-200" />
        <div className="mb-6 h-5 w-2/3 rounded bg-slate-200" />
        <div className="h-80 animate-pulse rounded-2xl bg-slate-200" />
      </div>
    </div>
  );
}
