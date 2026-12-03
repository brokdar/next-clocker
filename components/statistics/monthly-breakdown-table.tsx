import Link from "next/link"
import { cn } from "@/lib/utils"
import { formatMinutes } from "@/lib/services/display"
import type { MonthlyStatistics, YearlyStatisticsData } from "@/lib/types"
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

const MONTH_NAMES = [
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

interface MonthlyBreakdownTableProps {
  year: number
  months: MonthlyStatistics[]
  totals: YearlyStatisticsData["totals"]
}

function displayCount(n: number) {
  return n === 0 ? (
    <span className="text-muted-foreground" aria-label="none">
      &ndash;
    </span>
  ) : (
    String(n)
  )
}

function FlexCell({ value }: { value: number }) {
  const isPositive = value > 0
  const isNegative = value < 0

  if (value === 0) {
    return (
      <span className="text-muted-foreground" aria-label="none">
        &ndash;
      </span>
    )
  }

  return (
    <span
      className={cn(isPositive && "text-success", isNegative && "text-error")}
    >
      {isPositive && "+"}
      {formatMinutes(value)}
    </span>
  )
}

export function MonthlyBreakdownTable({
  year,
  months,
  totals,
}: MonthlyBreakdownTableProps) {
  const cellClass = "text-right font-mono tabular-nums text-sm"

  return (
    <Card>
      <CardHeader>
        <CardTitle role="heading" aria-level={2}>
          Monthly Breakdown
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Table>
          <TableCaption>
            * Location columns may overlap — a single work day can include
            multiple locations.
          </TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[100px]">Month</TableHead>
              <TableHead className="text-right">Work</TableHead>
              <TableHead className="text-right">Vacation</TableHead>
              <TableHead className="text-right">Sick</TableHead>
              <TableHead className="text-right">Holiday</TableHead>
              <TableHead className="text-right">Flex</TableHead>
              <TableHead className="text-right">
                Home<span className="text-muted-foreground">*</span>
              </TableHead>
              <TableHead className="text-right">
                Office<span className="text-muted-foreground">*</span>
              </TableHead>
              <TableHead className="text-right">
                Customer<span className="text-muted-foreground">*</span>
              </TableHead>
              <TableHead className="text-right">Flextime</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {months.map((m, i) => {
              const hasEntries =
                m.entryCounts.work > 0 ||
                m.entryCounts.vacation > 0 ||
                m.entryCounts.holiday > 0 ||
                m.entryCounts.sick > 0 ||
                m.entryCounts.flexDays > 0

              return (
                <TableRow
                  key={m.month}
                  className={cn(!hasEntries && "text-muted-foreground")}
                >
                  <TableCell className="font-medium">
                    <Link
                      href={`/calendar/${year}/${m.month}`}
                      className="text-link underline-offset-3 hover:underline"
                    >
                      {MONTH_NAMES[i].slice(0, 3)}
                    </Link>
                  </TableCell>
                  <TableCell className={cellClass}>
                    {displayCount(m.entryCounts.work)}
                  </TableCell>
                  <TableCell className={cellClass}>
                    {displayCount(m.entryCounts.vacation)}
                  </TableCell>
                  <TableCell className={cellClass}>
                    {displayCount(m.entryCounts.sick)}
                  </TableCell>
                  <TableCell className={cellClass}>
                    {displayCount(m.entryCounts.holiday)}
                  </TableCell>
                  <TableCell className={cellClass}>
                    {displayCount(m.entryCounts.flexDays)}
                  </TableCell>
                  <TableCell className={cellClass}>
                    {displayCount(m.locationSplit.home)}
                  </TableCell>
                  <TableCell className={cellClass}>
                    {displayCount(m.locationSplit.office)}
                  </TableCell>
                  <TableCell className={cellClass}>
                    {displayCount(m.locationSplit.customer)}
                  </TableCell>
                  <TableCell className={cn(cellClass)}>
                    <FlexCell value={m.flextimeBalance} />
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
          <TableFooter>
            <TableRow className="font-semibold">
              <TableCell>Total</TableCell>
              <TableCell className={cellClass}>
                {totals.entryCounts.work}
              </TableCell>
              <TableCell className={cellClass}>
                {totals.entryCounts.vacation}
              </TableCell>
              <TableCell className={cellClass}>
                {totals.entryCounts.sick}
              </TableCell>
              <TableCell className={cellClass}>
                {totals.entryCounts.holiday}
              </TableCell>
              <TableCell className={cellClass}>
                {totals.entryCounts.flexDays}
              </TableCell>
              <TableCell className={cellClass}>
                {totals.locationSplit.home}
              </TableCell>
              <TableCell className={cellClass}>
                {totals.locationSplit.office}
              </TableCell>
              <TableCell className={cellClass}>
                {totals.locationSplit.customer}
              </TableCell>
              <TableCell className={cellClass}>
                <FlexCell value={totals.flextimeBalance} />
              </TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </CardContent>
    </Card>
  )
}
