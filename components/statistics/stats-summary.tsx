import { cn } from "@/lib/utils"
import { formatMinutes } from "@/lib/services/display"
import type { Statistics } from "@/lib/types"
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"

interface StatsSummaryProps {
  statistics: Statistics
}

interface StatRowProps {
  label: string
  value: string | number
  valueClassName?: string
}

function StatRow({ label, value, valueClassName }: StatRowProps) {
  return (
    <div className="flex items-center justify-between py-1.5">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className={cn("text-sm font-medium tabular-nums", valueClassName)}>
        {value}
      </span>
    </div>
  )
}

export function StatsSummary({ statistics }: StatsSummaryProps) {
  const { entryCounts, totalWorkMinutes, flextimeBalance } = statistics
  const isPositiveFlex = flextimeBalance >= 0

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {/* Day Counts — matches source: combined "Work Days (Travel Days)" */}
      <Card>
        <CardHeader>
          <CardTitle>Day Counts</CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-border/50">
          <StatRow
            label="Work Days (Travel Days)"
            value={`${entryCounts.work} (${entryCounts.travel})`}
          />
          <StatRow label="Vacation Days" value={entryCounts.vacation} />
          <StatRow label="Holiday Days" value={entryCounts.holiday} />
          <StatRow label="Sick Days" value={entryCounts.sick} />
          <StatRow label="Flex Days" value={entryCounts.flexDays} />
        </CardContent>
      </Card>

      {/* Work Hours */}
      <Card>
        <CardHeader>
          <CardTitle>Work Hours</CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-border/50">
          <StatRow
            label="Total Hours"
            value={formatMinutes(totalWorkMinutes)}
          />
          <StatRow
            label="Flex-time Balance"
            value={formatMinutes(flextimeBalance)}
            valueClassName={
              isPositiveFlex ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"
            }
          />
        </CardContent>
      </Card>
    </div>
  )
}
