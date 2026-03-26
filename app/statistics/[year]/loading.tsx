import { Skeleton } from "@/components/ui/skeleton"

export default function StatisticsLoading() {
  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-6xl px-4 py-6 space-y-6">
        {/* Year navigation skeleton */}
        <div className="flex items-center justify-between py-1">
          <Skeleton className="h-9 w-9 rounded-lg" />
          <Skeleton className="h-8 w-24 rounded-md" />
          <Skeleton className="h-9 w-9 rounded-lg" />
        </div>

        {/* Month grid skeleton */}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="rounded-2xl border border-border overflow-hidden">
              <div className="border-b border-border/50 px-4 py-3">
                <Skeleton className="h-4 w-20 rounded" />
              </div>
              <div className="p-3 space-y-1.5">
                {/* Day headers */}
                <div className="grid grid-cols-7 gap-0.5">
                  {Array.from({ length: 7 }).map((_, j) => (
                    <Skeleton key={j} className="h-3 w-full rounded" />
                  ))}
                </div>
                {/* Day cells */}
                {Array.from({ length: 5 }).map((_, row) => (
                  <div key={row} className="grid grid-cols-7 gap-0.5">
                    {Array.from({ length: 7 }).map((_, col) => (
                      <Skeleton key={col} className="h-5 w-full rounded-sm" />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Stats summary skeleton */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="rounded-2xl border border-border p-4 space-y-3">
              <Skeleton className="h-5 w-28 rounded" />
              <div className="space-y-2">
                {Array.from({ length: 5 }).map((_, j) => (
                  <div key={j} className="flex justify-between">
                    <Skeleton className="h-4 w-20 rounded" />
                    <Skeleton className="h-4 w-12 rounded" />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Legend skeleton */}
        <div className="flex flex-wrap gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex items-center gap-1.5">
              <Skeleton className="h-3 w-3 rounded-full" />
              <Skeleton className="h-3 w-14 rounded" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
