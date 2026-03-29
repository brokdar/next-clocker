import { Skeleton } from "@/components/ui/skeleton"

function CardSkeleton({ rows = 2 }: { rows?: number }) {
  return (
    <div className="space-y-5 rounded-2xl border-t-2 border-border p-6 ring-1 ring-foreground/10">
      <div className="space-y-2">
        <Skeleton className="h-5 w-32 rounded" />
        <Skeleton className="h-4 w-56 rounded" />
      </div>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="space-y-1.5">
          <Skeleton className="h-3 w-28 rounded" />
          <div className="flex gap-1.5">
            <Skeleton className="h-9 w-16 rounded-full" />
            <Skeleton className="h-9 w-16 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  )
}

export default function SettingsLoading() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="space-y-1">
        <Skeleton className="h-4 w-72 rounded" />
      </div>

      <CardSkeleton rows={2} />
      <CardSkeleton rows={2} />
      <CardSkeleton rows={2} />

      <div className="flex justify-end">
        <Skeleton className="h-9 w-28 rounded-full" />
      </div>
    </div>
  )
}
