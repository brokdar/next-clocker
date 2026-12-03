import { describe, it, expect } from "vitest"
import { StatisticsService } from "@/lib/services/statistics"
import { DEFAULT_SETTINGS } from "@/lib/types"
import type {
  CalendarEntryData,
  EntryType,
  StatisticsConfig,
  TimeLogData,
} from "@/lib/types"

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const defaultConfig: StatisticsConfig = { ...DEFAULT_SETTINGS }

function makeService(overrides?: Partial<StatisticsConfig>): StatisticsService {
  return new StatisticsService({ ...defaultConfig, ...overrides })
}

let logIdCounter = 1

function workLog(
  start: string,
  end: string | null,
  pause = 0,
  countsAsWork = false
): TimeLogData {
  return {
    id: logIdCounter++,
    type: "work",
    start,
    end,
    pause,
    countsAsWork,
  }
}

function travelLog(
  start: string,
  end: string | null,
  pause = 0,
  countsAsWork = false
): TimeLogData {
  return {
    id: logIdCounter++,
    type: "travel",
    start,
    end,
    pause,
    countsAsWork,
  }
}

function entry(
  day: string,
  type: EntryType,
  logs: TimeLogData[] = []
): CalendarEntryData {
  return { day, type, logs }
}

function workEntry(day: string, logs: TimeLogData[] = []): CalendarEntryData {
  return entry(day, "work", logs)
}

// ---------------------------------------------------------------------------
// Constructor defaults
// ---------------------------------------------------------------------------

describe("StatisticsService constructor", () => {
  it("stores the provided config", () => {
    const svc = makeService()
    expect(svc.config.standardWorkMinutes).toBe(480)
    expect(svc.config.maxWorkMinutes).toBe(600)
    expect(svc.config.minBreakThreshold).toBe(360)
    expect(svc.config.minBreakDuration).toBe(30)
    expect(svc.config.maxBreakThreshold).toBe(540)
    expect(svc.config.maxBreakDuration).toBe(45)
    expect(svc.config.minRestPeriod).toBe(660)
  })

  it("accepts custom config values", () => {
    const svc = makeService({ standardWorkMinutes: 450, maxWorkMinutes: 540 })
    expect(svc.config.standardWorkMinutes).toBe(450)
    expect(svc.config.maxWorkMinutes).toBe(540)
    // untouched defaults
    expect(svc.config.minBreakThreshold).toBe(360)
  })
})

// ---------------------------------------------------------------------------
// calculateFlextime
// ---------------------------------------------------------------------------

describe("calculateFlextime", () => {
  const svc = makeService()

  it("work entry, exactly 8h → 0 flextime", () => {
    // 09:00-17:30 with 30min pause = 480min
    const e = workEntry("2026-01-05", [workLog("09:00", "17:30", 30)])
    expect(svc.calculateFlextime(e)).toBe(0)
  })

  it("work entry, 10.5h overtime → +150 min", () => {
    // 08:00-19:00 with 30min pause = 630min
    const e = workEntry("2026-01-05", [workLog("08:00", "19:00", 30)])
    expect(svc.calculateFlextime(e)).toBe(150)
  })

  it("work entry, 6h undertime → -120 min", () => {
    // 09:00-15:00 no pause = 360min
    const e = workEntry("2026-01-05", [workLog("09:00", "15:00", 0)])
    expect(svc.calculateFlextime(e)).toBe(-120)
  })

  it("work entry, empty logs → -480 (duration=0)", () => {
    const e = workEntry("2026-01-05", [])
    expect(svc.calculateFlextime(e)).toBe(-480)
  })

  it("work entry with custom config (standardWorkMinutes=450)", () => {
    const custom = makeService({ standardWorkMinutes: 450 })
    // 09:00-17:30 with 30min pause = 480min, flex = 480-450 = 30
    const e = workEntry("2026-01-05", [workLog("09:00", "17:30", 30)])
    expect(custom.calculateFlextime(e)).toBe(30)
  })

  it("vacation → null", () => {
    expect(svc.calculateFlextime(entry("2026-01-05", "vacation"))).toBeNull()
  })

  it("holiday → null", () => {
    expect(svc.calculateFlextime(entry("2026-01-05", "holiday"))).toBeNull()
  })

  it("sick → null", () => {
    expect(svc.calculateFlextime(entry("2026-01-05", "sick"))).toBeNull()
  })

  it("flextime → null (duration is null for non-work entry types)", () => {
    expect(svc.calculateFlextime(entry("2026-01-05", "flextime"))).toBeNull()
  })

  it("work entry, very long day (6:00-22:00, 60min pause = 900min) → +420", () => {
    const e = workEntry("2026-01-05", [workLog("06:00", "22:00", 60)])
    expect(svc.calculateFlextime(e)).toBe(420)
  })
})

// ---------------------------------------------------------------------------
// complianceCheck — daily compliance
// ---------------------------------------------------------------------------

describe("complianceCheck — daily compliance", () => {
  const svc = makeService()

  it("standard 8h with 30min break → no violations", () => {
    // 09:00-17:30 pause=30 → duration=480, break=30
    const e = workEntry("2026-01-05", [workLog("09:00", "17:30", 30)])
    expect(svc.complianceCheck(e)).toEqual([])
  })

  it("10.5h (630min) with 30min break → MAX_HOURS + BREAK_TIME", () => {
    // 08:00-19:00 pause=30 → duration=630, break=30
    // 630 > 600 → MAX_HOURS
    // 630 >= 540 && 30 < 45 → BREAK_TIME
    const e = workEntry("2026-01-05", [workLog("08:00", "19:00", 30)])
    const violations = svc.complianceCheck(e)
    const types = violations.map((v) => v.type)
    expect(types).toContain("max_work_hours_exceeded")
    expect(types).toContain("break_time_violation")
    expect(violations).toHaveLength(2)
  })

  it("6.5h with 30min break → no violations", () => {
    // 09:00-16:00 pause=30 → duration=390, break=30
    // 390 >= 360 && 30 >= 30 → ok
    const e = workEntry("2026-01-05", [workLog("09:00", "16:00", 30)])
    expect(svc.complianceCheck(e)).toEqual([])
  })

  it("exactly 6h with 0 break → no violations (ArbZG: more than 6h)", () => {
    // 09:00-15:00 pause=0 → duration=360, not > 360 → no break required
    const e = workEntry("2026-01-05", [workLog("09:00", "15:00", 0)])
    expect(svc.complianceCheck(e)).toEqual([])
  })

  it("6h01 with 0 break → BREAK_TIME violation", () => {
    // 09:00-15:01 pause=0 → duration=361 > 360, break=0 < 30
    const e = workEntry("2026-01-05", [workLog("09:00", "15:01", 0)])
    const violations = svc.complianceCheck(e)
    expect(violations).toHaveLength(1)
    expect(violations[0].type).toBe("break_time_violation")
    expect(violations[0].day).toBe("2026-01-05")
  })

  it("6.5h with 15min break → BREAK_TIME violation", () => {
    // 09:00-15:45 pause=15 → duration=390, break=15
    // 390 >= 360 && 15 < 30 → BREAK_TIME
    const e = workEntry("2026-01-05", [workLog("09:00", "15:45", 15)])
    const violations = svc.complianceCheck(e)
    expect(violations).toHaveLength(1)
    expect(violations[0].type).toBe("break_time_violation")
  })

  it("9h with 45min break → no violations", () => {
    // 09:00-18:45 pause=45 → duration=540, break=45
    // 540 >= 540 && 45 >= 45 → ok
    const e = workEntry("2026-01-05", [workLog("09:00", "18:45", 45)])
    expect(svc.complianceCheck(e)).toEqual([])
  })

  it("exactly 9h with 30min break → no violations (ArbZG: more than 9h)", () => {
    // 09:00-18:30 pause=30 → duration=540, not > 540 → 30 min suffices
    const e = workEntry("2026-01-05", [workLog("09:00", "18:30", 30)])
    expect(svc.complianceCheck(e)).toEqual([])
  })

  it("9h01 with 30min break → BREAK_TIME (needs 45min above 9h)", () => {
    // 09:00-18:31 pause=30 → duration=541 > 540, break=30 < 45
    const e = workEntry("2026-01-05", [workLog("09:00", "18:31", 30)])
    const violations = svc.complianceCheck(e)
    expect(violations).toHaveLength(1)
    expect(violations[0].type).toBe("break_time_violation")
  })

  it("11h with 60min break → MAX_HOURS only (break sufficient)", () => {
    // 07:00-19:00 pause=60 → duration=660, break=60
    // 660 > 600 → MAX_HOURS
    // 660 >= 540 && 60 >= 45 → ok
    const e = workEntry("2026-01-05", [workLog("07:00", "19:00", 60)])
    const violations = svc.complianceCheck(e)
    expect(violations).toHaveLength(1)
    expect(violations[0].type).toBe("max_work_hours_exceeded")
  })

  it("10.5h with 15min break → MAX_HOURS + BREAK_TIME", () => {
    // 08:00-18:45 pause=15 → duration=630, break=15
    const e = workEntry("2026-01-05", [workLog("08:00", "18:45", 15)])
    const violations = svc.complianceCheck(e)
    const types = violations.map((v) => v.type)
    expect(types).toContain("max_work_hours_exceeded")
    expect(types).toContain("break_time_violation")
    expect(violations).toHaveLength(2)
  })

  it("0 duration (short log with equal start/end) → no violations", () => {
    const e = workEntry("2026-01-05", [workLog("09:00", "09:00", 0)])
    expect(svc.complianceCheck(e)).toEqual([])
  })

  it("empty logs → no violations (duration=0)", () => {
    const e = workEntry("2026-01-05", [])
    expect(svc.complianceCheck(e)).toEqual([])
  })

  it("non-work entry types → empty array", () => {
    for (const t of [
      "vacation",
      "holiday",
      "sick",
      "flextime",
    ] as EntryType[]) {
      expect(svc.complianceCheck(entry("2026-01-05", t))).toEqual([])
    }
  })
})

// ---------------------------------------------------------------------------
// complianceCheck — rest period
// ---------------------------------------------------------------------------

describe("complianceCheck — rest period", () => {
  const svc = makeService()

  it("previous ends 17:00, current starts 09:00 next day → 16h rest → no violation", () => {
    const prev = workEntry("2026-01-05", [workLog("09:00", "17:00", 30)])
    const curr = workEntry("2026-01-06", [workLog("09:00", "17:00", 30)])
    expect(svc.complianceCheck(curr, prev)).toEqual([])
  })

  it("previous ends 22:00, current starts 06:00 next day → 8h rest → violation", () => {
    const prev = workEntry("2026-01-05", [workLog("14:00", "22:00", 0)])
    const curr = workEntry("2026-01-06", [workLog("06:00", "14:00", 0)])
    const violations = svc.complianceCheck(curr, prev)
    const types = violations.map((v) => v.type)
    expect(types).toContain("insufficient_rest_period")
  })

  it("previous has open-ended log (end=null) → violation with open-ended note", () => {
    const prev = workEntry("2026-01-05", [workLog("09:00", null, 0)])
    const curr = workEntry("2026-01-06", [workLog("09:00", "17:00", 0)])
    const violations = svc.complianceCheck(curr, prev)
    const rest = violations.find((v) => v.type === "insufficient_rest_period")
    expect(rest).toBeDefined()
    expect(rest!.details.toLowerCase()).toContain("open")
  })

  it("previous has no WORK logs → no rest violation", () => {
    const prev = workEntry("2026-01-05", [])
    const curr = workEntry("2026-01-06", [workLog("06:00", "14:00", 0)])
    const violations = svc.complianceCheck(curr, prev)
    const rest = violations.filter((v) => v.type === "insufficient_rest_period")
    expect(rest).toHaveLength(0)
  })

  it("current has no WORK logs → no rest violation", () => {
    const prev = workEntry("2026-01-05", [workLog("14:00", "22:00", 0)])
    const curr = workEntry("2026-01-06", [])
    const violations = svc.complianceCheck(curr, prev)
    const rest = violations.filter((v) => v.type === "insufficient_rest_period")
    expect(rest).toHaveLength(0)
  })

  it("previous has only TRAVEL logs (no WORK type logs) → no rest violation", () => {
    const prev = workEntry("2026-01-05", [travelLog("14:00", "22:00", 0, true)])
    const curr = workEntry("2026-01-06", [workLog("06:00", "14:00", 0)])
    const violations = svc.complianceCheck(curr, prev)
    const rest = violations.filter((v) => v.type === "insufficient_rest_period")
    expect(rest).toHaveLength(0)
  })

  it("exactly 11h rest → no violation (boundary)", () => {
    // Previous ends 18:00, current starts 05:00 next day
    // Rest = (24:00 - 18:00) + 05:00 = 6h + 5h = 11h = 660min
    const prev = workEntry("2026-01-05", [workLog("09:00", "18:00", 0)])
    const curr = workEntry("2026-01-06", [workLog("05:00", "13:00", 0)])
    const violations = svc.complianceCheck(curr, prev)
    const rest = violations.filter((v) => v.type === "insufficient_rest_period")
    expect(rest).toHaveLength(0)
  })

  it("10h59m rest → violation", () => {
    // Previous ends 18:01, current starts 05:00 next day
    // Rest = (24:00 - 18:01) + 05:00 = 5h59m + 5h = 10h59m = 659min < 660
    const prev = workEntry("2026-01-05", [workLog("09:00", "18:01", 0)])
    const curr = workEntry("2026-01-06", [workLog("05:00", "13:00", 0)])
    const violations = svc.complianceCheck(curr, prev)
    const types = violations.map((v) => v.type)
    expect(types).toContain("insufficient_rest_period")
  })

  it("no previous entry → no rest violation", () => {
    // Use short work day (< 6h) to avoid daily compliance violations
    const curr = workEntry("2026-01-06", [workLog("09:00", "14:00", 0)])
    expect(svc.complianceCheck(curr)).toEqual([])
    expect(svc.complianceCheck(curr, null)).toEqual([])
  })

  it("previous is non-work entry → no rest violation", () => {
    const prev = entry("2026-01-05", "vacation")
    const curr = workEntry("2026-01-06", [workLog("06:00", "14:00", 0)])
    const violations = svc.complianceCheck(curr, prev)
    const rest = violations.filter((v) => v.type === "insufficient_rest_period")
    expect(rest).toHaveLength(0)
  })
})

// ---------------------------------------------------------------------------
// calculateStatistics
// ---------------------------------------------------------------------------

describe("calculateStatistics", () => {
  const svc = makeService()

  it("empty entries → zeroed stats", () => {
    const stats = svc.calculateStatistics([])
    expect(stats.entryCounts.work).toBe(0)
    expect(stats.entryCounts.vacation).toBe(0)
    expect(stats.entryCounts.holiday).toBe(0)
    expect(stats.entryCounts.sick).toBe(0)
    expect(stats.entryCounts.flexDays).toBe(0)
    expect(stats.entryCounts.travel).toBe(0)
    expect(stats.totalWorkMinutes).toBe(0)
    expect(stats.flextimeBalance).toBe(0)
    expect(stats.complianceViolations).toEqual([])
  })

  it("single work day, exactly 8h → counts.work=1, totalWorkMinutes=480, flex=0", () => {
    const entries = [workEntry("2026-01-05", [workLog("09:00", "17:30", 30)])]
    const stats = svc.calculateStatistics(entries)
    expect(stats.entryCounts.work).toBe(1)
    expect(stats.totalWorkMinutes).toBe(480)
    expect(stats.flextimeBalance).toBe(0)
  })

  it("mixed entries: 3 work + 1 vacation + 1 holiday → correct counts", () => {
    const entries = [
      workEntry("2026-01-05", [workLog("09:00", "17:30", 30)]),
      workEntry("2026-01-06", [workLog("09:00", "17:30", 30)]),
      workEntry("2026-01-07", [workLog("09:00", "17:30", 30)]),
      entry("2026-01-08", "vacation"),
      entry("2026-01-09", "holiday"),
    ]
    const stats = svc.calculateStatistics(entries)
    expect(stats.entryCounts.work).toBe(3)
    expect(stats.entryCounts.vacation).toBe(1)
    expect(stats.entryCounts.holiday).toBe(1)
    expect(stats.entryCounts.sick).toBe(0)
    expect(stats.entryCounts.flexDays).toBe(0)
  })

  it("travel counting: entry with TRAVEL log → counts.travel incremented", () => {
    const entries = [
      workEntry("2026-01-05", [
        workLog("09:00", "15:00", 0),
        travelLog("15:00", "17:00", 0, false),
      ]),
    ]
    const stats = svc.calculateStatistics(entries)
    expect(stats.entryCounts.travel).toBe(1)
  })

  it("work hours accumulation: multiple work days → sums durations", () => {
    const entries = [
      workEntry("2026-01-05", [workLog("09:00", "17:30", 30)]), // 480
      workEntry("2026-01-06", [workLog("09:00", "18:00", 30)]), // 510
    ]
    const stats = svc.calculateStatistics(entries)
    expect(stats.totalWorkMinutes).toBe(990)
  })

  it("flextime balance: 2 work days each 9h → total=1080, expected=960, flex=+120", () => {
    const entries = [
      workEntry("2026-01-05", [workLog("09:00", "18:30", 30)]), // 540
      workEntry("2026-01-06", [workLog("09:00", "18:30", 30)]), // 540
    ]
    const stats = svc.calculateStatistics(entries)
    expect(stats.totalWorkMinutes).toBe(1080)
    // 2 work days * 480 = 960 expected, 1080-960 = 120
    expect(stats.flextimeBalance).toBe(120)
  })

  it("FLEXTIME entry type counts towards flextime calculation", () => {
    // A flextime day should reduce the balance by standardWorkMinutes
    // Since flextime duration is null, it doesn't add to totalWorkMinutes
    // but it should count as a day that reduces the balance
    const entries = [
      workEntry("2026-01-05", [workLog("09:00", "17:30", 30)]), // 480 duration
      entry("2026-01-06", "flextime"),
    ]
    const stats = svc.calculateStatistics(entries)
    expect(stats.entryCounts.flexDays).toBe(1)
    // flextime balance: total_work(480) - (work_days(1) * 480) = 0
    // PLUS the flextime entry contributes -480
    // So total flextime balance = 0 + (-480) = -480
    expect(stats.flextimeBalance).toBe(-480)
  })

  it("compliance violations accumulated from all entries", () => {
    const entries = [
      // Exceeds max hours: duration=660 > 600
      workEntry("2026-01-05", [workLog("07:00", "19:00", 60)]),
      // Break violation: duration=390 > 360, break=0 < 30
      workEntry("2026-01-06", [workLog("09:00", "15:30", 0)]),
    ]
    const stats = svc.calculateStatistics(entries)
    expect(stats.complianceViolations.length).toBeGreaterThanOrEqual(2)
    const types = stats.complianceViolations.map((v) => v.type)
    expect(types).toContain("max_work_hours_exceeded")
    expect(types).toContain("break_time_violation")
  })

  it("previous entry tracking for rest period checks between consecutive entries", () => {
    const entries = [
      // Day 1: ends at 22:00
      workEntry("2026-01-05", [workLog("14:00", "22:00", 0)]),
      // Day 2: starts at 06:00 → only 8h rest, violation
      workEntry("2026-01-06", [workLog("06:00", "14:00", 0)]),
    ]
    const stats = svc.calculateStatistics(entries)
    const types = stats.complianceViolations.map((v) => v.type)
    expect(types).toContain("insufficient_rest_period")
  })

  it("no rest period check between non-consecutive days", () => {
    // 6h days (no break needed). Friday ends 22:00, Monday starts 06:00:
    // 56h apart, not 8h
    const entries = [
      workEntry("2026-01-09", [workLog("16:00", "22:00", 0)]),
      workEntry("2026-01-12", [workLog("06:00", "12:00", 0)]),
    ]
    const stats = svc.calculateStatistics(entries)
    expect(stats.complianceViolations).toEqual([])
  })

  it("previousEntry checks the first day's rest against the day before", () => {
    // Last day of the previous month ends 22:00; the 1st starts 06:00 → 8h
    const previous = workEntry("2026-01-31", [workLog("16:00", "22:00", 0)])
    const entries = [workEntry("2026-02-01", [workLog("06:00", "12:00", 0)])]
    const stats = svc.calculateStatistics(entries, previous)
    expect(stats.complianceViolations).toEqual([
      expect.objectContaining({
        day: "2026-02-01",
        type: "insufficient_rest_period",
      }),
    ])
    // The previous entry itself is not counted
    expect(stats.entryCounts.work).toBe(1)
  })

  it("previousEntry that is not the day before is ignored", () => {
    const previous = workEntry("2026-01-30", [workLog("16:00", "22:00", 0)])
    const entries = [workEntry("2026-02-01", [workLog("06:00", "12:00", 0)])]
    const stats = svc.calculateStatistics(entries, previous)
    expect(stats.complianceViolations).toEqual([])
  })

  it("entries are sorted by day before processing", () => {
    // Provide entries out of order — rest period check should still work
    const entries = [
      workEntry("2026-01-06", [workLog("06:00", "14:00", 0)]),
      workEntry("2026-01-05", [workLog("14:00", "22:00", 0)]),
    ]
    const stats = svc.calculateStatistics(entries)
    const types = stats.complianceViolations.map((v) => v.type)
    expect(types).toContain("insufficient_rest_period")
  })

  it("sick entry counts correctly", () => {
    const entries = [entry("2026-01-05", "sick")]
    const stats = svc.calculateStatistics(entries)
    expect(stats.entryCounts.sick).toBe(1)
    expect(stats.totalWorkMinutes).toBe(0)
  })
})
