"use client";

import { Skeleton } from "@heroui/react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

function Bar({ className }: { className: string }) {
  return <Skeleton animationType="pulse" className={`rounded-md bg-[#e8efed] ${className}`} />;
}

export function WorkspaceSkeleton({ section }: { section: string }) {
  if (section === "appointments") {
    return (
      <div className="grid gap-3" aria-live="polite" aria-busy="true">
        <span className="visually-hidden">Loading appointment calendar…</span>
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#dbe4e1] px-4 py-3">
            <div className="grid gap-2">
              <Bar className="h-4 w-32" />
              <div className="flex gap-2">
                <Bar className="h-2.5 w-14" />
                <Bar className="h-2.5 w-16" />
                <Bar className="h-2.5 w-16" />
                <Bar className="h-2.5 w-14" />
              </div>
            </div>
            <div className="flex gap-2">
              <Bar className="h-7 w-44" />
              <Bar className="h-7 w-32" />
              <Bar className="h-7 w-16" />
            </div>
          </div>
          <div className="grid divide-y divide-[#dbe4e1]">
            <div className="grid grid-cols-[184px_1fr] gap-3 bg-[#f7faf9] px-3 py-2.5">
              <Bar className="h-3 w-24" />
              <div className="grid grid-cols-10 gap-2">
                {Array.from({ length: 10 }).map((_, i) => (
                  <Bar key={i} className="h-3 w-full" />
                ))}
              </div>
            </div>
            {Array.from({ length: 3 }).map((_, row) => (
              <div key={row} className="grid grid-cols-[184px_1fr] items-center gap-3 px-3 py-3.5">
                <div className="flex items-center gap-2.5">
                  <Bar className="h-7 w-7 rounded-full shrink-0" />
                  <div className="grid flex-1 gap-1.5">
                    <Bar className="h-3 w-28" />
                    <Bar className="h-2.5 w-20" />
                  </div>
                </div>
                <div className="grid grid-cols-10 gap-2">
                  <Bar className="col-span-2 h-11 w-full" />
                  <div className="col-span-2" />
                  <Bar className="col-span-2 h-11 w-full" />
                  <div className="col-span-1" />
                  <Bar className="col-span-2 h-11 w-full" />
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    );
  }

  if (section === "patients" || section === "consultations") {
    return (
      <div className="workspace-grid" aria-live="polite" aria-busy="true">
        <span className="visually-hidden">Loading {section}…</span>
        <Card>
          <CardHeader><Bar className="h-4 w-36" /></CardHeader>
          <CardContent className="grid gap-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="grid gap-1.5">
                <Bar className="h-3 w-24" />
                <Bar className="h-9 w-full" />
              </div>
            ))}
            <Bar className="mt-1 h-9 w-full" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <Bar className="h-4 w-32" />
            <Bar className="h-3 w-14" />
          </CardHeader>
          <CardContent className="grid gap-3">
            <Bar className="h-9 w-full max-w-[360px]" />
            <div className="divide-y divide-[#dbe4e1] rounded-md border border-[#dbe4e1]">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="grid grid-cols-3 items-center gap-3 px-3 py-2.5">
                  <div className="grid gap-1.5">
                    <Bar className="h-3.5 w-28" />
                    <Bar className="h-2.5 w-16" />
                  </div>
                  <Bar className="h-3 w-28" />
                  <Bar className="h-3 w-24 justify-self-end" />
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (section === "billing" || section === "documents") {
    return (
      <div className="grid gap-3" aria-live="polite" aria-busy="true">
        <span className="visually-hidden">Loading {section}…</span>
        <Card>
          <CardHeader><Bar className="h-4 w-36" /></CardHeader>
          <CardContent className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="grid gap-1.5">
                <Bar className="h-3 w-20" />
                <Bar className="h-9 w-full" />
              </div>
            ))}
            <Bar className="h-9 w-full self-end" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <Bar className="h-4 w-24" />
            <Bar className="h-3 w-14" />
          </CardHeader>
          <CardContent>
            <div className="divide-y divide-[#dbe4e1] rounded-md border border-[#dbe4e1]">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="grid grid-cols-5 items-center gap-3 px-3 py-2.5">
                  <Bar className="h-3.5 w-20" />
                  <Bar className="h-3.5 w-28" />
                  <Bar className="h-5 w-16 rounded-full" />
                  <Bar className="h-3.5 w-16 justify-self-end" />
                  <Bar className="h-7 w-28 justify-self-end" />
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (section === "attendance" || section === "team") {
    return (
      <div className="grid gap-3" aria-live="polite" aria-busy="true">
        <span className="visually-hidden">Loading {section}…</span>
        <Card>
          <CardHeader>
            <div className="grid gap-1.5">
              <Bar className="h-4 w-40" />
              <Bar className="h-3 w-64" />
            </div>
            <div className="flex gap-2">
              <Bar className="h-8 w-20" />
              <Bar className="h-8 w-20" />
            </div>
          </CardHeader>
          <CardContent className="grid gap-2.5">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="flex items-center justify-between py-1.5">
                <div className="grid gap-1.5">
                  <Bar className="h-3.5 w-32" />
                  <Bar className="h-2.5 w-24" />
                </div>
                <Bar className="h-5 w-20 rounded-full" />
              </div>
            ))}
          </CardContent>
        </Card>
        <div className="workspace-grid">
          <Card>
            <CardHeader><Bar className="h-4 w-32" /></CardHeader>
            <CardContent className="grid gap-3">
              <Bar className="h-9 w-full" />
              <Bar className="h-9 w-full" />
              <Bar className="h-16 w-full" />
              <Bar className="h-9 w-full" />
            </CardContent>
          </Card>
          <Card>
            <CardHeader><Bar className="h-4 w-28" /></CardHeader>
            <CardContent className="grid gap-2.5">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="flex items-center justify-between py-1.5">
                  <div className="grid gap-1.5">
                    <Bar className="h-3.5 w-32" />
                    <Bar className="h-2.5 w-40" />
                  </div>
                  <Bar className="h-5 w-16 rounded-full" />
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  if (section === "subscription") {
    return (
      <div className="grid gap-3" aria-live="polite" aria-busy="true">
        <span className="visually-hidden">Loading subscription…</span>
        <Card className="p-4">
          <div className="flex items-center justify-between gap-4">
            <div className="grid gap-2">
              <Bar className="h-3 w-28" />
              <Bar className="h-5 w-40" />
              <Bar className="h-3 w-64" />
            </div>
            <Bar className="h-6 w-20 rounded-full" />
          </div>
        </Card>
        <div className="stat-grid stat-grid-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="stat-card gap-2.5">
              <div className="flex items-center justify-between">
                <Bar className="h-3 w-20" />
                <Bar className="h-6 w-6" />
              </div>
              <Bar className="h-6 w-20" />
              <Bar className="h-1.5 w-full rounded-full" />
            </div>
          ))}
        </div>
        <Card>
          <CardHeader><Bar className="h-4 w-48" /></CardHeader>
          <CardContent className="grid gap-3">
            <Bar className="h-8 w-full" />
            <Bar className="h-8 w-full" />
          </CardContent>
        </Card>
      </div>
    );
  }

  // Default: Overview skeleton
  return (
    <div className="grid gap-3" aria-live="polite" aria-busy="true">
      <span className="visually-hidden">Loading overview…</span>
      <Card className="p-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="grid gap-2">
            <Bar className="h-2.5 w-24" />
            <Bar className="h-5 w-48" />
            <Bar className="h-3 w-72 max-w-full" />
            <div className="mt-1 flex gap-2">
              <Bar className="h-8 w-32" />
              <Bar className="h-8 w-28" />
              <Bar className="h-8 w-24" />
            </div>
          </div>
          <Bar className="h-6 w-24" />
        </div>
      </Card>
      <div className="stat-grid">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="stat-card gap-2">
            <div className="flex items-center justify-between">
              <Bar className="h-3 w-20" />
              <Bar className="h-6 w-6" />
            </div>
            <Bar className="h-6 w-16" />
            <Bar className="h-2.5 w-28" />
          </div>
        ))}
      </div>
      <div className="overview-split">
        <Card>
          <CardHeader>
            <Bar className="h-4 w-28" />
            <Bar className="h-3 w-20" />
          </CardHeader>
          <CardContent className="grid gap-2.5">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex items-center justify-between gap-3 py-1">
                <div className="flex items-center gap-2.5">
                  <Bar className="h-7 w-16" />
                  <div className="grid gap-1">
                    <Bar className="h-3.5 w-32" />
                    <Bar className="h-2.5 w-24" />
                  </div>
                </div>
                <Bar className="h-5 w-16 rounded-full" />
              </div>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><Bar className="h-4 w-28" /></CardHeader>
          <CardContent className="grid gap-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="grid gap-1.5">
                <div className="flex justify-between">
                  <Bar className="h-3 w-20" />
                  <Bar className="h-3 w-10" />
                </div>
                <Bar className="h-1.5 w-full rounded-full" />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
