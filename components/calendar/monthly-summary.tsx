import { formatMinutes } from "@/lib/services/display"
import type { TypeCount } from "@/lib/types"
import { cn } from "@/lib/utils"

interface MonthlySummaryProps {
  entryCounts: TypeCount
  totalWorkMinutes: number
  flextimeBalance: number
}

interface SummaryItemProps {
  label: string
  value: string
  accent?: "positive" | "negative"
}

function SummaryItem({ label, value, accent }: SummaryItemProps) {
  return (
    <div className="space-y-0.5">
      <span className="text-xs text-muted-foreground">{label}</span>
      <p
        className={cn(
          "text-lg font-heading font-semibold tabular-nums",
          accent === "positive" && "text-emerald-600 dark:text-emerald-400",
          accent === "negative" && "text-red-600 dark:text-red-400"
        )}
      >
        {value}
      </p>
    </div>
  )
}

export function MonthlySummary({
  entryCounts,
  totalWorkMinutes,
  flextimeBalance,
}: MonthlySummaryProps) {
  const flextimeAccent =
    flextimeBalance > 0 ? "positive" : flextimeBalance < 0 ? "negative" : undefined

  return (
    <section aria-label="Monthly summary" className="rounded-lg border bg-card p-4 space-y-4">
      <h2 className="text-sm font-medium">Monthly Summary</h2>
      <div className="grid grid-cols-3 gap-x-6 gap-y-3">
        {/* Row 1 */}
        <SummaryItem
          label="Work Days (Travel Days)"
          value={`${entryCounts.work} (${entryCounts.travel})`}
        />
        <SummaryItem
          label="Total Work Hours"
          value={formatMinutes(totalWorkMinutes)}
        />
        <SummaryItem
          label="Net Flextime"
          value={formatMinutes(flextimeBalance)}
          accent={flextimeAccent}
        />
        {/* Row 2 */}
        <SummaryItem label="Vacation Days" value={String(entryCounts.vacation)} />
        <SummaryItem label="Flex Days" value={String(entryCounts.flexDays)} />
        <SummaryItem label="Sick Days" value={String(entryCounts.sick)} />
      </div>
    </section>
  )
}
