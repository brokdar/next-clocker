import { NextResponse } from "next/server"
import { renderToBuffer } from "@react-pdf/renderer"
import { CalendarRepository } from "@/lib/db/repository"
import { StatisticsService } from "@/lib/services/statistics"
import { getSettings } from "@/lib/actions/settings"
import { getDaysInMonth, isWeekend } from "@/lib/services/display"
import type { CalendarEntryData } from "@/lib/types"
import {
  YearlyReportDocument,
  type MonthDayData,
} from "@/lib/pdf/yearly-report"
import logger from "@/lib/logger"

const reportLogger = logger.child({ module: "reports" })

type RouteParams = { params: Promise<{ year: string }> }

export async function GET(_request: Request, { params }: RouteParams) {
  try {
    const { year: yearStr } = await params
    const year = parseInt(yearStr, 10)

    if (isNaN(year) || year < 2000 || year > 2100) {
      return NextResponse.json({ error: "Invalid year" }, { status: 400 })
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
    const entries = repo.getByYear(year)

    // Build entry map
    const entryMap = new Map<string, CalendarEntryData>()
    for (const entry of entries) {
      entryMap.set(entry.day, entry)
    }

    const statsService = new StatisticsService(settings)
    const yearlyData = statsService.calculateYearlyBreakdown(entries)

    // Build 12-month mini calendar data
    const pad = (n: number) => String(n).padStart(2, "0")
    const monthsData: MonthDayData[][] = []

    for (let month = 1; month <= 12; month++) {
      const daysInMonth = getDaysInMonth(year, month)
      const days: MonthDayData[] = []

      for (let d = 1; d <= daysInMonth; d++) {
        const dateStr = `${year}-${pad(month)}-${pad(d)}`
        const entry = entryMap.get(dateStr)
        days.push({
          day: d,
          type: entry?.type ?? null,
          isWeekend: isWeekend(dateStr),
        })
      }

      monthsData.push(days)
    }

    const buffer = await renderToBuffer(
      <YearlyReportDocument
        year={year}
        monthsData={monthsData}
        yearlyData={yearlyData}
      />
    )

    const filename = `${year}-Report.pdf`

    return new Response(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    })
  } catch (error) {
    reportLogger.error({ error }, "Yearly report generation failed")
    return NextResponse.json(
      { error: "PDF generation failed" },
      { status: 500 }
    )
  }
}
