import { WorkspaceSkeleton } from "@/components/workspace/workspace-skeleton";

export default function DashboardLoading() {
  return (
    <div className="dashboard" aria-live="polite" aria-busy="true">
      <aside className="sidebar" aria-hidden="true">
        <div className="sidebar-header">
          <div className="h-7 w-28 animate-pulse rounded-md bg-[#e8efed]" />
        </div>
        <div className="grid gap-1.5 px-1">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-8 animate-pulse rounded-md bg-[#f1f5f4]" />
          ))}
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar" aria-hidden="true">
          <div className="h-8 w-36 animate-pulse rounded-md bg-[#e8efed]" />
          <div className="flex items-center gap-2">
            <div className="h-7 w-7 animate-pulse rounded-full bg-[#e8efed]" />
            <div className="h-7 w-20 animate-pulse rounded-md bg-[#e8efed]" />
          </div>
        </header>
        <main className="main-content">
          <div className="mb-3.5 grid gap-1.5">
            <div className="h-2.5 w-24 animate-pulse rounded bg-[#e8efed]" />
            <div className="h-5 w-40 animate-pulse rounded bg-[#e8efed]" />
            <div className="h-3 w-64 animate-pulse rounded bg-[#e8efed]" />
          </div>
          <WorkspaceSkeleton section="overview" />
        </main>
      </div>
    </div>
  );
}
