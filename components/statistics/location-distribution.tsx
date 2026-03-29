import { cn } from "@/lib/utils"
import type { YearlyStatisticsData } from "@/lib/types"
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from "@/components/ui/card"
import { Home, Building2, Briefcase } from "lucide-react"

interface LocationDistributionProps {
  totals: YearlyStatisticsData["totals"]
}

const LOCATIONS = [
  {
    key: "home" as const,
    label: "Home",
    icon: Home,
    barClass: "bg-entry-work-bg",
  },
  {
    key: "office" as const,
    label: "Office",
    icon: Building2,
    barClass: "bg-entry-vacation-bg",
  },
  {
    key: "customer" as const,
    label: "Customer",
    icon: Briefcase,
    barClass: "bg-entry-holiday-bg",
  },
]

export function LocationDistribution({
  totals,
}: LocationDistributionProps) {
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
        <CardTitle>Work Locations</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {hasData ? (
          <>
            <div className="space-y-3">
              {LOCATIONS.map(({ key, label, icon: Icon, barClass }) => {
                const count = totals.locationSplit[key]
                const pct =
                  workDays > 0
                    ? Math.round((count / workDays) * 100)
                    : 0
                const widthPct =
                  maxCount > 0 ? (count / maxCount) * 100 : 0

                return (
                  <div key={key} className="space-y-1">
                    <div className="flex items-center justify-between text-sm">
                      <span className="flex items-center gap-1.5 text-muted-foreground">
                        <Icon className="size-3.5" />
                        {label}
                      </span>
                      <span className="font-mono tabular-nums text-xs">
                        {count}{" "}
                        <span className="text-muted-foreground/60">
                          ({pct}%)
                        </span>
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-muted/60">
                      <div
                        className={cn(
                          "h-full rounded-full transition-all",
                          barClass
                        )}
                        style={{
                          width: `${Math.max(widthPct, count > 0 ? 2 : 0)}%`,
                        }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>

            <p className="text-[10px] text-muted-foreground/60 italic leading-tight">
              Days may overlap — a single work day can include
              multiple locations. Percentages are relative to{" "}
              {workDays} work days.
            </p>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">
            No work entries yet
          </p>
        )}
      </CardContent>
    </Card>
  )
}
