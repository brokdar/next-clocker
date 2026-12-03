import { formatMinutes } from "@/lib/services/display"
import { Home, Building2, Briefcase, AlertTriangle } from "lucide-react"
import type { TypeCount } from "@/lib/types"
import { cn } from "@/lib/utils"

interface MonthlySummaryProps {
  entryCounts: TypeCount
  totalWorkMinutes: number
  flextimeBalance: number
  locationSplit: { home: number; office: number; customer: number }
  commuteMinutes: number
  workTravelMinutes: number
  violationCount: number
}

interface MetricProps {
  label: string
  value: string
  accent?: "positive" | "negative"
  icon?: React.ReactNode
  size?: "lg" | "sm"
}

function Metric({ label, value, accent, icon, size = "sm" }: MetricProps) {
  return (
    <div className="space-y-0.5 text-center">
      <span className="inline-flex items-center justify-center gap-1 text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
        {icon && <span aria-hidden="true">{icon}</span>}
        {label}
      </span>
      <p
        className={cn(
          "font-heading font-semibold tabular-nums",
          size === "lg" ? "text-lg" : "text-base",
          accent === "positive" && "text-success",
          accent === "negative" && "text-error"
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
  locationSplit,
  commuteMinutes,
  workTravelMinutes,
  violationCount,
}: MonthlySummaryProps) {
  const flextimeAccent =
    flextimeBalance > 0
      ? "positive"
      : flextimeBalance < 0
        ? "negative"
        : undefined

  return (
    <section
      aria-label="Monthly summary"
      className="space-y-4 rounded-xl border bg-card p-4"
    >
      <h2 className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
        Monthly Summary
      </h2>

      {/* Primary metrics */}
      <div className="grid grid-cols-3 gap-x-6 gap-y-3">
        <Metric
          label="Net Flextime"
          value={`${flextimeBalance > 0 ? "+" : ""}${formatMinutes(flextimeBalance)}`}
          accent={flextimeAccent}
          size="lg"
        />
        <Metric
          label="Total Work Hours"
          value={formatMinutes(totalWorkMinutes)}
          size="lg"
        />
        <Metric label="Work Days" value={`${entryCounts.work}`} size="lg" />
      </div>

      {/* Separator */}
      <div className="border-t border-border/50" />

      {/* Secondary metrics */}
      <div className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
        <Metric
          label="Home Office"
          value={String(locationSplit.home)}
          icon={<Home className="size-3" />}
        />
        <Metric
          label="Office"
          value={String(locationSplit.office)}
          icon={<Building2 className="size-3" />}
        />
        <Metric
          label="Customer"
          value={String(locationSplit.customer)}
          icon={<Briefcase className="size-3" />}
        />
        <Metric label="Commute" value={formatMinutes(commuteMinutes)} />
      </div>

      <div className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
        <Metric label="Vacation" value={String(entryCounts.vacation)} />
        <Metric label="Sick" value={String(entryCounts.sick)} />
        <Metric label="Flex Days" value={String(entryCounts.flexDays)} />
        {violationCount > 0 && (
          <Metric
            label="Violations"
            value={String(violationCount)}
            accent="negative"
            icon={<AlertTriangle className="size-3" />}
          />
        )}
      </div>
    </section>
  )
}
