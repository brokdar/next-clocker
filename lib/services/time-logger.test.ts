import { describe, it, expect } from "vitest"
import {
  timeToMinutes,
  minutesToTime,
  logDuration,
  calculateDuration,
  calculatePauseTime,
  isOverlapping,
  validateTimeLogs,
} from "@/lib/services/time-logger"
import type { EntryType, LogType } from "@/lib/types"

describe("timeToMinutes", () => {
  it.each([
    ["00:00", 0],
    ["08:00", 480],
    ["17:30", 1050],
    ["23:59", 1439],
  ] as const)("converts %s to %d minutes", (time, expected) => {
    expect(timeToMinutes(time)).toBe(expected)
  })
})

describe("minutesToTime", () => {
  it.each([
    [0, "00:00"],
    [480, "08:00"],
    [90, "01:30"],
    [1050, "17:30"],
    [1439, "23:59"],
  ] as const)("converts %d minutes to %s", (minutes, expected) => {
    expect(minutesToTime(minutes)).toBe(expected)
  })

  it.each(["00:00", "08:00", "17:30", "23:59", "01:30"])(
    "round-trips through timeToMinutes: %s",
    (time) => {
      expect(minutesToTime(timeToMinutes(time))).toBe(time)
    }
  )
})

describe("logDuration", () => {
  it("calculates standard log with pause", () => {
    expect(logDuration({ start: "09:00", end: "17:00", pause: 30 })).toBe(450)
  })

  it("returns 0 for open-ended log (end=null)", () => {
    expect(logDuration({ start: "09:00", end: null, pause: 0 })).toBe(0)
  })

  it("calculates log with no pause", () => {
    expect(logDuration({ start: "09:00", end: "17:00", pause: 0 })).toBe(480)
  })

  it("returns 0 when pause equals full duration", () => {
    expect(logDuration({ start: "09:00", end: "17:00", pause: 480 })).toBe(0)
  })

  it("calculates short 1-minute log", () => {
    expect(logDuration({ start: "09:00", end: "09:01", pause: 0 })).toBe(1)
  })
})

describe("calculateDuration", () => {
  const workLog = (
    start: string,
    end: string | null,
    pause: number,
    countsAsWork = false
  ) => ({
    type: "work" as LogType,
    start,
    end,
    pause,
    countsAsWork,
  })

  const travelLog = (
    start: string,
    end: string | null,
    pause: number,
    countsAsWork: boolean
  ) => ({
    type: "travel" as LogType,
    start,
    end,
    pause,
    countsAsWork,
  })

  it.each(["vacation", "holiday", "sick", "flextime"] as EntryType[])(
    "returns null for %s entry type",
    (entryType) => {
      const logs = [workLog("09:00", "17:00", 0)]
      expect(calculateDuration(logs, entryType)).toBeNull()
    }
  )

  it("calculates single WORK log: 09:00-17:30 pause=30 → 480", () => {
    expect(calculateDuration([workLog("09:00", "17:30", 30)], "work")).toBe(480)
  })

  it("calculates multiple WORK logs", () => {
    const logs = [workLog("09:00", "12:00", 0), workLog("13:00", "17:00", 15)]
    // 180 + 225 = 405
    expect(calculateDuration(logs, "work")).toBe(405)
  })

  it("returns 0 for empty logs with type=work", () => {
    expect(calculateDuration([], "work")).toBe(0)
  })

  it("counts TRAVEL log with countsAsWork=true", () => {
    const logs = [travelLog("08:00", "09:00", 0, true)]
    expect(calculateDuration(logs, "work")).toBe(60)
  })

  it("does not count TRAVEL log with countsAsWork=false", () => {
    const logs = [travelLog("08:00", "09:00", 0, false)]
    expect(calculateDuration(logs, "work")).toBe(0)
  })

  it("always counts WORK log regardless of countsAsWork field", () => {
    const logs = [workLog("09:00", "17:00", 30, false)]
    expect(calculateDuration(logs, "work")).toBe(450)
  })

  it("calculates mix: WORK + TRAVEL(countsAsWork=true)", () => {
    const logs = [
      workLog("09:00", "17:00", 30),
      travelLog("08:00", "09:00", 0, true),
    ]
    // 450 + 60 = 510
    expect(calculateDuration(logs, "work")).toBe(510)
  })

  it("calculates mix: WORK + TRAVEL(countsAsWork=false)", () => {
    const logs = [
      workLog("09:00", "17:00", 30),
      travelLog("08:00", "09:00", 0, false),
    ]
    // only WORK: 450
    expect(calculateDuration(logs, "work")).toBe(450)
  })

  it("open-ended WORK log contributes 0", () => {
    const logs = [workLog("09:00", null, 0)]
    expect(calculateDuration(logs, "work")).toBe(0)
  })
})

describe("calculatePauseTime", () => {
  const workLog = (
    start: string,
    end: string | null,
    pause: number,
    countsAsWork = false
  ) => ({
    type: "work" as LogType,
    start,
    end,
    pause,
    countsAsWork,
  })

  const travelLog = (
    start: string,
    end: string | null,
    pause: number,
    countsAsWork: boolean
  ) => ({
    type: "travel" as LogType,
    start,
    end,
    pause,
    countsAsWork,
  })

  it.each(["vacation", "holiday", "sick", "flextime"] as EntryType[])(
    "returns null for %s entry type",
    (entryType) => {
      expect(
        calculatePauseTime([workLog("09:00", "17:00", 30)], entryType)
      ).toBeNull()
    }
  )

  it("returns pause from a single WORK log", () => {
    expect(calculatePauseTime([workLog("09:00", "17:00", 30)], "work")).toBe(30)
  })

  it("includes gap between two WORK logs", () => {
    const logs = [workLog("09:00", "12:00", 0), workLog("13:00", "17:00", 15)]
    // 0 + 15 + 60(gap) = 75
    expect(calculatePauseTime(logs, "work")).toBe(75)
  })

  it("no gap for adjacent logs", () => {
    const logs = [workLog("09:00", "12:00", 0), workLog("12:00", "17:00", 0)]
    expect(calculatePauseTime(logs, "work")).toBe(0)
  })

  it("calculates gaps between all consecutive pairs for three logs", () => {
    const logs = [
      workLog("09:00", "10:00", 5),
      workLog("11:00", "12:00", 10),
      workLog("13:00", "14:00", 0),
    ]
    // pauses: 5 + 10 + 0 = 15
    // gaps: (11:00 - 10:00) + (13:00 - 12:00) = 60 + 60 = 120
    // total = 135
    expect(calculatePauseTime(logs, "work")).toBe(135)
  })

  it("counts TRAVEL(countsAsWork=true) pause and gaps to it", () => {
    const logs = [
      workLog("09:00", "12:00", 0),
      travelLog("13:00", "14:00", 10, true),
    ]
    // pauses: 0 + 10 = 10, gap: 60
    expect(calculatePauseTime(logs, "work")).toBe(70)
  })

  it("excludes TRAVEL(countsAsWork=false) entirely", () => {
    const logs = [
      workLog("09:00", "12:00", 0),
      travelLog("13:00", "14:00", 10, false),
    ]
    // travel excluded, only one qualifying log with pause=0
    expect(calculatePauseTime(logs, "work")).toBe(0)
  })

  it("does not count gap when previous log is open-ended", () => {
    const logs = [workLog("09:00", null, 5), workLog("13:00", "17:00", 10)]
    // pauses: 5 + 10 = 15, gap not counted because prev.end is null
    expect(calculatePauseTime(logs, "work")).toBe(15)
  })

  it("returns 0 for empty logs", () => {
    expect(calculatePauseTime([], "work")).toBe(0)
  })

  it("returns 0 for single log with zero pause", () => {
    expect(calculatePauseTime([workLog("09:00", "17:00", 0)], "work")).toBe(0)
  })
})

describe("isOverlapping", () => {
  it("no overlap: 09:00-12:00 vs 13:00-17:00", () => {
    expect(
      isOverlapping(
        { start: "09:00", end: "12:00" },
        { start: "13:00", end: "17:00" }
      )
    ).toBe(false)
  })

  it("adjacent (touching): 09:00-12:00 vs 12:00-17:00", () => {
    expect(
      isOverlapping(
        { start: "09:00", end: "12:00" },
        { start: "12:00", end: "17:00" }
      )
    ).toBe(false)
  })

  it("partial overlap: 09:00-13:00 vs 12:00-17:00", () => {
    expect(
      isOverlapping(
        { start: "09:00", end: "13:00" },
        { start: "12:00", end: "17:00" }
      )
    ).toBe(true)
  })

  it("containment: 09:00-18:00 vs 10:00-12:00", () => {
    expect(
      isOverlapping(
        { start: "09:00", end: "18:00" },
        { start: "10:00", end: "12:00" }
      )
    ).toBe(true)
  })

  it("reverse containment: 10:00-12:00 vs 09:00-18:00", () => {
    expect(
      isOverlapping(
        { start: "10:00", end: "12:00" },
        { start: "09:00", end: "18:00" }
      )
    ).toBe(true)
  })

  it("identical ranges: 09:00-17:00 vs 09:00-17:00", () => {
    expect(
      isOverlapping(
        { start: "09:00", end: "17:00" },
        { start: "09:00", end: "17:00" }
      )
    ).toBe(true)
  })

  it("one minute overlap: 09:00-12:01 vs 12:00-17:00", () => {
    expect(
      isOverlapping(
        { start: "09:00", end: "12:01" },
        { start: "12:00", end: "17:00" }
      )
    ).toBe(true)
  })
})

describe("validateTimeLogs", () => {
  it("returns null for a single log", () => {
    expect(validateTimeLogs([{ start: "09:00", end: "17:00" }])).toBeNull()
  })

  it("returns null for two non-overlapping logs", () => {
    expect(
      validateTimeLogs([
        { start: "09:00", end: "12:00" },
        { start: "13:00", end: "17:00" },
      ])
    ).toBeNull()
  })

  it("returns error for two overlapping logs", () => {
    expect(
      validateTimeLogs([
        { start: "09:00", end: "13:00" },
        { start: "12:00", end: "17:00" },
      ])
    ).toBe("Time logs must not overlap")
  })

  it("returns error for two open-ended logs", () => {
    expect(
      validateTimeLogs([
        { start: "09:00", end: null },
        { start: "13:00", end: null },
      ])
    ).toBe("Only one open-ended time log is allowed")
  })

  it("returns null for one open-ended + one closed non-overlapping", () => {
    expect(
      validateTimeLogs([
        { start: "09:00", end: "12:00" },
        { start: "13:00", end: null },
      ])
    ).toBeNull()
  })

  it("returns error when last two of three logs overlap", () => {
    expect(
      validateTimeLogs([
        { start: "08:00", end: "09:00" },
        { start: "12:00", end: "15:00" },
        { start: "14:00", end: "17:00" },
      ])
    ).toBe("Time logs must not overlap")
  })

  it("returns null for empty array", () => {
    expect(validateTimeLogs([])).toBeNull()
  })

  it("returns null for a single open-ended log", () => {
    expect(validateTimeLogs([{ start: "09:00", end: null }])).toBeNull()
  })
})
