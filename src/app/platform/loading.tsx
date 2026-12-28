export default function PlatformLoading() {
  return (
    <main className="platform-main" aria-live="polite" aria-busy="true">
      <span className="visually-hidden">Loading platform console…</span>
      <div className="mb-4 grid gap-1.5">
        <div className="h-2.5 w-28 animate-pulse rounded bg-[#e8efed]" />
        <div className="h-6 w-48 animate-pulse rounded bg-[#e8efed]" />
        <div className="h-3.5 w-72 animate-pulse rounded bg-[#e8efed]" />
      </div>
      <div className="stat-grid">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="stat-card gap-2">
            <div className="h-3 w-20 animate-pulse rounded bg-[#e8efed]" />
            <div className="h-6 w-12 animate-pulse rounded bg-[#e8efed]" />
          </div>
        ))}
      </div>
      <div className="panel mt-3 grid gap-2.5">
        <div className="h-4 w-36 animate-pulse rounded bg-[#e8efed]" />
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-9 w-full animate-pulse rounded bg-[#f1f5f4]" />
        ))}
      </div>
    </main>
  );
}
