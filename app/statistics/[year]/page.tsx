import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { CalendarRepository } from "@/lib/db/repository"
import { StatisticsService } from "@/lib/services/statistics"
import { getSettings } from "@/lib/actions/settings"
import { getDaysInMonth, isWeekend } from "@/lib/services/display"
import type { CalendarEntryData, EntryType } from "@/lib/types"
import { ComplianceBanner } from "@/components/calendar/compliance-banner"
import { YearNavigation } from "@/components/statistics/year-navigation"
import { MonthMiniCalendar } from "@/components/statistics/month-mini-calendar"
import { StatsSummary } from "@/components/statistics/stats-summary"
import { Legend } from "@/components/statistics/legend"

export async function generateMetadata({ params }: { params: Promise<{ year: string }> }): Promise<Metadata> {
  const { year } = await params
  return { title: `Statistics ${year} — Clocker` }
}

interface PageProps {
  params: Promise<{ year: string }>
}

export interface MonthDayData {
  day: number
  type: EntryType | null
  isWeekend: boolean
}

export default async function StatisticsYearPage({ params }: PageProps) {
  const { year: yearStr } = await params
  const year = parseInt(yearStr, 10)

  if (isNaN(year) || year < 2000 || year > 2100) {
    notFound()
  }

  const settingsResult = await getSettings()
  const settings = settingsResult.data!

  const repo = new CalendarRepository()
  const entries = repo.getByYear(year)

  // Build entry map for O(1) lookups
  const entryMap = new Map<string, CalendarEntryData>()
  for (const entry of entries) {
    entryMap.set(entry.day, entry)
  }

  const statsService = new StatisticsService(settings)
  const statistics = statsService.calculateStatistics(entries)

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

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-6xl px-4 py-6 space-y-6">
        <YearNavigation year={year} />

        {statistics.complianceViolations.length > 0 && (
          <ComplianceBanner violations={statistics.complianceViolations} />
        )}

        <Legend />

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {monthsData.map((days, i) => (
            <MonthMiniCalendar
              key={i}
              year={year}
              month={i + 1}
              days={days}
            />
          ))}
        </div>

        <StatsSummary statistics={statistics} />
      </div>
    </div>
  )
}
