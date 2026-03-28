"use client"

import { cn } from "@/lib/utils"
import { formatMinutes, getWeekdayName } from "@/lib/services/display"
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip"

interface DailyFlex {
  day: string
  value: number
}

interface FlextimeStatusProps {
  flextimeBalance: number
  dailyFlextimes: DailyFlex[]
}

function formatSparklineDate(day: string): string {
  const weekday = getWeekdayName(day).slice(0, 3)
  const d = parseInt(day.split("-")[2], 10)
  return `${weekday} ${d}`
}

export function FlextimeStatus({ flextimeBalance, dailyFlextimes }: FlextimeStatusProps) {
  const isPositive = flextimeBalance > 0
  const isNegative = flextimeBalance < 0

  const sparkData = dailyFlextimes.filter((d) => d.value !== 0)
  const maxAbs = Math.max(60, ...sparkData.map((d) => Math.abs(d.value)))

  return (
    <section
      aria-label="Monthly flextime balance"
      className="rounded-xl border bg-card p-4 flex items-center gap-6"
    >
      {/* Primary: Large flextime number */}
      <div className="flex flex-col items-start shrink-0">
        <span className="text-[10px] uppercase tracking-widest text-muted-foreground font-medium">
          Flextime
        </span>
        <span
          className={cn(
            "text-3xl font-heading font-bold tabular-nums tracking-tight leading-tight",
            isPositive && "text-success",
            isNegative && "text-error",
            !isPositive && !isNegative && "text-muted-foreground"
          )}
        >
          {isPositive && "+"}
          {formatMinutes(flextimeBalance)}
        </span>
      </div>

      {/* Sparkline: Daily flextime trend with tooltips */}
      {sparkData.length > 1 && (
        <div className="flex-1 min-w-0 hidden sm:block">
          <div className="flex items-end gap-px h-8">
            {dailyFlextimes.map((d) => {
              if (d.value === 0) {
                return (
                  <div
                    key={d.day}
                    className="flex-1 min-w-[2px] max-w-[12px]"
                  />
                )
              }
              const heightPct = Math.max(10, (Math.abs(d.value) / maxAbs) * 100)
              const isBarPositive = d.value > 0
              return (
                <Tooltip key={d.day}>
                  <TooltipTrigger asChild>
                    <div className="flex-1 min-w-[2px] max-w-[12px] flex flex-col justify-end h-full cursor-default">
                      <div
                        className={cn(
                          "rounded-sm w-full transition-all hover:opacity-80",
                          isBarPositive
                            ? "bg-success-muted"
                            : "bg-error-muted"
                        )}
                        style={{ height: `${heightPct}%`, minHeight: "2px" }}
                      />
                    </div>
                  </TooltipTrigger>
                  <TooltipContent side="top" className="text-xs">
                    <span className="font-medium">{formatSparklineDate(d.day)}</span>
                    {" "}
                    <span className={cn(
                      "tabular-nums",
                      isBarPositive ? "text-success" : "text-error"
                    )}>
                      {isBarPositive && "+"}{formatMinutes(d.value)}
                    </span>
                  </TooltipContent>
                </Tooltip>
              )
            })}
          </div>
        </div>
      )}
    </section>
  )
}
