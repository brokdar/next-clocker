import { NextResponse } from "next/server"
import { renderToBuffer } from "@react-pdf/renderer"
import { CalendarRepository } from "@/lib/db/repository"
import { StatisticsService } from "@/lib/services/statistics"
import { getSettings } from "@/lib/actions/settings"
import { getDaysInMonth, shiftDay } from "@/lib/services/display"
import type { CalendarEntryData } from "@/lib/types"
import { MonthlyReportDocument } from "@/lib/pdf/monthly-report"
import logger from "@/lib/logger"

const reportLogger = logger.child({ module: "reports" })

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

type RouteParams = {
  params: Promise<{ year: string; month: string }>
}

export async function GET(_request: Request, { params }: RouteParams) {
  try {
    const { year: yearStr, month: monthStr } = await params
    const year = parseInt(yearStr, 10)
    const month = parseInt(monthStr, 10)

    if (
      isNaN(year) ||
      isNaN(month) ||
      year < 2000 ||
      year > 2100 ||
      month < 1 ||
      month > 12
    ) {
      return NextResponse.json(
        { error: "Invalid year or month" },
        { status: 400 }
      )
    }

    const settingsResult = await getSettings()
    if (!settingsResult.success || !settingsResult.data) {
      return NextResponse.json(
        { error: "Failed to load settings" },
        { status: 500 }
      )
    }
    const settings = settingsResult.data

    const repo = new CalendarRepository()
    const entries = repo.getByMonth(year, month)

    // Build entry map
    const entryMap = new Map<string, CalendarEntryData>()
    for (const entry of entries) {
      entryMap.set(entry.day, entry)
    }

    // Generate all days in the month
    const daysInMonth = getDaysInMonth(year, month)
    const pad = (n: number) => String(n).padStart(2, "0")
    const allDays: CalendarEntryData[] = []
    for (let d = 1; d <= daysInMonth; d++) {
      const day = `${year}-${pad(month)}-${pad(d)}`
      allDays.push(
        entryMap.get(day) ?? {
          day,
          type: "work",
          logs: [],
          note: null,
          acknowledgedViolations: null,
        }
      )
    }

    // Calculate statistics
    const statsService = new StatisticsService(settings)
    const statistics = statsService.calculateStatistics(
      entries,
      // Last day of the previous month, for the 1st's rest-period check
      repo.getByDate(
        shiftDay(`${year}-${String(month).padStart(2, "0")}-01`, -1)
      )
    )

    // Build flextime map
    const flextimeMap: Record<string, number | null> = {}
    for (const day of allDays) {
      const entry = entryMap.get(day.day)
      flextimeMap[day.day] = entry
        ? statsService.calculateFlextime(entry)
        : null
    }

    const buffer = await renderToBuffer(
      <MonthlyReportDocument
        year={year}
        month={month}
        allDays={allDays}
        entryMap={entryMap}
        statistics={statistics}
        flextimeMap={flextimeMap}
      />
    )

    const filename = `${MONTH_NAMES[month - 1]}-${year}.pdf`

    return new Response(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    })
  } catch (error) {
    reportLogger.error({ error }, "Monthly report generation failed")
    return NextResponse.json(
      { error: "PDF generation failed" },
      { status: 500 }
    )
  }
}
