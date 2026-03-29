import { Skeleton } from "@/components/ui/skeleton"

export default function CalendarLoading() {
  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-6xl space-y-4 px-4 py-6">
        {/* Header skeleton */}
        <div className="flex items-center justify-between py-2">
          <div className="flex items-center gap-2">
            <Skeleton className="h-9 w-9 rounded-lg" />
            <Skeleton className="h-9 w-9 rounded-lg" />
          </div>
          <Skeleton className="h-8 w-40 rounded-md" />
          <div className="flex items-center gap-2">
            <Skeleton className="h-9 w-9 rounded-lg" />
            <Skeleton className="h-9 w-9 rounded-lg" />
          </div>
        </div>

        {/* Table skeleton */}
        <div className="overflow-hidden rounded-2xl border border-border">
          {/* Table header */}
          <div className="border-b border-border bg-muted/30 px-4 py-3">
            <div className="grid grid-cols-9 gap-4">
              {Array.from({ length: 9 }).map((_, i) => (
                <Skeleton key={i} className="h-4 w-full rounded" />
              ))}
            </div>
          </div>
          {/* Table rows */}
          {Array.from({ length: 31 }).map((_, i) => (
            <div
              key={i}
              className="border-b border-border/50 px-4 py-3 last:border-0"
            >
              <div className="grid grid-cols-9 items-center gap-4">
                <Skeleton className="h-4 w-16 rounded" />
                <Skeleton className="h-6 w-8 rounded-full" />
                <Skeleton className="h-5 w-14 rounded-full" />
                <Skeleton className="h-4 w-20 rounded" />
                <Skeleton className="h-4 w-12 rounded" />
                <Skeleton className="h-4 w-12 rounded" />
                <Skeleton className="h-4 w-10 rounded" />
                <Skeleton className="h-4 w-12 rounded" />
                <Skeleton className="h-2 w-24 rounded-full" />
              </div>
            </div>
          ))}
        </div>

        {/* Summary skeleton */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="space-y-2 rounded-2xl border border-border p-4"
            >
              <Skeleton className="h-3 w-20 rounded" />
              <Skeleton className="h-7 w-14 rounded" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
