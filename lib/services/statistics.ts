import type {
  CalendarEntryData,
  ComplianceViolation,
  MonthlyStatistics,
  Statistics,
  StatisticsConfig,
  TypeCount,
  ViolationType,
  YearlyStatisticsData,
} from "@/lib/types"
import {
  calculateDuration,
  calculatePauseTime,
  logDuration,
  timeToMinutes,
} from "./time-logger"
import { shiftDay } from "./display"

export class StatisticsService {
  constructor(public config: StatisticsConfig) {}

  /**
   * Calculate flextime for an entry.
   * Only WORK entries with a non-null duration return a value.
   * FLEXTIME entries return null because their duration is null (non-work type).
   */
  calculateFlextime(entry: CalendarEntryData): number | null {
    if (entry.type !== "work" && entry.type !== "flextime") {
      return null
    }

    const duration = calculateDuration(entry.logs, entry.type)

    if (duration === null) {
      return null
    }

    return duration - this.config.standardWorkMinutes
  }

  /**
   * Check entry for compliance violations.
   * Only WORK entries are checked.
   */
  complianceCheck(
    entry: CalendarEntryData,
    previousEntry?: CalendarEntryData | null
  ): ComplianceViolation[] {
    if (entry.type !== "work") {
      return []
    }

    const violations: ComplianceViolation[] = []

    violations.push(...this._checkDailyCompliance(entry))

    if (previousEntry) {
      const restViolation = this._checkRestPeriod(previousEntry, entry)
      if (restViolation) {
        violations.push(restViolation)
      }
    }

    return violations
  }

  /**
   * Calculate comprehensive statistics in a single pass.
   *
   * `previousEntry` is the entry of the day before the first day of the
   * period (e.g. the last day of the previous month), so the rest period of
   * the period's first day can be checked. It is not counted itself.
   */
  calculateStatistics(
    entries: CalendarEntryData[],
    previousEntry: CalendarEntryData | null = null
  ): Statistics {
    const sorted = [...entries].sort((a, b) => a.day.localeCompare(b.day))

    const entryCounts: TypeCount = {
      work: 0,
      vacation: 0,
      holiday: 0,
      sick: 0,
      flexDays: 0,
      travel: 0,
    }

    let totalWorkMinutes = 0
    let workDays = 0
    const violations: ComplianceViolation[] = []
    let previous = previousEntry

    for (const entry of sorted) {
      // Count entry types
      switch (entry.type) {
        case "work":
          entryCounts.work++
          break
        case "flextime":
          entryCounts.flexDays++
          break
        case "vacation":
          entryCounts.vacation++
          break
        case "holiday":
          entryCounts.holiday++
          break
        case "sick":
          entryCounts.sick++
          break
      }

      // Count travel days
      if (entry.logs.some((log) => log.type === "travel")) {
        entryCounts.travel++
      }

      // Calculate work time and check compliance
      if (entry.type === "work" || entry.type === "flextime") {
        workDays++
        const duration = calculateDuration(entry.logs, entry.type)
        if (duration !== null) {
          totalWorkMinutes += duration
        }
        // Rest is only required between consecutive calendar days
        const previousDay =
          previous?.day === shiftDay(entry.day, -1) ? previous : null
        violations.push(...this.complianceCheck(entry, previousDay))
      }

      previous = entry
    }

    // Flextime balance = total work - expected work
    const expectedWork = workDays * this.config.standardWorkMinutes
    const flextimeBalance = totalWorkMinutes - expectedWork

    return {
      entryCounts,
      totalWorkMinutes,
      flextimeBalance,
      complianceViolations: violations,
    }
  }

  /**
   * Calculate location-based day counts from entries.
   */
  calculateLocationSplit(entries: CalendarEntryData[]): {
    home: number
    office: number
    customer: number
  } {
    const split = { home: 0, office: 0, customer: 0 }

    for (const entry of entries) {
      if (entry.type !== "work") continue

      const locations = new Set(
        entry.logs
          .filter((l) => l.type === "work" && l.location)
          .map((l) => l.location!)
      )

      if (locations.has("home")) split.home++
      if (locations.has("office")) split.office++
      if (locations.has("customer")) split.customer++
    }

    return split
  }

  /**
   * Calculate commute and work-counted travel minutes from entries.
   */
  calculateTravelMinutes(entries: CalendarEntryData[]): {
    commuteMinutes: number
    workTravelMinutes: number
  } {
    let commuteMinutes = 0
    let workTravelMinutes = 0

    for (const entry of entries) {
      for (const log of entry.logs) {
        if (log.type !== "travel") continue
        const duration = logDuration(log)
        if (log.countsAsWork) {
          workTravelMinutes += duration
        } else {
          commuteMinutes += duration
        }
      }
    }

    return { commuteMinutes, workTravelMinutes }
  }

  /**
   * Calculate per-month breakdown with location, travel, and cumulative flextime.
   */
  calculateYearlyBreakdown(entries: CalendarEntryData[]): YearlyStatisticsData {
    // Group entries by month
    const byMonth = new Map<number, CalendarEntryData[]>()
    for (const entry of entries) {
      const month = parseInt(entry.day.slice(5, 7), 10)
      const list = byMonth.get(month) ?? []
      list.push(entry)
      byMonth.set(month, list)
    }

    const months: MonthlyStatistics[] = []
    const totals: Omit<MonthlyStatistics, "month"> = {
      entryCounts: {
        work: 0,
        vacation: 0,
        holiday: 0,
        sick: 0,
        flexDays: 0,
        travel: 0,
      },
      totalWorkMinutes: 0,
      flextimeBalance: 0,
      locationSplit: { home: 0, office: 0, customer: 0 },
      commuteMinutes: 0,
      workTravelMinutes: 0,
      commuteTripCount: 0,
      workTravelTripCount: 0,
    }
    const cumulativeFlextime: number[] = []
    let runningFlex = 0

    for (let m = 1; m <= 12; m++) {
      const monthEntries = byMonth.get(m) ?? []

      const stats = this.calculateStatistics(monthEntries)
      const loc = this.calculateLocationSplit(monthEntries)
      const travel = this.calculateTravelMinutes(monthEntries)

      // Count travel trips (each travel log = 1 trip)
      let commuteTripCount = 0
      let workTravelTripCount = 0
      for (const entry of monthEntries) {
        for (const log of entry.logs) {
          if (log.type !== "travel") continue
          if (log.countsAsWork) {
            workTravelTripCount++
          } else {
            commuteTripCount++
          }
        }
      }

      const monthly: MonthlyStatistics = {
        month: m,
        entryCounts: stats.entryCounts,
        totalWorkMinutes: stats.totalWorkMinutes,
        flextimeBalance: stats.flextimeBalance,
        locationSplit: loc,
        commuteMinutes: travel.commuteMinutes,
        workTravelMinutes: travel.workTravelMinutes,
        commuteTripCount,
        workTravelTripCount,
      }
      months.push(monthly)

      // Accumulate totals
      totals.entryCounts.work += stats.entryCounts.work
      totals.entryCounts.vacation += stats.entryCounts.vacation
      totals.entryCounts.holiday += stats.entryCounts.holiday
      totals.entryCounts.sick += stats.entryCounts.sick
      totals.entryCounts.flexDays += stats.entryCounts.flexDays
      totals.entryCounts.travel += stats.entryCounts.travel
      totals.totalWorkMinutes += stats.totalWorkMinutes
      totals.flextimeBalance += stats.flextimeBalance
      totals.locationSplit.home += loc.home
      totals.locationSplit.office += loc.office
      totals.locationSplit.customer += loc.customer
      totals.commuteMinutes += travel.commuteMinutes
      totals.workTravelMinutes += travel.workTravelMinutes
      totals.commuteTripCount += commuteTripCount
      totals.workTravelTripCount += workTravelTripCount

      runningFlex += stats.flextimeBalance
      cumulativeFlextime.push(runningFlex)
    }

    return { months, totals, cumulativeFlextime }
  }

  /** Check daily compliance: max hours and break requirements. */
  private _checkDailyCompliance(
    entry: CalendarEntryData
  ): ComplianceViolation[] {
    const violations: ComplianceViolation[] = []
    const dailyWork = calculateDuration(entry.logs, entry.type) ?? 0
    const breakDuration = calculatePauseTime(entry.logs, entry.type) ?? 0

    // Check maximum work hours
    if (dailyWork > this.config.maxWorkMinutes) {
      violations.push({
        day: entry.day,
        type: "max_work_hours_exceeded" as ViolationType,
        details: `Worked ${dailyWork} minutes exceeding maximum of ${this.config.maxWorkMinutes} minutes`,
      })
    }

    // Check break requirements. ArbZG §4: 30 min for more than 6h, 45 min
    // for more than 9h, so exactly 6h or 9h needs the lower break.
    if (dailyWork > this.config.maxBreakThreshold) {
      if (breakDuration < this.config.maxBreakDuration) {
        violations.push({
          day: entry.day,
          type: "break_time_violation" as ViolationType,
          details: `Insufficient extended break ${breakDuration}min for duration ${dailyWork}min`,
        })
      }
    } else if (dailyWork > this.config.minBreakThreshold) {
      if (breakDuration < this.config.minBreakDuration) {
        violations.push({
          day: entry.day,
          type: "break_time_violation" as ViolationType,
          details: `Insufficient break ${breakDuration}min for duration ${dailyWork}min`,
        })
      }
    }

    return violations
  }

  /** Check rest period between consecutive work days. */
  private _checkRestPeriod(
    previousEntry: CalendarEntryData,
    currentEntry: CalendarEntryData
  ): ComplianceViolation | null {
    const previousWorkLogs = previousEntry.logs.filter((l) => l.type === "work")
    const currentWorkLogs = currentEntry.logs.filter((l) => l.type === "work")

    if (previousWorkLogs.length === 0 || currentWorkLogs.length === 0) {
      return null
    }

    const lastLog = previousWorkLogs[previousWorkLogs.length - 1]
    const firstLog = currentWorkLogs[0]

    if (lastLog.end === null) {
      return {
        day: previousEntry.day,
        type: "insufficient_rest_period" as ViolationType,
        details:
          "Cannot check rest period: Previous work day has an open-ended work log",
      }
    }

    // Calculate rest period in minutes across day boundary
    const previousEndMinutes = timeToMinutes(lastLog.end)
    const currentStartMinutes = timeToMinutes(firstLog.start)

    // Rest = (minutes remaining in previous day) + (minutes into current day)
    const minutesRemainingPrevDay = 24 * 60 - previousEndMinutes
    const restMinutes = minutesRemainingPrevDay + currentStartMinutes

    if (restMinutes < this.config.minRestPeriod) {
      return {
        day: currentEntry.day,
        type: "insufficient_rest_period" as ViolationType,
        details: `Rest period of ${restMinutes} minutes is less than required ${this.config.minRestPeriod} minutes`,
      }
    }

    return null
  }
}
