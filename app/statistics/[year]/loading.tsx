import { Skeleton } from "@/components/ui/skeleton"

export default function StatisticsLoading() {
  return (
    // Header and <main> padding come from the root layout; not repeated here
    <div aria-busy="true" aria-label="Loading statistics">
      <div className="space-y-6">
        {/* Legend skeleton */}
        <div className="flex flex-wrap justify-center gap-x-6 gap-y-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex items-center gap-1.5">
              <Skeleton className="h-3 w-3 rounded-full" />
              <Skeleton className="h-3 w-14 rounded" />
            </div>
          ))}
        </div>

        {/* Month grid skeleton */}
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 12 }).map((_, i) => (
            <div
              key={i}
              className="overflow-hidden rounded-lg border border-border"
            >
              <div className="flex justify-center px-3 py-2.5">
                <Skeleton className="h-5 w-20 rounded" />
              </div>
              <div className="space-y-1.5 p-3">
                <div className="grid grid-cols-7 gap-0.5">
                  {Array.from({ length: 7 }).map((_, j) => (
                    <Skeleton key={j} className="h-3 w-full rounded" />
                  ))}
                </div>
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

        {/* Flextime chart + Location distribution skeleton */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
          <div className="space-y-3 rounded-2xl border border-border p-4 lg:col-span-3">
            <Skeleton className="h-5 w-32 rounded" />
            <Skeleton className="h-28 w-full rounded" />
            <div className="flex justify-between">
              <Skeleton className="h-4 w-20 rounded" />
              <Skeleton className="h-6 w-16 rounded" />
            </div>
          </div>
          <div className="space-y-3 rounded-2xl border border-border p-4 lg:col-span-2">
            <Skeleton className="h-5 w-28 rounded" />
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="space-y-1.5">
                <div className="flex justify-between">
                  <Skeleton className="h-4 w-16 rounded" />
                  <Skeleton className="h-4 w-12 rounded" />
                </div>
                <Skeleton className="h-2 w-full rounded-full" />
              </div>
            ))}
          </div>
        </div>

        {/* Monthly breakdown table skeleton */}
        <div className="space-y-3 rounded-2xl border border-border p-4">
          <Skeleton className="h-5 w-40 rounded" />
          <div className="space-y-2">
            <div className="flex gap-3">
              {Array.from({ length: 10 }).map((_, j) => (
                <Skeleton key={j} className="h-4 flex-1 rounded" />
              ))}
            </div>
            {Array.from({ length: 12 }).map((_, i) => (
              <div key={i} className="flex gap-3">
                {Array.from({ length: 10 }).map((_, j) => (
                  <Skeleton key={j} className="h-4 flex-1 rounded" />
                ))}
              </div>
            ))}
          </div>
        </div>

        {/* Travel summary skeleton */}
        <div className="space-y-3 rounded-2xl border border-border p-4">
          <Skeleton className="h-5 w-20 rounded" />
          <div className="grid grid-cols-2 gap-6">
            {Array.from({ length: 2 }).map((_, i) => (
              <div key={i} className="flex flex-col items-center gap-1">
                <Skeleton className="h-3 w-16 rounded" />
                <Skeleton className="h-6 w-14 rounded" />
                <Skeleton className="h-3 w-12 rounded" />
              </div>
            ))}
          </div>
          <Skeleton className="h-20 w-full rounded" />
        </div>
      </div>
    </div>
  )
}
