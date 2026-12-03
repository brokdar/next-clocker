import type { YearlyStatisticsData } from "@/lib/types"
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
import { Home, Building2, Briefcase } from "lucide-react"

interface LocationDistributionProps {
  totals: YearlyStatisticsData["totals"]
}

const LOCATIONS = [
  {
    key: "home" as const,
    label: "Home",
    icon: Home,
  },
  {
    key: "office" as const,
    label: "Office",
    icon: Building2,
  },
  {
    key: "customer" as const,
    label: "Customer",
    icon: Briefcase,
  },
]

export function LocationDistribution({ totals }: LocationDistributionProps) {
  const maxCount = Math.max(
    totals.locationSplit.home,
    totals.locationSplit.office,
    totals.locationSplit.customer,
    1
  )

  const workDays = totals.entryCounts.work
  const hasData = workDays > 0

  return (
    <Card>
      <CardHeader>
        <CardTitle role="heading" aria-level={2}>
          Work Locations
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {hasData ? (
          <>
            <div className="space-y-3">
              {LOCATIONS.map(({ key, label, icon: Icon }) => {
                const count = totals.locationSplit[key]
                const pct =
                  workDays > 0 ? Math.round((count / workDays) * 100) : 0
                const widthPct = maxCount > 0 ? (count / maxCount) * 100 : 0

                return (
                  <div key={key} className="space-y-1">
                    <div className="flex items-center justify-between text-sm">
                      <span className="flex items-center gap-1.5 text-muted-foreground">
                        <Icon className="size-3.5" aria-hidden="true" />
                        {label}
                      </span>
                      <span className="font-mono text-xs tabular-nums">
                        {count}{" "}
                        <span className="text-muted-foreground">({pct}%)</span>
                      </span>
                    </div>
                    <div
                      className="h-2 w-full rounded-full bg-muted"
                      aria-hidden="true"
                    >
                      <div
                        className="h-full rounded-full bg-primary/70"
                        style={{
                          width: `${Math.max(widthPct, count > 0 ? 2 : 0)}%`,
                        }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>

            <p className="text-xs leading-snug text-muted-foreground">
              Days may overlap — a single work day can include multiple
              locations. Percentages are relative to {workDays} work days.
            </p>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">No work entries yet</p>
        )}
      </CardContent>
    </Card>
  )
}
