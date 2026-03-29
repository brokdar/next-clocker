import { cn } from "@/lib/utils"
import { formatMinutes } from "@/lib/services/display"
import type { MonthlyStatistics } from "@/lib/types"
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from "@/components/ui/card"
import { TooltipBar } from "./tooltip-bar"

const MONTH_LABELS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
]

interface FlextimeChartProps {
  months: MonthlyStatistics[]
  cumulativeFlextime: number[]
}

export function FlextimeChart({
  months,
  cumulativeFlextime,
}: FlextimeChartProps) {
  const finalBalance = cumulativeFlextime[11] ?? 0
  const isPositive = finalBalance > 0
  const isNegative = finalBalance < 0

  const maxAbs = Math.max(60, ...cumulativeFlextime.map(Math.abs))

  // Check if there's any data at all
  const hasData = months.some(
    (m) => m.entryCounts.work > 0 || m.entryCounts.flexDays > 0
  )

  return (
    <Card>
      <CardHeader>
        <CardTitle>Flextime Trend</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Cumulative bar chart */}
        <div className="relative h-28">
          {/* Center baseline */}
          <div className="absolute inset-x-0 top-1/2 border-t border-border/60" />

          {/* Zero label */}
          <span className="absolute -left-0.5 top-1/2 -translate-y-1/2 text-[9px] font-mono text-muted-foreground/40">
            0
          </span>

          {/* Bars */}
          <div className="grid grid-cols-12 gap-1 h-full pl-3">
            {cumulativeFlextime.map((value, i) => {
              const heightPct =
                maxAbs > 0 ? (Math.abs(value) / maxAbs) * 48 : 0
              const barIsPositive = value >= 0
              const monthHasData =
                months[i].entryCounts.work > 0 ||
                months[i].entryCounts.flexDays > 0

              return (
                <TooltipBar
                  key={i}
                  content={
                    <span>
                      <span className="font-medium">
                        {MONTH_LABELS[i]}
                      </span>{" "}
                      <span
                        className={cn(
                          "tabular-nums",
                          value > 0 && "text-success",
                          value < 0 && "text-error"
                        )}
                      >
                        {value > 0 && "+"}
                        {formatMinutes(value)}
                      </span>
                      {months[i].flextimeBalance !== 0 && (
                        <span className="text-muted-foreground">
                          {" "}
                          ({months[i].flextimeBalance > 0 && "+"}
                          {formatMinutes(months[i].flextimeBalance)})
                        </span>
                      )}
                    </span>
                  }
                >
                  <div className="h-full w-full flex flex-col relative cursor-default">
                    {/* Positive half (top) */}
                    <div className="flex-1 flex items-end justify-center">
                      {barIsPositive && monthHasData && (
                        <div
                          className="w-full rounded-t-sm bg-success-muted transition-all hover:opacity-80"
                          style={{
                            height: `${Math.max(heightPct, 4)}%`,
                          }}
                        />
                      )}
                    </div>
                    {/* Negative half (bottom) */}
                    <div className="flex-1 flex items-start justify-center">
                      {!barIsPositive && monthHasData && (
                        <div
                          className="w-full rounded-b-sm bg-error-muted transition-all hover:opacity-80"
                          style={{
                            height: `${Math.max(heightPct, 4)}%`,
                          }}
                        />
                      )}
                    </div>
                  </div>
                </TooltipBar>
              )
            })}
          </div>
        </div>

        {/* Month labels — same grid ensures alignment */}
        <div className="grid grid-cols-12 gap-1 pl-3">
          {MONTH_LABELS.map((label) => (
            <div
              key={label}
              className="text-center text-[9px] font-mono text-muted-foreground/60"
            >
              {label.charAt(0)}
            </div>
          ))}
        </div>

        {/* Final balance */}
        {hasData && (
          <div className="flex items-baseline gap-2 pt-1 border-t border-border/40">
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">
              Year Balance
            </span>
            <span
              className={cn(
                "text-lg font-heading font-bold tabular-nums tracking-tight",
                isPositive && "text-success",
                isNegative && "text-error",
                !isPositive && !isNegative && "text-muted-foreground"
              )}
            >
              {isPositive && "+"}
              {formatMinutes(finalBalance)}
            </span>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
