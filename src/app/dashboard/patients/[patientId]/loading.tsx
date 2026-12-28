export default function PatientProfileLoading() {
  return (
    <main className="mx-auto max-w-[1160px] px-4 py-5 pb-12 sm:px-6" aria-live="polite" aria-busy="true">
      <span className="visually-hidden">Loading patient profile…</span>
      <div className="mb-3 flex items-center justify-between">
        <div className="h-4 w-28 animate-pulse rounded bg-[#e8efed]" />
        <div className="flex gap-2">
          <div className="h-7 w-28 animate-pulse rounded-md bg-[#e8efed]" />
          <div className="h-7 w-24 animate-pulse rounded-md bg-[#e8efed]" />
        </div>
      </div>
      <div className="panel mb-3 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 animate-pulse rounded-full bg-[#e8efed]" />
          <div className="grid gap-1.5">
            <div className="h-5 w-44 animate-pulse rounded bg-[#e8efed]" />
            <div className="h-3 w-56 animate-pulse rounded bg-[#e8efed]" />
          </div>
        </div>
        <div className="flex gap-2">
          <div className="h-5 w-16 animate-pulse rounded-full bg-[#e8efed]" />
          <div className="h-5 w-16 animate-pulse rounded-full bg-[#e8efed]" />
        </div>
      </div>
      <div className="stat-grid mb-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="stat-card gap-2">
            <div className="h-3 w-20 animate-pulse rounded bg-[#e8efed]" />
            <div className="h-6 w-16 animate-pulse rounded bg-[#e8efed]" />
          </div>
        ))}
      </div>
      <div className="panel mb-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-12 animate-pulse rounded-md bg-[#f1f5f4]" />
        ))}
      </div>
      <div className="panel grid gap-2">
        <div className="h-4 w-32 animate-pulse rounded bg-[#e8efed]" />
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-9 animate-pulse rounded bg-[#f1f5f4]" />
        ))}
      </div>
    </main>
  );
}
