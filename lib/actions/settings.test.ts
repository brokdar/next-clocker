import { vi, describe, it, expect, beforeEach } from "vitest"
import type { EntryType, LogType, CalendarEntryData } from "@/lib/types"

// Mock server-only (it throws outside server context)
vi.mock("server-only", () => ({}))

// Mock next/cache
const mockRevalidatePath = vi.fn()
vi.mock("next/cache", () => ({
  revalidatePath: mockRevalidatePath,
}))

// Mock the logger
vi.mock("@/lib/logger", () => ({
  actionsLogger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() },
  calendarLogger: {
    info: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
    debug: vi.fn(),
  },
  default: { info: vi.fn(), error: vi.fn() },
}))

// Mock holidays module (used by settings via reloadHolidays -> loadPublicHolidays)
vi.mock("@/lib/holidays", () => ({
  getGermanHolidays: vi.fn(() => new Map()),
}))

// In-memory stores for the mock repository
let settingsStore: Map<string, string>
let entryStore: Map<string, CalendarEntryData>
let nextLogId: number

// Mock the repository with an in-memory store
vi.mock("@/lib/db/repository", () => {
  class MockCalendarRepository {
    getByDate(day: string): CalendarEntryData | null {
      return entryStore.get(day) ?? null
    }

    getByYear(year: number): CalendarEntryData[] {
      const prefix = `${year}-`
      return Array.from(entryStore.values()).filter((e) =>
        e.day.startsWith(prefix)
      )
    }

    save(entry: {
      day: string
      type: EntryType
      logs: Array<{
        type: LogType
        start: string
        end: string | null
        pause: number
        countsAsWork: boolean
      }>
    }): CalendarEntryData {
      const data: CalendarEntryData = {
        day: entry.day,
        type: entry.type,
        logs: entry.logs.map((log) => ({
          id: nextLogId++,
          type: log.type,
          start: log.start,
          end: log.end,
          pause: log.pause,
          countsAsWork: log.countsAsWork,
        })),
      }
      entryStore.set(entry.day, data)
      return data
    }

    deleteEntry(day: string): boolean {
      return entryStore.delete(day)
    }

    getSettings(): Record<string, string> {
      const result: Record<string, string> = {}
      for (const [key, value] of settingsStore) {
        result[key] = value
      }
      return result
    }

    setSetting(key: string, value: string): void {
      settingsStore.set(key, value)
    }
  }

  return { CalendarRepository: MockCalendarRepository }
})

// Mock the db module (repository imports it, but we mock repository)
vi.mock("@/lib/db", () => ({
  db: {},
  DATABASE_PATH: ":memory:",
}))

describe("settings actions", () => {
  beforeEach(() => {
    settingsStore = new Map()
    entryStore = new Map()
    nextLogId = 1
    vi.clearAllMocks()
  })

  describe("getSettings", () => {
    it("returns default settings when DB is empty", async () => {
      const { getSettings } = await import("./settings")
      const { DEFAULT_SETTINGS } = await import("@/lib/types")

      const result = await getSettings()

      expect(result.success).toBe(true)
      expect(result.data).toBeDefined()
      expect(result.data!.standardWorkMinutes).toBe(
        DEFAULT_SETTINGS.standardWorkMinutes
      )
      expect(result.data!.maxWorkMinutes).toBe(DEFAULT_SETTINGS.maxWorkMinutes)
      expect(result.data!.minBreakThreshold).toBe(
        DEFAULT_SETTINGS.minBreakThreshold
      )
      expect(result.data!.minBreakDuration).toBe(
        DEFAULT_SETTINGS.minBreakDuration
      )
      expect(result.data!.maxBreakThreshold).toBe(
        DEFAULT_SETTINGS.maxBreakThreshold
      )
      expect(result.data!.maxBreakDuration).toBe(
        DEFAULT_SETTINGS.maxBreakDuration
      )
      expect(result.data!.minRestPeriod).toBe(DEFAULT_SETTINGS.minRestPeriod)
      expect(result.data!.holidayState).toBe(DEFAULT_SETTINGS.holidayState)
    })

    it("returns stored settings merged with defaults", async () => {
      const { getSettings } = await import("./settings")

      // Insert partial settings directly
      settingsStore.set("standardWorkMinutes", "420")
      settingsStore.set("holidayState", "BY")

      const result = await getSettings()

      expect(result.success).toBe(true)
      expect(result.data!.standardWorkMinutes).toBe(420)
      expect(result.data!.holidayState).toBe("BY")
      // Other settings should be defaults
      expect(result.data!.maxWorkMinutes).toBe(600)
      expect(result.data!.minBreakDuration).toBe(30)
    })
  })

  describe("updateSettings", () => {
    it("writes settings to DB and they can be read back", async () => {
      const { getSettings, updateSettings } = await import("./settings")

      const newSettings = {
        standardWorkMinutes: 450,
        maxWorkMinutes: 600,
        minBreakThreshold: 360,
        minBreakDuration: 30,
        maxBreakThreshold: 540,
        maxBreakDuration: 45,
        minRestPeriod: 660,
        holidayState: "NW",
        defaultPauseMinutes: 45,
      }

      const updateResult = await updateSettings(newSettings)
      expect(updateResult.success).toBe(true)

      const readResult = await getSettings()
      expect(readResult.success).toBe(true)
      expect(readResult.data!.standardWorkMinutes).toBe(450)
      expect(readResult.data!.holidayState).toBe("NW")
      expect(readResult.data!.maxWorkMinutes).toBe(600)
    })

    it("rejects settings where maxWork < standardWork", async () => {
      const { updateSettings } = await import("./settings")

      const result = await updateSettings({
        standardWorkMinutes: 600,
        maxWorkMinutes: 480, // less than standard
        minBreakThreshold: 360,
        minBreakDuration: 30,
        maxBreakThreshold: 540,
        maxBreakDuration: 45,
        minRestPeriod: 660,
        holidayState: "BW",
        defaultPauseMinutes: 45,
      })

      expect(result.success).toBe(false)
      expect(result.error).toBe("Max work hours must be >= standard work hours")
    })

    it("rejects settings where maxBreakThreshold < minBreakThreshold", async () => {
      const { updateSettings } = await import("./settings")

      const result = await updateSettings({
        standardWorkMinutes: 480,
        maxWorkMinutes: 600,
        minBreakThreshold: 540,
        minBreakDuration: 30,
        maxBreakThreshold: 360, // less than min
        maxBreakDuration: 45,
        minRestPeriod: 660,
        holidayState: "BW",
        defaultPauseMinutes: 45,
      })

      expect(result.success).toBe(false)
      expect(result.error).toBe(
        "Max break threshold must be >= min break threshold"
      )
    })

    it("updates existing settings without losing other values", async () => {
      const { getSettings, updateSettings } = await import("./settings")

      // Set initial settings
      await updateSettings({
        standardWorkMinutes: 480,
        maxWorkMinutes: 600,
        minBreakThreshold: 360,
        minBreakDuration: 30,
        maxBreakThreshold: 540,
        maxBreakDuration: 45,
        minRestPeriod: 660,
        holidayState: "BW",
        defaultPauseMinutes: 45,
      })

      // Update with different values
      await updateSettings({
        standardWorkMinutes: 450,
        maxWorkMinutes: 600,
        minBreakThreshold: 360,
        minBreakDuration: 30,
        maxBreakThreshold: 540,
        maxBreakDuration: 45,
        minRestPeriod: 660,
        holidayState: "BY",
        defaultPauseMinutes: 45,
      })

      const result = await getSettings()
      expect(result.success).toBe(true)
      expect(result.data!.standardWorkMinutes).toBe(450)
      expect(result.data!.holidayState).toBe("BY")
      expect(result.data!.maxWorkMinutes).toBe(600)
    })

    it("revalidates paths after successful update", async () => {
      const { updateSettings } = await import("./settings")

      await updateSettings({
        standardWorkMinutes: 480,
        maxWorkMinutes: 600,
        minBreakThreshold: 360,
        minBreakDuration: 30,
        maxBreakThreshold: 540,
        maxBreakDuration: 45,
        minRestPeriod: 660,
        holidayState: "BW",
        defaultPauseMinutes: 45,
      })

      expect(mockRevalidatePath).toHaveBeenCalledWith("/calendar", "page")
      expect(mockRevalidatePath).toHaveBeenCalledWith("/settings", "page")
    })

    it("does not revalidate paths when validation fails", async () => {
      const { updateSettings } = await import("./settings")

      await updateSettings({
        standardWorkMinutes: 600,
        maxWorkMinutes: 480,
        minBreakThreshold: 360,
        minBreakDuration: 30,
        maxBreakThreshold: 540,
        maxBreakDuration: 45,
        minRestPeriod: 660,
        holidayState: "BW",
        defaultPauseMinutes: 45,
      })

      expect(mockRevalidatePath).not.toHaveBeenCalled()
    })
  })
})
