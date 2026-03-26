import { Skeleton } from "@/components/ui/skeleton"
import { Card, CardContent, CardHeader } from "@/components/ui/card"

export default function EntryLoading() {
  return (
    <div className="min-h-screen bg-background px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-3xl space-y-6">
        {/* Header skeleton */}
        <div className="flex items-center gap-3">
          <Skeleton className="h-8 w-8 rounded-full" />
          <div className="space-y-1.5">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-4 w-24" />
          </div>
        </div>

        {/* Entry type selector skeleton */}
        <Card>
          <CardHeader>
            <Skeleton className="h-5 w-24" />
          </CardHeader>
          <CardContent className="space-y-4">
            <Skeleton className="h-9 w-48 rounded-4xl" />
          </CardContent>
        </Card>

        {/* Time logs skeleton */}
        <Card>
          <CardHeader>
            <Skeleton className="h-5 w-28" />
          </CardHeader>
          <CardContent className="space-y-3">
            {/* Column headers */}
            <div className="grid grid-cols-[1fr_80px_80px_72px_auto_32px] gap-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-4 w-full" />
              ))}
            </div>
            {/* Two rows */}
            {Array.from({ length: 2 }).map((_, i) => (
              <div key={i} className="grid grid-cols-[1fr_80px_80px_72px_auto_32px] gap-2">
                {Array.from({ length: 6 }).map((_, j) => (
                  <Skeleton key={j} className="h-9 w-full rounded-4xl" />
                ))}
              </div>
            ))}
            <Skeleton className="h-9 w-36 rounded-4xl" />
          </CardContent>
        </Card>

        {/* Footer actions skeleton */}
        <div className="flex gap-3">
          <Skeleton className="h-9 w-24 rounded-4xl" />
          <Skeleton className="h-9 w-24 rounded-4xl" />
          <Skeleton className="ml-auto h-9 w-24 rounded-4xl" />
        </div>
      </div>
    </div>
  )
}
