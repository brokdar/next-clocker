"use client"

import { cn } from "@/lib/utils"
import { formatMinutes, getWeekdayName } from "@/lib/services/display"
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "@/components/ui/tooltip"
import type { EntryType } from "@/lib/types"

interface DailyFlex {
  day: string
  value: number
  type?: EntryType
  hasEntry?: boolean
  isWeekend?: boolean
}

const ENTRY_TYPE_BAR_CLASS: Partial<Record<EntryType, string>> = {
  vacation: "bg-entry-vacation-bg",
  holiday: "bg-entry-holiday-bg",
  sick: "bg-entry-sick-bg",
  flextime: "bg-entry-flextime-bg",
}

const ENTRY_TYPE_LABELS: Record<EntryType, string> = {
  work: "Work",
  vacation: "Vacation",
  holiday: "Holiday",
  sick: "Sick",
  flextime: "Flex",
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

export function FlextimeStatus({
  flextimeBalance,
  dailyFlextimes,
}: FlextimeStatusProps) {
  const isPositive = flextimeBalance > 0
  const isNegative = flextimeBalance < 0

  const maxAbs = Math.max(
    60,
    ...dailyFlextimes.map((d) => Math.abs(d.value)),
  )

  return (
    <section
      aria-label="Monthly flextime balance"
      className="rounded-xl border bg-card px-4 py-3 flex items-center gap-6"
    >
      {/* Primary: Large flextime number */}
      <div className="flex flex-col items-start shrink-0">
        <span className="text-[10px] uppercase tracking-widest text-muted-foreground font-medium">
          Flextime
        </span>
        <span
          className={cn(
            "text-2xl font-heading font-bold tabular-nums tracking-tight leading-tight",
            isPositive && "text-success",
            isNegative && "text-error",
            !isPositive && !isNegative && "text-muted-foreground",
          )}
        >
          {isPositive && "+"}
          {formatMinutes(flextimeBalance)}
        </span>
      </div>

      {/* Sparkline: Daily flextime trend */}
      {dailyFlextimes.length > 1 && (
        <div className="flex-1 min-w-0">
          {/* Day labels */}
          <div className="flex gap-0.5 mb-0.5">
            {dailyFlextimes.map((d) => {
              const dayNum = parseInt(d.day.split("-")[2], 10)

              return (
                <div
                  key={d.day}
                  className="flex-1 min-w-[2px] flex justify-center"
                >
                  <span className="text-[8px] font-mono tabular-nums text-muted-foreground/50 leading-none">
                    {dayNum}
                  </span>
                </div>
              )
            })}
          </div>

          {/* Bars */}
          <div className="flex items-end gap-0.5 h-6">
            {dailyFlextimes.map((d) => {
              // Weekend without entry: blank spacer with tint
              if (d.isWeekend && !d.hasEntry) {
                return (
                  <div
                    key={d.day}
                    className="flex-1 min-w-[2px] h-full rounded-sm bg-entry-weekend-bg/30"
                  />
                )
              }

              // Day with 0 flextime: thin line colored by entry type
              if (d.value === 0) {
                const typeClass =
                  d.type && ENTRY_TYPE_BAR_CLASS[d.type]
                const label =
                  d.type && d.type !== "work"
                    ? ENTRY_TYPE_LABELS[d.type]
                    : null
                return (
                  <Tooltip key={d.day}>
                    <TooltipTrigger asChild>
                      <div className="flex-1 min-w-[2px] flex flex-col justify-end h-full cursor-default">
                        <div
                          className={cn(
                            "rounded-sm w-full min-h-[2px]",
                            typeClass ?? "bg-border/60",
                            typeClass ? "h-full" : "h-[2px]",
                          )}
                        />
                      </div>
                    </TooltipTrigger>
                    <TooltipContent side="top" className="text-xs">
                      <span className="font-medium">
                        {formatSparklineDate(d.day)}
                      </span>{" "}
                      {label ? (
                        <span className="text-muted-foreground">
                          {label}
                        </span>
                      ) : (
                        <span className="text-muted-foreground tabular-nums">
                          ±0:00
                        </span>
                      )}
                    </TooltipContent>
                  </Tooltip>
                )
              }

              // Day with non-zero flextime: colored bar
              const heightPct = Math.max(
                10,
                (Math.abs(d.value) / maxAbs) * 100,
              )
              const isBarPositive = d.value > 0
              return (
                <Tooltip key={d.day}>
                  <TooltipTrigger asChild>
                    <div className="flex-1 min-w-[2px] flex flex-col justify-end h-full cursor-default">
                      <div
                        className={cn(
                          "rounded-sm w-full transition-all hover:opacity-80",
                          isBarPositive
                            ? "bg-success-muted"
                            : "bg-error-muted",
                        )}
                        style={{
                          height: `${heightPct}%`,
                          minHeight: "2px",
                        }}
                      />
                    </div>
                  </TooltipTrigger>
                  <TooltipContent side="top" className="text-xs">
                    <span className="font-medium">
                      {formatSparklineDate(d.day)}
                    </span>{" "}
                    <span
                      className={cn(
                        "tabular-nums",
                        isBarPositive ? "text-success" : "text-error",
                      )}
                    >
                      {isBarPositive && "+"}
                      {formatMinutes(d.value)}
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
