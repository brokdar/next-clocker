import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { CalendarRepository } from "@/lib/db/repository"
import { StatisticsService } from "@/lib/services/statistics"
import { getSettings } from "@/lib/actions/settings"
import { insertMissingHolidays } from "@/lib/db/holiday-sync"
import { getDaysInMonth, isWeekend, shiftDay } from "@/lib/services/display"
import type { CalendarEntryData } from "@/lib/types"
import { FlextimeStatus } from "@/components/calendar/flextime-status"
import { ComplianceBanner } from "@/components/calendar/compliance-banner"
import { CalendarTable } from "@/components/calendar/calendar-table"
import { MonthlySummary } from "@/components/calendar/monthly-summary"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ year: string; month: string }>
}): Promise<Metadata> {
  const { year, month } = await params
  const monthNames = [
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
  const monthName = monthNames[parseInt(month) - 1] || month
  return { title: `${monthName} ${year} — Clocker` }
}

interface PageProps {
  params: Promise<{ year: string; month: string }>
}

export default async function CalendarMonthPage({ params }: PageProps) {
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
    notFound()
  }

  // Load settings and repository
  const settingsResult = await getSettings()
  const settings = settingsResult.data!

  const repo = new CalendarRepository()

  // Auto-load holidays for current/next year if not yet present
  const now = new Date()
  const currentYear = now.getFullYear()
  for (const targetYear of [currentYear, currentYear + 1]) {
    const yearEntries = repo.getByYear(targetYear)
    const hasHolidays = yearEntries.some((e) => e.type === "holiday")
    if (!hasHolidays) {
      // Direct insert, not the server action: revalidatePath is not allowed
      // during render, and this render already reads the fresh data below.
      insertMissingHolidays(repo, targetYear, settings.holidayState)
    }
  }

  // Load entries for the month
  const entries = repo.getByMonth(year, month)

  // Build a map of day → entry for O(1) lookups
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

  // Calculate statistics and compliance using only entries that exist
  const statsService = new StatisticsService(settings)
  const statistics = statsService.calculateStatistics(
    entries,
    // Last day of the previous month, for the 1st's rest-period check
    repo.getByDate(shiftDay(`${year}-${String(month).padStart(2, "0")}-01`, -1))
  )

  // Build flextime map for all days
  const flextimeMap: Record<string, number | null> = {}
  for (const day of allDays) {
    const entry = entryMap.get(day.day)
    flextimeMap[day.day] = entry ? statsService.calculateFlextime(entry) : null
  }

  // Build daily flextime array for sparkline
  const dailyFlextimes = allDays.map((d) => ({
    day: d.day,
    value: flextimeMap[d.day] ?? 0,
    type: d.type,
    hasEntry: entryMap.has(d.day),
    isWeekend: isWeekend(d.day),
  }))

  // Location split and travel metrics
  const locationSplit = statsService.calculateLocationSplit(entries)
  const { commuteMinutes } = statsService.calculateTravelMinutes(entries)

  // Today's date string for highlighting: local calendar date, matching the
  // header's "Today" link (toISOString() would give the UTC date)
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`

  return (
    <div className="space-y-4">
      <FlextimeStatus
        flextimeBalance={statistics.flextimeBalance}
        dailyFlextimes={dailyFlextimes}
      />

      {statistics.complianceViolations.length > 0 && (
        <ComplianceBanner violations={statistics.complianceViolations} />
      )}

      <CalendarTable
        entries={allDays}
        year={year}
        month={month}
        today={today}
        flextimeMap={flextimeMap}
        violationDays={statistics.complianceViolations.map((v) => v.day)}
        defaultPauseMinutes={settings.defaultPauseMinutes}
      />

      <MonthlySummary
        entryCounts={statistics.entryCounts}
        totalWorkMinutes={statistics.totalWorkMinutes}
        flextimeBalance={statistics.flextimeBalance}
        locationSplit={locationSplit}
        commuteMinutes={commuteMinutes}
        violationCount={statistics.complianceViolations.length}
      />
    </div>
  )
}
