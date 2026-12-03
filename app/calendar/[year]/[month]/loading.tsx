import { Skeleton } from "@/components/ui/skeleton"

// Mirrors the calendar page layout (flextime card, 6-column table, summary)
// so content swaps in without the page jumping. The app header and <main>
// padding come from the root layout and are not repeated here.
export default function CalendarLoading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading calendar">
      {/* Flextime status */}
      <div className="flex items-center gap-6 rounded-xl border bg-card px-4 py-3">
        <div className="space-y-1.5">
          <Skeleton className="h-3 w-14" />
          <Skeleton className="h-7 w-20" />
        </div>
        <Skeleton className="h-9 flex-1" />
      </div>

      {/* Calendar table */}
      <div className="overflow-hidden rounded-xl border border-border">
        <div className="flex h-10 items-center gap-4 border-b border-border px-2">
          <Skeleton className="h-3 w-[15%]" />
          <Skeleton className="h-3 w-[12%]" />
          <Skeleton className="hidden h-3 w-[10%] lg:block" />
          <Skeleton className="h-3 w-[12%]" />
          <Skeleton className="h-3 w-[27%]" />
          <Skeleton className="hidden h-3 w-[20%] sm:block" />
        </div>
        {Array.from({ length: 31 }).map((_, i) => (
          <div
            key={i}
            className="flex h-10 items-center gap-4 border-b border-border px-2 last:border-0"
          >
            <Skeleton className="h-4 w-[15%] max-w-16" />
            <Skeleton className="h-4 w-[12%] max-w-12" />
            <span className="hidden w-[10%] lg:block" />
            <Skeleton className="h-4 w-[12%] max-w-12" />
            <Skeleton className="h-1.5 w-[27%] max-w-44" />
          </div>
        ))}
      </div>

      {/* Monthly summary */}
      <div className="space-y-4 rounded-xl border bg-card p-4">
        <Skeleton className="h-3 w-28" />
        <div className="grid grid-cols-3 gap-6">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="flex flex-col items-center gap-1.5">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-6 w-14" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
