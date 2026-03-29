"use client"

import { formatMinutes } from "@/lib/services/display"
import type { MonthlyStatistics, YearlyStatisticsData } from "@/lib/types"
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from "@/components/ui/card"
import { TooltipBar } from "@/components/statistics/tooltip-bar"

const MONTH_LABELS_SHORT = [
  "J",
  "F",
  "M",
  "A",
  "M",
  "J",
  "J",
  "A",
  "S",
  "O",
  "N",
  "D",
]

const MONTH_LABELS_FULL = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
]

interface TravelSummaryProps {
  months: MonthlyStatistics[]
  totals: YearlyStatisticsData["totals"]
}

interface MetricProps {
  label: string
  value: string
  subtitle: string
}

function Metric({ label, value, subtitle }: MetricProps) {
  return (
    <div className="space-y-0.5 text-center">
      <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">
        {label}
      </span>
      <p className="text-lg font-heading font-semibold tabular-nums">
        {value}
      </p>
      <span className="text-[10px] text-muted-foreground/60">
        {subtitle}
      </span>
    </div>
  )
}

export function TravelSummary({
  months,
  totals,
}: TravelSummaryProps) {
  const hasTravel =
    totals.commuteMinutes > 0 || totals.workTravelMinutes > 0

  const maxMonthlyTravel = Math.max(
    1,
    ...months.map((m) =>
      Math.max(m.commuteMinutes, m.workTravelMinutes)
    )
  )

  return (
    <Card>
      <CardHeader>
        <CardTitle>Travel</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {hasTravel ? (
          <>
            {/* Primary metrics */}
            <div className="grid grid-cols-2 gap-6">
              <Metric
                label="Commute"
                value={formatMinutes(totals.commuteMinutes) || "0:00"}
                subtitle={`${totals.commuteTripCount} trip${totals.commuteTripCount !== 1 ? "s" : ""}`}
              />
              <Metric
                label="Work Travel"
                value={
                  formatMinutes(totals.workTravelMinutes) || "0:00"
                }
                subtitle={`${totals.workTravelTripCount} trip${totals.workTravelTripCount !== 1 ? "s" : ""}`}
              />
            </div>

            {/* Separator */}
            <div className="border-t border-border/40" />

            {/* Monthly dual bar chart */}
            <div>
              <div className="grid grid-cols-12">
                {months.map((m, i) => {
                  const BAR_H = 96
                  const commuteH = Math.round(
                    (m.commuteMinutes / maxMonthlyTravel) * BAR_H
                  )
                  const workTravelH = Math.round(
                    (m.workTravelMinutes / maxMonthlyTravel) * BAR_H
                  )
                  const hasData =
                    m.commuteMinutes > 0 ||
                    m.workTravelMinutes > 0

                  const column = (
                    <div
                      key={i}
                      className="flex flex-col items-center"
                    >
                      <div
                        className="flex items-end justify-center gap-0.5"
                        style={{ height: BAR_H }}
                      >
                        {commuteH > 0 && (
                          <div
                            className="w-3 rounded-t-sm bg-chart-2 transition-all hover:opacity-80"
                            style={{
                              height: Math.max(commuteH, 4),
                            }}
                          />
                        )}
                        {workTravelH > 0 && (
                          <div
                            className="w-3 rounded-t-sm bg-primary transition-all hover:opacity-80"
                            style={{
                              height: Math.max(workTravelH, 4),
                            }}
                          />
                        )}
                      </div>
                      <span className="mt-1 text-[9px] font-mono text-muted-foreground/60">
                        {MONTH_LABELS_SHORT[i]}
                      </span>
                    </div>
                  )

                  if (!hasData) return column

                  return (
                    <TooltipBar
                      key={i}
                      content={
                        <div className="space-y-1.5">
                          <p className="font-medium">
                            {MONTH_LABELS_FULL[i]}
                          </p>
                          {m.commuteMinutes > 0 && (
                            <div className="flex items-center gap-2">
                              <span className="size-2 rounded-sm bg-chart-2 shrink-0" />
                              <span className="text-background/60">
                                Commute
                              </span>
                              <span className="ml-auto tabular-nums font-medium">
                                {formatMinutes(
                                  m.commuteMinutes
                                )}
                              </span>
                              <span className="text-background/40">
                                {m.commuteTripCount}{" "}
                                {m.commuteTripCount === 1
                                  ? "trip"
                                  : "trips"}
                              </span>
                            </div>
                          )}
                          {m.workTravelMinutes > 0 && (
                            <div className="flex items-center gap-2">
                              <span className="size-2 rounded-sm bg-primary shrink-0" />
                              <span className="text-background/60">
                                Work Travel
                              </span>
                              <span className="ml-auto tabular-nums font-medium">
                                {formatMinutes(
                                  m.workTravelMinutes
                                )}
                              </span>
                              <span className="text-background/40">
                                {m.workTravelTripCount}{" "}
                                {m.workTravelTripCount === 1
                                  ? "trip"
                                  : "trips"}
                              </span>
                            </div>
                          )}
                        </div>
                      }
                    >
                      {column}
                    </TooltipBar>
                  )
                })}
              </div>

              {/* Legend */}
              <div className="flex items-center justify-center gap-4 pt-1">
                <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                  <span className="size-2 rounded-sm bg-chart-2" />
                  Commute
                </div>
                <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                  <span className="size-2 rounded-sm bg-primary" />
                  Work Travel
                </div>
              </div>
            </div>

            <p className="text-[10px] text-muted-foreground/60 italic leading-tight">
              A single day can include both commute and work travel.
            </p>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">
            No travel logged yet
          </p>
        )}
      </CardContent>
    </Card>
  )
}
