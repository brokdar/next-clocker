"use client"

import { formatMinutes } from "@/lib/services/display"
import type { MonthlyStatistics, YearlyStatisticsData } from "@/lib/types"
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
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
      <span className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
        {label}
      </span>
      <p className="font-heading text-lg font-semibold tabular-nums">{value}</p>
      <span className="text-xs text-muted-foreground">{subtitle}</span>
    </div>
  )
}

export function TravelSummary({ months, totals }: TravelSummaryProps) {
  const hasTravel = totals.commuteMinutes > 0 || totals.workTravelMinutes > 0

  const maxMonthlyTravel = Math.max(
    1,
    ...months.map((m) => Math.max(m.commuteMinutes, m.workTravelMinutes))
  )

  return (
    <Card>
      <CardHeader>
        <CardTitle role="heading" aria-level={2}>
          Travel
        </CardTitle>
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
                value={formatMinutes(totals.workTravelMinutes) || "0:00"}
                subtitle={`${totals.workTravelTripCount} trip${totals.workTravelTripCount !== 1 ? "s" : ""}`}
              />
            </div>

            {/* Separator */}
            <div className="border-t border-border/40" />

            {/* Monthly dual bar chart */}
            <div>
              <div
                className="grid grid-cols-12"
                role="img"
                aria-label={`Travel by month: ${months
                  .map((m, i) =>
                    m.commuteMinutes > 0 || m.workTravelMinutes > 0
                      ? `${MONTH_LABELS_FULL[i]} commute ${formatMinutes(m.commuteMinutes)}, work travel ${formatMinutes(m.workTravelMinutes)}`
                      : null
                  )
                  .filter(Boolean)
                  .join("; ")}`}
              >
                {months.map((m, i) => {
                  const BAR_H = 96
                  const commuteH = Math.round(
                    (m.commuteMinutes / maxMonthlyTravel) * BAR_H
                  )
                  const workTravelH = Math.round(
                    (m.workTravelMinutes / maxMonthlyTravel) * BAR_H
                  )
                  const hasData =
                    m.commuteMinutes > 0 || m.workTravelMinutes > 0

                  const column = (
                    <div key={i} className="flex flex-col items-center">
                      <div
                        className="flex items-end justify-center gap-0.5"
                        style={{ height: BAR_H }}
                      >
                        {commuteH > 0 && (
                          <div
                            className="w-3 rounded-t-sm bg-chart-2 transition-opacity hover:opacity-80"
                            style={{
                              height: Math.max(commuteH, 4),
                            }}
                          />
                        )}
                        {workTravelH > 0 && (
                          <div
                            className="w-3 rounded-t-sm bg-chart-1 transition-opacity hover:opacity-80"
                            style={{
                              height: Math.max(workTravelH, 4),
                            }}
                          />
                        )}
                      </div>
                      <span className="mt-1 font-mono text-[11px] text-muted-foreground">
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
                          <p className="font-medium">{MONTH_LABELS_FULL[i]}</p>
                          {m.commuteMinutes > 0 && (
                            <div className="flex items-center gap-2">
                              <span className="size-2 shrink-0 rounded-sm bg-chart-2" />
                              <span className="text-background/80">
                                Commute
                              </span>
                              <span className="ml-auto font-medium tabular-nums">
                                {formatMinutes(m.commuteMinutes)}
                              </span>
                              <span className="text-background/70">
                                {m.commuteTripCount}{" "}
                                {m.commuteTripCount === 1 ? "trip" : "trips"}
                              </span>
                            </div>
                          )}
                          {m.workTravelMinutes > 0 && (
                            <div className="flex items-center gap-2">
                              <span className="size-2 shrink-0 rounded-sm bg-chart-1" />
                              <span className="text-background/80">
                                Work Travel
                              </span>
                              <span className="ml-auto font-medium tabular-nums">
                                {formatMinutes(m.workTravelMinutes)}
                              </span>
                              <span className="text-background/70">
                                {m.workTravelTripCount}{" "}
                                {m.workTravelTripCount === 1 ? "trip" : "trips"}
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
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <span className="size-2 rounded-sm bg-chart-2" />
                  Commute
                </div>
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <span className="size-2 rounded-sm bg-chart-1" />
                  Work Travel
                </div>
              </div>
            </div>

            {/* Monthly figures without hover: touch users can't reach the tooltips */}
            <details className="group text-sm">
              <summary className="cursor-pointer text-xs font-medium text-muted-foreground select-none hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                Monthly figures
              </summary>
              <table className="mt-2 w-full font-mono text-xs tabular-nums">
                <thead>
                  <tr className="text-muted-foreground">
                    <th
                      scope="col"
                      className="py-1 text-left font-sans font-medium"
                    >
                      Month
                    </th>
                    <th
                      scope="col"
                      className="py-1 text-right font-sans font-medium"
                    >
                      Commute
                    </th>
                    <th
                      scope="col"
                      className="py-1 text-right font-sans font-medium"
                    >
                      Work travel
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {months.map((m, i) =>
                    m.commuteMinutes > 0 || m.workTravelMinutes > 0 ? (
                      <tr key={i} className="border-t border-border/50">
                        <th
                          scope="row"
                          className="py-1 text-left font-sans font-normal"
                        >
                          {MONTH_LABELS_FULL[i]}
                        </th>
                        <td className="py-1 text-right">
                          {formatMinutes(m.commuteMinutes)}
                          <span className="text-muted-foreground">
                            {" "}
                            ({m.commuteTripCount})
                          </span>
                        </td>
                        <td className="py-1 text-right">
                          {formatMinutes(m.workTravelMinutes)}
                          <span className="text-muted-foreground">
                            {" "}
                            ({m.workTravelTripCount})
                          </span>
                        </td>
                      </tr>
                    ) : null
                  )}
                </tbody>
              </table>
              <p className="mt-1 text-xs text-muted-foreground">
                Trip counts in parentheses.
              </p>
            </details>

            <p className="text-xs leading-snug text-muted-foreground">
              A single day can include both commute and work travel.
            </p>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">No travel logged yet</p>
        )}
      </CardContent>
    </Card>
  )
}
