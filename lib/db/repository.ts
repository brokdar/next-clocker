import "server-only"
import { eq, between, asc } from "drizzle-orm"
import { db } from "./index"
import { calendarEntry, timeLog, settings } from "./schema"
import type { CalendarEntryData, TimeLogData, EntryType, LogType } from "@/lib/types"

export class CalendarRepository {
  getByDate(day: string): CalendarEntryData | null {
    const result = db.query.calendarEntry
      .findFirst({
        where: eq(calendarEntry.day, day),
        with: { timeLogs: true },
      })
      .sync() as DbEntryRow | undefined

    if (!result) return null

    return toCalendarEntryData(result)
  }

  getByMonth(year: number, month: number): CalendarEntryData[] {
    const firstDay = `${year}-${String(month).padStart(2, "0")}-01`
    const lastDay = `${year}-${String(month).padStart(2, "0")}-${String(
      new Date(year, month, 0).getDate()
    ).padStart(2, "0")}`

    const results = db.query.calendarEntry
      .findMany({
        where: between(calendarEntry.day, firstDay, lastDay),
        with: { timeLogs: true },
        orderBy: [asc(calendarEntry.day)],
      })
      .sync() as DbEntryRow[]

    return results.map(toCalendarEntryData)
  }

  getByYear(year: number): CalendarEntryData[] {
    const firstDay = `${year}-01-01`
    const lastDay = `${year}-12-31`

    const results = db.query.calendarEntry
      .findMany({
        where: between(calendarEntry.day, firstDay, lastDay),
        with: { timeLogs: true },
        orderBy: [asc(calendarEntry.day)],
      })
      .sync() as DbEntryRow[]

    return results.map(toCalendarEntryData)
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
    return db.transaction((tx) => {
      tx.insert(calendarEntry)
        .values({ day: entry.day, type: entry.type })
        .onConflictDoUpdate({
          target: calendarEntry.day,
          set: { type: entry.type },
        })
        .run()

      tx.delete(timeLog).where(eq(timeLog.day, entry.day)).run()

      const insertedLogs: TimeLogData[] = entry.logs.map((log) => {
        const result = tx
          .insert(timeLog)
          .values({
            type: log.type,
            start: log.start,
            end: log.end,
            pause: log.pause,
            countsAsWork: log.countsAsWork ? 1 : 0,
            day: entry.day,
          })
          .returning()
          .get()

        return {
          id: result.id,
          type: result.type as LogType,
          start: result.start,
          end: result.end,
          pause: result.pause,
          countsAsWork: result.countsAsWork === 1,
        }
      })

      return {
        day: entry.day,
        type: entry.type,
        logs: insertedLogs,
      } satisfies CalendarEntryData
    })
  }

  deleteEntry(day: string): boolean {
    const result = db
      .delete(calendarEntry)
      .where(eq(calendarEntry.day, day))
      .run()

    return result.changes > 0
  }

  getSettings(): Record<string, string> {
    const rows = db.select().from(settings).all()
    const result: Record<string, string> = {}
    for (const row of rows) {
      result[row.key] = row.value
    }
    return result
  }

  setSetting(key: string, value: string): void {
    db.insert(settings)
      .values({ key, value })
      .onConflictDoUpdate({
        target: settings.key,
        set: { value },
      })
      .run()
  }
}

// Internal types for Drizzle query results
interface DbLogRow {
  id: number
  type: string
  start: string
  end: string | null
  pause: number
  countsAsWork: number
  day: string
}

interface DbEntryRow {
  day: string
  type: string
  timeLogs: DbLogRow[]
}

function toCalendarEntryData(row: DbEntryRow): CalendarEntryData {
  return {
    day: row.day,
    type: row.type as EntryType,
    logs: row.timeLogs.map((log) => ({
      id: log.id,
      type: log.type as LogType,
      start: log.start,
      end: log.end,
      pause: log.pause,
      countsAsWork: log.countsAsWork === 1,
    })),
  }
}
