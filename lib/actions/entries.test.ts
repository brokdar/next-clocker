// Ensure deterministic date handling regardless of host timezone
process.env.TZ = "UTC"

import { vi, describe, it, expect, beforeEach } from "vitest"
import type { CalendarEntryData, EntryType, LogType } from "@/lib/types"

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

// In-memory store for the mock repository
let store: Map<string, CalendarEntryData>
let nextLogId: number

// Mock the repository with an in-memory store
vi.mock("@/lib/db/repository", () => {
  class MockCalendarRepository {
    getByDate(day: string): CalendarEntryData | null {
      return store.get(day) ?? null
    }

    getByMonth(year: number, month: number): CalendarEntryData[] {
      const prefix = `${year}-${String(month).padStart(2, "0")}`
      return Array.from(store.values()).filter((e) => e.day.startsWith(prefix))
    }

    getByYear(year: number): CalendarEntryData[] {
      const prefix = `${year}-`
      return Array.from(store.values()).filter((e) => e.day.startsWith(prefix))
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
      note?: string | null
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
        note: entry.note ?? null,
      }
      store.set(entry.day, data)
      return data
    }

    saveBatch(
      entries: Array<{
        day: string
        type: EntryType
        logs: Array<{
          type: LogType
          start: string
          end: string | null
          pause: number
          countsAsWork: boolean
        }>
        note?: string | null
      }>
    ): CalendarEntryData[] {
      return entries.map((e) => this.save(e))
    }

    deleteEntry(day: string): boolean {
      return store.delete(day)
    }

    transfer(source: string, target: string, mode: "move" | "copy") {
      const src = store.get(source)
      if (!src) throw new TransferSourceMissingError(source)
      const snapshot = (day: string) => {
        const e = store.get(day)
        return {
          day,
          entry: e
            ? {
                day: e.day,
                type: e.type,
                logs: e.logs.map(({ id: _id, ...log }) => log), // eslint-disable-line @typescript-eslint/no-unused-vars
                note: e.note ?? null,
                acknowledgedViolations: e.acknowledgedViolations ?? null,
              }
            : null,
        }
      }
      const undo = [snapshot(target)]
      if (mode === "move") undo.push(snapshot(source))
      const entry = this.save({
        day: target,
        type: src.type,
        logs: src.logs,
        note: src.note,
      })
      if (mode === "move") store.delete(source)
      return { entry, undo }
    }

    restore(
      snapshots: Array<{
        day: string
        entry: Parameters<MockCalendarRepository["save"]>[0] | null
      }>
    ): void {
      for (const snap of snapshots) {
        if (snap.entry) this.save(snap.entry)
        else store.delete(snap.day)
      }
    }

    getSettings(): Record<string, string> {
      return {}
    }

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    setSetting(key: string, value: string): void {
      // no-op for tests
    }
  }

  class TransferSourceMissingError extends Error {}

  return {
    CalendarRepository: MockCalendarRepository,
    TransferSourceMissingError,
  }
})

// Mock the db module (repository imports it, but we mock repository so this just needs to exist)
vi.mock("@/lib/db", () => ({
  db: {},
  DATABASE_PATH: ":memory:",
}))

describe("entries actions", () => {
  beforeEach(() => {
    store = new Map()
    nextLogId = 1
    vi.clearAllMocks()
  })

  describe("createEntry", () => {
    it("creates a work entry with logs and returns success", async () => {
      const { createEntry } = await import("./entries")

      const result = await createEntry({
        day: "2026-03-23",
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
      expect(result.data).toBeDefined()
      expect(result.data!.day).toBe("2026-03-23")
      expect(result.data!.type).toBe("work")
      expect(result.data!.logs).toHaveLength(1)
      expect(result.data!.logs[0].start).toBe("09:00")
      expect(result.data!.logs[0].end).toBe("17:00")
      expect(result.data!.logs[0].pause).toBe(30)
    })

    it("creates a vacation entry without logs", async () => {
      const { createEntry } = await import("./entries")

      const result = await createEntry({
        day: "2026-03-24",
        type: "vacation",
        logs: [],
      })

      expect(result.success).toBe(true)
      expect(result.data).toBeDefined()
      expect(result.data!.day).toBe("2026-03-24")
      expect(result.data!.type).toBe("vacation")
      expect(result.data!.logs).toHaveLength(0)
    })

    it("rejects invalid date format", async () => {
      const { createEntry } = await import("./entries")

      const result = await createEntry({
        day: "not-a-date",
        type: "work",
        logs: [],
      })

      expect(result.success).toBe(false)
      expect(result.error).toBeDefined()
    })

    it("rejects non-work entry with logs", async () => {
      const { createEntry } = await import("./entries")

      const result = await createEntry({
        day: "2026-03-24",
        type: "vacation",
        logs: [
          {
            type: "work",
            start: "09:00",
            end: "17:00",
            pause: 0,
            countsAsWork: false,
          },
        ],
      })

      expect(result.success).toBe(false)
      expect(result.error).toBe("Only work entries can have time logs")
    })

    it("creates a work entry with multiple logs", async () => {
      const { createEntry } = await import("./entries")

      const result = await createEntry({
        day: "2026-03-23",
        type: "work",
        logs: [
          {
            type: "work",
            start: "09:00",
            end: "12:00",
            pause: 0,
            countsAsWork: false,
          },
          {
            type: "work",
            start: "13:00",
            end: "17:00",
            pause: 0,
            countsAsWork: false,
          },
        ],
      })

      expect(result.success).toBe(true)
      expect(result.data!.logs).toHaveLength(2)
    })

    it("rejects overlapping time logs", async () => {
      const { createEntry } = await import("./entries")

      const result = await createEntry({
        day: "2026-03-23",
        type: "work",
        logs: [
          {
            type: "work",
            start: "09:00",
            end: "13:00",
            pause: 0,
            countsAsWork: false,
          },
          {
            type: "work",
            start: "12:00",
            end: "17:00",
            pause: 0,
            countsAsWork: false,
          },
        ],
      })

      expect(result.success).toBe(false)
      expect(result.error).toBe("Time logs must not overlap")
    })

    it("revalidates calendar paths after success", async () => {
      const { createEntry } = await import("./entries")

      await createEntry({
        day: "2026-03-23",
        type: "vacation",
        logs: [],
      })

      expect(mockRevalidatePath).toHaveBeenCalledWith("/calendar", "page")
      expect(mockRevalidatePath).toHaveBeenCalledWith("/entries", "page")
    })
  })

  describe("updateEntry", () => {
    it("updates an existing entry by changing type and logs", async () => {
      const { createEntry, updateEntry } = await import("./entries")

      // Create initial entry
      await createEntry({
        day: "2026-03-23",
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

      // Update with different logs
      const result = await updateEntry({
        day: "2026-03-23",
        type: "work",
        logs: [
          {
            type: "work",
            start: "08:00",
            end: "16:00",
            pause: 45,
            countsAsWork: false,
          },
        ],
      })

      expect(result.success).toBe(true)
      expect(result.data!.day).toBe("2026-03-23")
      expect(result.data!.logs).toHaveLength(1)
      expect(result.data!.logs[0].start).toBe("08:00")
      expect(result.data!.logs[0].end).toBe("16:00")
      expect(result.data!.logs[0].pause).toBe(45)
    })

    it("replaces the entry in the store (upsert behavior)", async () => {
      const { createEntry, updateEntry } = await import("./entries")

      await createEntry({
        day: "2026-03-23",
        type: "work",
        logs: [
          {
            type: "work",
            start: "09:00",
            end: "12:00",
            pause: 0,
            countsAsWork: false,
          },
          {
            type: "work",
            start: "13:00",
            end: "17:00",
            pause: 0,
            countsAsWork: false,
          },
        ],
      })

      // Update to single log
      const result = await updateEntry({
        day: "2026-03-23",
        type: "work",
        logs: [
          {
            type: "work",
            start: "08:00",
            end: "16:00",
            pause: 30,
            countsAsWork: false,
          },
        ],
      })

      expect(result.success).toBe(true)
      expect(result.data!.logs).toHaveLength(1)

      // Verify the store only has the updated version
      expect(store.get("2026-03-23")!.logs).toHaveLength(1)
    })
  })

  describe("deleteEntry", () => {
    it("deletes an existing entry", async () => {
      const { createEntry, deleteEntry } = await import("./entries")

      await createEntry({
        day: "2026-03-23",
        type: "vacation",
        logs: [],
      })

      const result = await deleteEntry("2026-03-23")
      expect(result.success).toBe(true)

      // Verify it's gone from the store
      expect(store.has("2026-03-23")).toBe(false)
    })

    it("verifies deletion by confirming copy fails for deleted entry", async () => {
      const { createEntry, deleteEntry, copyEntry } = await import("./entries")

      await createEntry({
        day: "2026-03-23",
        type: "vacation",
        logs: [],
      })

      await deleteEntry("2026-03-23")

      const copyResult = await copyEntry("2026-03-24", "2026-03-23")
      expect(copyResult.success).toBe(false)
      expect(copyResult.error).toBe("Source entry not found")
    })

    it("returns error for invalid date format", async () => {
      const { deleteEntry } = await import("./entries")

      const result = await deleteEntry("bad-date")
      expect(result.success).toBe(false)
      expect(result.error).toBeDefined()
    })
  })

  describe("copyEntry", () => {
    it("copies entry from source to target date", async () => {
      const { createEntry, copyEntry } = await import("./entries")

      await createEntry({
        day: "2026-03-23",
        type: "work",
        logs: [
          {
            type: "work",
            start: "09:00",
            end: "17:00",
            pause: 30,
            countsAsWork: true,
          },
        ],
      })

      const result = await copyEntry("2026-03-24", "2026-03-23")

      expect(result.success).toBe(true)
      expect(result.data).toBeDefined()
      const entry = result.data!.entry
      expect(entry.day).toBe("2026-03-24")
      expect(entry.type).toBe("work")
      expect(entry.logs).toHaveLength(1)
      expect(entry.logs[0].start).toBe("09:00")
      expect(entry.logs[0].end).toBe("17:00")
      expect(entry.logs[0].pause).toBe(30)
      expect(entry.logs[0].countsAsWork).toBe(true)
      // Undo of a copy clears the (previously empty) target only
      expect(result.data!.undo).toEqual([{ day: "2026-03-24", entry: null }])
    })

    it("returns error when source entry does not exist", async () => {
      const { copyEntry } = await import("./entries")

      const result = await copyEntry("2026-03-24", "2026-03-23")

      expect(result.success).toBe(false)
      expect(result.error).toBe("Source entry not found")
    })

    it("returns error for invalid target date", async () => {
      const { copyEntry } = await import("./entries")

      const result = await copyEntry("bad-date", "2026-03-23")

      expect(result.success).toBe(false)
      expect(result.error).toBe("Invalid target date")
    })

    it("returns error for invalid source date", async () => {
      const { copyEntry } = await import("./entries")

      const result = await copyEntry("2026-03-24", "bad-date")

      expect(result.success).toBe(false)
      expect(result.error).toBe("Invalid source date")
    })

    it("does not modify the source entry", async () => {
      const { createEntry, copyEntry } = await import("./entries")

      await createEntry({
        day: "2026-03-23",
        type: "work",
        logs: [
          {
            type: "work",
            start: "09:00",
            end: "17:00",
            pause: 0,
            countsAsWork: false,
          },
        ],
      })

      await copyEntry("2026-03-24", "2026-03-23")

      const source = store.get("2026-03-23")
      expect(source).toBeDefined()
      expect(source!.day).toBe("2026-03-23")
      expect(source!.logs).toHaveLength(1)
    })
  })

  describe("moveEntry", () => {
    const workDay = (day: string, start = "09:00") => ({
      day,
      type: "work" as const,
      logs: [
        {
          type: "work" as const,
          start,
          end: "17:00",
          pause: 30,
          countsAsWork: false,
        },
      ],
      note: "client visit",
    })

    it("moves the entry and leaves the source day empty", async () => {
      const { createEntry, moveEntry } = await import("./entries")
      await createEntry(workDay("2026-03-23"))

      const result = await moveEntry("2026-03-25", "2026-03-23")

      expect(result.success).toBe(true)
      expect(store.has("2026-03-23")).toBe(false)
      const moved = store.get("2026-03-25")!
      expect(moved.logs[0].start).toBe("09:00")
      expect(moved.note).toBe("client visit")
      expect(mockRevalidatePath).toHaveBeenCalled()
    })

    it("replaces an occupied target and can be undone exactly", async () => {
      const { createEntry, moveEntry, restoreEntries } =
        await import("./entries")
      await createEntry(workDay("2026-03-23", "08:00"))
      await createEntry({ day: "2026-03-25", type: "vacation", logs: [] })

      const result = await moveEntry("2026-03-25", "2026-03-23")
      expect(result.success).toBe(true)
      expect(store.get("2026-03-25")!.type).toBe("work")

      const undo = await restoreEntries(result.data!.undo)
      expect(undo.success).toBe(true)
      expect(store.get("2026-03-25")!.type).toBe("vacation")
      expect(store.get("2026-03-23")!.logs[0].start).toBe("08:00")
    })

    it("refuses to move a public holiday", async () => {
      const { createEntry, moveEntry } = await import("./entries")
      await createEntry({ day: "2026-04-03", type: "holiday", logs: [] })

      const result = await moveEntry("2026-04-06", "2026-04-03")

      expect(result.success).toBe(false)
      expect(store.has("2026-04-03")).toBe(true)
      expect(store.has("2026-04-06")).toBe(false)
    })

    it("allows copying a public holiday", async () => {
      const { createEntry, copyEntry } = await import("./entries")
      await createEntry({ day: "2026-04-03", type: "holiday", logs: [] })

      const result = await copyEntry("2026-04-06", "2026-04-03")

      expect(result.success).toBe(true)
      expect(store.get("2026-04-06")!.type).toBe("holiday")
    })

    it("rejects moving a day onto itself", async () => {
      const { createEntry, moveEntry } = await import("./entries")
      await createEntry(workDay("2026-03-23"))

      const result = await moveEntry("2026-03-23", "2026-03-23")

      expect(result.success).toBe(false)
      expect(store.has("2026-03-23")).toBe(true)
    })

    it("returns an error when the source is empty", async () => {
      const { moveEntry } = await import("./entries")

      const result = await moveEntry("2026-03-25", "2026-03-23")

      expect(result.success).toBe(false)
      expect(result.error).toBe("Source entry not found")
    })
  })

  describe("restoreEntries", () => {
    it("rejects malformed snapshots", async () => {
      const { restoreEntries } = await import("./entries")

      const result = await restoreEntries([{ day: "nope", entry: null }])

      expect(result.success).toBe(false)
    })

    it("rejects a snapshot whose entry belongs to another day", async () => {
      const { restoreEntries } = await import("./entries")

      const result = await restoreEntries([
        {
          day: "2026-03-23",
          entry: { day: "2026-03-24", type: "sick", logs: [] },
        },
      ])

      expect(result.success).toBe(false)
      expect(store.size).toBe(0)
    })
  })

  describe("createVacationBatch", () => {
    it("creates vacation entries for weekdays in date range, skipping weekends", async () => {
      const { createVacationBatch } = await import("./entries")

      // 2026-03-23 (Mon) to 2026-03-29 (Sun) = 5 weekdays
      const result = await createVacationBatch("2026-03-23", "2026-03-29")

      expect(result.success).toBe(true)
      expect(result.data).toBe(5) // Mon-Fri
    })

    it("skips dates that already have entries", async () => {
      const { createEntry, createVacationBatch } = await import("./entries")

      // Create an existing entry on Wednesday
      await createEntry({
        day: "2026-03-25",
        type: "work",
        logs: [
          {
            type: "work",
            start: "09:00",
            end: "17:00",
            pause: 0,
            countsAsWork: false,
          },
        ],
      })

      // 2026-03-23 (Mon) to 2026-03-27 (Fri) = 5 weekdays, 1 existing
      const result = await createVacationBatch("2026-03-23", "2026-03-27")

      expect(result.success).toBe(true)
      expect(result.data).toBe(4) // 5 weekdays minus 1 existing
    })

    it("returns error for invalid date range", async () => {
      const { createVacationBatch } = await import("./entries")

      // end before start
      const result = await createVacationBatch("2026-03-27", "2026-03-23")

      expect(result.success).toBe(false)
      expect(result.error).toBeDefined()
    })

    it("creates zero entries for a weekend-only range", async () => {
      const { createVacationBatch } = await import("./entries")

      // 2026-03-28 (Sat) to 2026-03-29 (Sun)
      const result = await createVacationBatch("2026-03-28", "2026-03-29")

      expect(result.success).toBe(true)
      expect(result.data).toBe(0)
    })

    it("creates all entries as vacation type", async () => {
      const { createVacationBatch } = await import("./entries")

      // Single weekday
      await createVacationBatch("2026-03-23", "2026-03-23")

      const entry = store.get("2026-03-23")
      expect(entry).toBeDefined()
      expect(entry!.type).toBe("vacation")
      expect(entry!.logs).toHaveLength(0)
    })
  })

  describe("createBulkEntries", () => {
    it("creates entries for weekdays, reporting skipped weekends", async () => {
      const { createBulkEntries } = await import("./entries")

      // 2026-03-23 (Mon) to 2026-03-29 (Sun): 5 weekdays + 2 weekend
      const result = await createBulkEntries({
        type: "sick",
        startDate: "2026-03-23",
        endDate: "2026-03-29",
        note: null,
      })

      expect(result.success).toBe(true)
      expect(result.data!.created).toBe(5)
      expect(result.data!.skippedWeekends).toBe(2)
      expect(result.data!.skippedExisting).toBe(0)
      expect(result.data!.createdDates).toHaveLength(5)
    })

    it("applies the chosen entry type to every created day", async () => {
      const { createBulkEntries } = await import("./entries")

      await createBulkEntries({
        type: "holiday",
        startDate: "2026-03-23",
        endDate: "2026-03-25",
        note: null,
      })

      expect(store.get("2026-03-23")!.type).toBe("holiday")
      expect(store.get("2026-03-24")!.type).toBe("holiday")
      expect(store.get("2026-03-25")!.type).toBe("holiday")
    })

    it("skips days that already have entries", async () => {
      const { createEntry, createBulkEntries } = await import("./entries")

      await createEntry({
        day: "2026-03-25",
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

      const result = await createBulkEntries({
        type: "vacation",
        startDate: "2026-03-23",
        endDate: "2026-03-27",
        note: null,
      })

      expect(result.success).toBe(true)
      expect(result.data!.created).toBe(4)
      expect(result.data!.skippedExisting).toBe(1)
      expect(result.data!.skippedExistingDates).toContain("2026-03-25")
      // Existing entry must be preserved
      expect(store.get("2026-03-25")!.type).toBe("work")
    })

    it("rejects reversed date range", async () => {
      const { createBulkEntries } = await import("./entries")

      const result = await createBulkEntries({
        type: "vacation",
        startDate: "2026-03-27",
        endDate: "2026-03-23",
        note: null,
      })

      expect(result.success).toBe(false)
      expect(result.error).toBeDefined()
    })

    it("rejects work type (non-work only)", async () => {
      const { createBulkEntries } = await import("./entries")

      const result = await createBulkEntries({
        // @ts-expect-error — runtime validation check
        type: "work",
        startDate: "2026-03-23",
        endDate: "2026-03-24",
        note: null,
      })

      expect(result.success).toBe(false)
    })

    it("returns 0 created for a weekend-only range", async () => {
      const { createBulkEntries } = await import("./entries")

      const result = await createBulkEntries({
        type: "flextime",
        startDate: "2026-03-28",
        endDate: "2026-03-29",
        note: null,
      })

      expect(result.success).toBe(true)
      expect(result.data!.created).toBe(0)
      expect(result.data!.skippedWeekends).toBe(2)
    })

    it("persists note on every created entry", async () => {
      const { createBulkEntries } = await import("./entries")

      await createBulkEntries({
        type: "vacation",
        startDate: "2026-03-23",
        endDate: "2026-03-24",
        note: "Spring break",
      })

      expect(store.get("2026-03-23")!.note).toBe("Spring break")
      expect(store.get("2026-03-24")!.note).toBe("Spring break")
    })
  })

  describe("getBulkEntryPreview", () => {
    it("classifies dates into eligible / weekend / existing", async () => {
      const { createEntry, getBulkEntryPreview } = await import("./entries")

      await createEntry({
        day: "2026-03-25",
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

      // 2026-03-23 Mon, 24 Tue, 25 Wed (existing), 26 Thu, 27 Fri, 28 Sat, 29 Sun
      const result = await getBulkEntryPreview({
        startDate: "2026-03-23",
        endDate: "2026-03-29",
      })

      expect(result.success).toBe(true)
      expect(result.data!.eligible).toEqual([
        "2026-03-23",
        "2026-03-24",
        "2026-03-26",
        "2026-03-27",
      ])
      expect(result.data!.skippedExisting).toEqual(["2026-03-25"])
      expect(result.data!.skippedWeekends).toEqual(["2026-03-28", "2026-03-29"])
    })
  })
})
