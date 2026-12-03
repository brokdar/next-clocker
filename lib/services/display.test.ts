import { describe, it, expect } from "vitest"
import {
  isWeekend,
  isWorkDay,
  getWeekdayName,
  monthName,
  formatMinutes,
  formatTime,
  getDaysInMonth,
  getMonthRange,
  formatDayShort,
  formatDayLong,
  shiftDay,
  daysInRange,
} from "@/lib/services/display"

describe("isWeekend", () => {
  it.each([
    ["2024-11-18", false], // Monday
    ["2024-11-19", false], // Tuesday
    ["2024-11-20", false], // Wednesday
    ["2024-11-21", false], // Thursday
    ["2024-11-22", false], // Friday
    ["2024-11-23", true], // Saturday
    ["2024-11-24", true], // Sunday
    ["2024-01-01", false], // New Year 2024 (Monday)
    ["2024-02-29", false], // Leap day (Thursday)
    ["2024-12-31", false], // Year end (Tuesday)
  ])("isWeekend(%s) → %s", (day, expected) => {
    expect(isWeekend(day as string)).toBe(expected)
  })
})

describe("isWorkDay", () => {
  it.each([
    ["2024-11-18", true], // Monday
    ["2024-11-19", true], // Tuesday
    ["2024-11-20", true], // Wednesday
    ["2024-11-21", true], // Thursday
    ["2024-11-22", true], // Friday
    ["2024-11-23", false], // Saturday
    ["2024-11-24", false], // Sunday
  ])("isWorkDay(%s) → %s", (day, expected) => {
    expect(isWorkDay(day as string)).toBe(expected)
  })
})

describe("getWeekdayName", () => {
  it.each([
    ["2024-11-18", "Monday"],
    ["2024-11-19", "Tuesday"],
    ["2024-11-20", "Wednesday"],
    ["2024-11-21", "Thursday"],
    ["2024-11-22", "Friday"],
    ["2024-11-23", "Saturday"],
    ["2024-11-24", "Sunday"],
    ["2024-01-01", "Monday"],
    ["2024-02-29", "Thursday"],
    ["2024-12-25", "Wednesday"],
  ])("getWeekdayName(%s) → %s", (day, expected) => {
    expect(getWeekdayName(day)).toBe(expected)
  })
})

describe("monthName", () => {
  it.each([
    [2024, 1, "January 2024"],
    [2024, 2, "February 2024"],
    [2024, 3, "March 2024"],
    [2024, 4, "April 2024"],
    [2024, 5, "May 2024"],
    [2024, 6, "June 2024"],
    [2024, 7, "July 2024"],
    [2024, 8, "August 2024"],
    [2024, 9, "September 2024"],
    [2024, 10, "October 2024"],
    [2024, 11, "November 2024"],
    [2024, 12, "December 2024"],
    [2025, 6, "June 2025"],
    [2023, 11, "November 2023"],
  ])("monthName(%i, %i) → %s", (year, month, expected) => {
    expect(monthName(year, month)).toBe(expected)
  })
})

describe("formatMinutes", () => {
  it.each([
    [0, "00:00"],
    [90, "01:30"],
    [480, "08:00"],
    [1439, "23:59"],
    [1440, "24:00"],
    [1845, "30:45"],
    [5, "00:05"],
    [45, "00:45"],
    [6000, "100:00"],
  ])("formatMinutes(%i) → %s", (minutes, expected) => {
    expect(formatMinutes(minutes)).toBe(expected)
  })

  it("returns empty string for null", () => {
    expect(formatMinutes(null)).toBe("")
  })

  it.each([
    [-90, "-01:30"],
    [-480, "-08:00"],
    [-1439, "-23:59"],
    [-5, "-00:05"],
    [-1845, "-30:45"],
  ])("formatMinutes(%i) → %s (negative)", (minutes, expected) => {
    expect(formatMinutes(minutes)).toBe(expected)
  })
})

describe("formatTime", () => {
  it.each([
    ["09:00", "09:00"],
    ["00:00", "00:00"],
    ["23:59", "23:59"],
  ])("formatTime(%s) → %s", (time, expected) => {
    expect(formatTime(time)).toBe(expected)
  })

  it("returns empty string for null", () => {
    expect(formatTime(null)).toBe("")
  })
})

describe("getDaysInMonth", () => {
  it.each([
    [2024, 1, 31],
    [2024, 2, 29], // leap year
    [2023, 2, 28], // non-leap year
    [2024, 4, 30],
    [2024, 12, 31],
  ])("getDaysInMonth(%i, %i) → %i", (year, month, expected) => {
    expect(getDaysInMonth(year, month)).toBe(expected)
  })
})

describe("getMonthRange", () => {
  it.each([
    [2024, 1, ["2024-01-01", "2024-01-31"]],
    [2024, 2, ["2024-02-01", "2024-02-29"]], // leap year
    [2023, 2, ["2023-02-01", "2023-02-28"]], // non-leap year
    [2024, 12, ["2024-12-01", "2024-12-31"]],
  ])("getMonthRange(%i, %i) → %j", (year, month, expected) => {
    expect(getMonthRange(year as number, month as number)).toEqual(expected)
  })
})

describe("day labels", () => {
  it("formats a compact day", () => {
    expect(formatDayShort("2026-11-02")).toBe("Mon 2 Nov")
  })

  it("formats a long day for accessible names", () => {
    expect(formatDayLong("2026-11-02")).toBe("Monday, November 2")
  })
})

describe("shiftDay", () => {
  it("moves across month, year and leap-day boundaries", () => {
    expect(shiftDay("2026-03-01", -1)).toBe("2026-02-28")
    expect(shiftDay("2028-03-01", -1)).toBe("2028-02-29")
    expect(shiftDay("2026-12-31", 1)).toBe("2027-01-01")
  })

  it("is stable across the DST switch", () => {
    // Europe: clocks change on 2026-03-29 and 2026-10-25
    expect(shiftDay("2026-03-29", 1)).toBe("2026-03-30")
    expect(shiftDay("2026-10-25", -1)).toBe("2026-10-24")
  })
})

describe("daysInRange", () => {
  it("lists every day inclusively", () => {
    expect(daysInRange("2026-02-27", "2026-03-02")).toEqual([
      "2026-02-27",
      "2026-02-28",
      "2026-03-01",
      "2026-03-02",
    ])
  })

  it("is empty when start is after end", () => {
    expect(daysInRange("2026-03-02", "2026-03-01")).toEqual([])
  })
})
