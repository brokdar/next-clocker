import { describe, expect, test } from "vitest"
import {
  timeLogSchema,
  entryCreateSchema,
  vacationRangeSchema,
  settingsSchema,
  dateParamSchema,
  yearMonthSchema,
} from "./schemas"

describe("timeLogSchema", () => {
  test("valid work log passes", () => {
    const result = timeLogSchema.safeParse({
      type: "work",
      start: "09:00",
      end: "17:00",
      pause: 30,
      countsAsWork: false,
    })
    expect(result.success).toBe(true)
  })

  test("valid open-ended work log passes", () => {
    const result = timeLogSchema.safeParse({
      type: "work",
      start: "09:00",
      end: null,
      pause: 0,
      countsAsWork: false,
    })
    expect(result.success).toBe(true)
  })

  test("travel log without end fails", () => {
    const result = timeLogSchema.safeParse({
      type: "travel",
      start: "09:00",
      end: null,
      pause: 0,
      countsAsWork: false,
    })
    expect(result.success).toBe(false)
  })

  test("start >= end fails", () => {
    const result = timeLogSchema.safeParse({
      type: "work",
      start: "17:00",
      end: "09:00",
      pause: 0,
      countsAsWork: false,
    })
    expect(result.success).toBe(false)
  })

  test("start equal to end fails", () => {
    const result = timeLogSchema.safeParse({
      type: "work",
      start: "09:00",
      end: "09:00",
      pause: 0,
      countsAsWork: false,
    })
    expect(result.success).toBe(false)
  })

  test("pause > duration fails", () => {
    const result = timeLogSchema.safeParse({
      type: "work",
      start: "09:00",
      end: "10:00",
      pause: 90,
      countsAsWork: false,
    })
    expect(result.success).toBe(false)
  })

  test("pause equal to duration passes", () => {
    const result = timeLogSchema.safeParse({
      type: "work",
      start: "09:00",
      end: "10:00",
      pause: 60,
      countsAsWork: false,
    })
    expect(result.success).toBe(true)
  })

  test("negative pause fails", () => {
    const result = timeLogSchema.safeParse({
      type: "work",
      start: "09:00",
      end: "17:00",
      pause: -10,
      countsAsWork: false,
    })
    expect(result.success).toBe(false)
  })

  test("invalid time format fails", () => {
    const result = timeLogSchema.safeParse({
      type: "work",
      start: "9:00",
      end: "17:00",
      pause: 0,
      countsAsWork: false,
    })
    expect(result.success).toBe(false)
  })
})

describe("entryCreateSchema", () => {
  test("valid work entry passes", () => {
    const result = entryCreateSchema.safeParse({
      day: "2026-03-15",
      type: "work",
      logs: [
        {
          type: "work",
          start: "09:00",
          end: "17:00",
          pause: 30,
          countsAsWork: false,
        },
      ],
    })
    expect(result.success).toBe(true)
  })

  test("non-work entry with logs fails", () => {
    const result = entryCreateSchema.safeParse({
      day: "2026-03-15",
      type: "vacation",
      logs: [
        {
          type: "work",
          start: "09:00",
          end: "17:00",
          pause: 30,
          countsAsWork: false,
        },
      ],
    })
    expect(result.success).toBe(false)
  })

  test("valid vacation entry (no logs) passes", () => {
    const result = entryCreateSchema.safeParse({
      day: "2026-03-15",
      type: "vacation",
      logs: [],
    })
    expect(result.success).toBe(true)
  })

  test("vacation entry with default empty logs passes", () => {
    const result = entryCreateSchema.safeParse({
      day: "2026-03-15",
      type: "vacation",
    })
    expect(result.success).toBe(true)
  })

  test("invalid date format fails", () => {
    const result = entryCreateSchema.safeParse({
      day: "03-15-2026",
      type: "work",
      logs: [],
    })
    expect(result.success).toBe(false)
  })

  test("invalid entry type fails", () => {
    const result = entryCreateSchema.safeParse({
      day: "2026-03-15",
      type: "meeting",
      logs: [],
    })
    expect(result.success).toBe(false)
  })
})

describe("vacationRangeSchema", () => {
  test("valid range passes", () => {
    const result = vacationRangeSchema.safeParse({
      startDate: "2026-03-01",
      endDate: "2026-03-15",
    })
    expect(result.success).toBe(true)
  })

  test("same start and end passes", () => {
    const result = vacationRangeSchema.safeParse({
      startDate: "2026-03-01",
      endDate: "2026-03-01",
    })
    expect(result.success).toBe(true)
  })

  test("start > end fails", () => {
    const result = vacationRangeSchema.safeParse({
      startDate: "2026-03-15",
      endDate: "2026-03-01",
    })
    expect(result.success).toBe(false)
  })

  test("invalid date format fails", () => {
    const result = vacationRangeSchema.safeParse({
      startDate: "2026/03/01",
      endDate: "2026-03-15",
    })
    expect(result.success).toBe(false)
  })
})

describe("settingsSchema", () => {
  test("valid settings pass", () => {
    const result = settingsSchema.safeParse({
      standardWorkMinutes: 480,
      maxWorkMinutes: 600,
      minBreakThreshold: 360,
      minBreakDuration: 30,
      maxBreakThreshold: 540,
      maxBreakDuration: 45,
      minRestPeriod: 660,
      holidayState: "BY",
      defaultPauseMinutes: 45,
    })
    expect(result.success).toBe(true)
  })

  test("maxWorkMinutes < standardWorkMinutes fails", () => {
    const result = settingsSchema.safeParse({
      standardWorkMinutes: 600,
      maxWorkMinutes: 480,
      minBreakThreshold: 360,
      minBreakDuration: 30,
      maxBreakThreshold: 540,
      maxBreakDuration: 45,
      minRestPeriod: 660,
      holidayState: "BY",
    })
    expect(result.success).toBe(false)
  })

  test("maxBreakThreshold < minBreakThreshold fails", () => {
    const result = settingsSchema.safeParse({
      standardWorkMinutes: 480,
      maxWorkMinutes: 600,
      minBreakThreshold: 540,
      minBreakDuration: 30,
      maxBreakThreshold: 360,
      maxBreakDuration: 45,
      minRestPeriod: 660,
      holidayState: "BY",
    })
    expect(result.success).toBe(false)
  })

  test("empty holidayState fails", () => {
    const result = settingsSchema.safeParse({
      standardWorkMinutes: 480,
      maxWorkMinutes: 600,
      minBreakThreshold: 360,
      minBreakDuration: 30,
      maxBreakThreshold: 540,
      maxBreakDuration: 45,
      minRestPeriod: 660,
      holidayState: "",
    })
    expect(result.success).toBe(false)
  })

  test("negative minutes fails", () => {
    const result = settingsSchema.safeParse({
      standardWorkMinutes: -1,
      maxWorkMinutes: 600,
      minBreakThreshold: 360,
      minBreakDuration: 30,
      maxBreakThreshold: 540,
      maxBreakDuration: 45,
      minRestPeriod: 660,
      holidayState: "BY",
    })
    expect(result.success).toBe(false)
  })
})

describe("dateParamSchema", () => {
  test("valid date passes", () => {
    const result = dateParamSchema.safeParse({ date: "2026-03-15" })
    expect(result.success).toBe(true)
  })

  test("invalid date format fails", () => {
    const result = dateParamSchema.safeParse({ date: "March 15, 2026" })
    expect(result.success).toBe(false)
  })

  test("missing date fails", () => {
    const result = dateParamSchema.safeParse({})
    expect(result.success).toBe(false)
  })
})

describe("yearMonthSchema", () => {
  test("valid year and month passes", () => {
    const result = yearMonthSchema.safeParse({ year: 2026, month: 3 })
    expect(result.success).toBe(true)
  })

  test("string coercion works", () => {
    const result = yearMonthSchema.safeParse({ year: "2026", month: "3" })
    expect(result.success).toBe(true)
  })

  test("month 0 fails", () => {
    const result = yearMonthSchema.safeParse({ year: 2026, month: 0 })
    expect(result.success).toBe(false)
  })

  test("month 13 fails", () => {
    const result = yearMonthSchema.safeParse({ year: 2026, month: 13 })
    expect(result.success).toBe(false)
  })

  test("year below 2000 fails", () => {
    const result = yearMonthSchema.safeParse({ year: 1999, month: 6 })
    expect(result.success).toBe(false)
  })

  test("year above 2100 fails", () => {
    const result = yearMonthSchema.safeParse({ year: 2101, month: 6 })
    expect(result.success).toBe(false)
  })
})
