import "server-only"
import { eq, between, asc } from "drizzle-orm"
import { db } from "./index"
import { calendarEntry, timeLog, settings } from "./schema"
import type * as schema from "./schema"
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3"
import type {
  CalendarEntryData,
  DaySnapshot,
  EntryInput,
  TransferMode,
  TimeLogData,
  EntryType,
  LogType,
  LocationType,
} from "@/lib/types"

type DB = BetterSQLite3Database<typeof schema>
type Tx = Parameters<Parameters<DB["transaction"]>[0]>[0]

interface SaveEntryInput {
  day: string
  type: EntryType
  logs: Array<{
    type: LogType
    start: string
    end: string | null
    pause: number
    countsAsWork: boolean
    location?: LocationType | null
  }>
  note?: string | null
  acknowledgedViolations?: string[] | null
}

function saveEntryWithinTx(tx: Tx, entry: SaveEntryInput): CalendarEntryData {
  const ackJson = entry.acknowledgedViolations
    ? JSON.stringify(entry.acknowledgedViolations)
    : null

  tx.insert(calendarEntry)
    .values({
      day: entry.day,
      type: entry.type,
      note: entry.note ?? null,
      acknowledgedViolations: ackJson,
    })
    .onConflictDoUpdate({
      target: calendarEntry.day,
      set: {
        type: entry.type,
        note: entry.note ?? null,
        acknowledgedViolations: ackJson,
      },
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
        location: log.location ?? null,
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
      location: result.location as LocationType | null,
    }
  })

  return {
    day: entry.day,
    type: entry.type,
    logs: insertedLogs,
    note: entry.note ?? null,
    acknowledgedViolations: entry.acknowledgedViolations ?? null,
  }
}

function getByDateWithinTx(tx: Tx, day: string): CalendarEntryData | null {
  const result = tx.query.calendarEntry
    .findFirst({
      where: eq(calendarEntry.day, day),
      with: { timeLogs: true },
    })
    .sync() as DbEntryRow | undefined
  return result ? toCalendarEntryData(result) : null
}

function toEntryInput(entry: CalendarEntryData): EntryInput {
  return {
    day: entry.day,
    type: entry.type,
    logs: entry.logs.map((log) => ({
      type: log.type,
      start: log.start,
      end: log.end,
      pause: log.pause,
      countsAsWork: log.countsAsWork,
      location: log.location ?? null,
    })),
    note: entry.note ?? null,
    acknowledgedViolations: entry.acknowledgedViolations ?? null,
  }
}

export class TransferSourceMissingError extends Error {
  constructor(day: string) {
    super(`No entry on ${day}`)
    this.name = "TransferSourceMissingError"
  }
}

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

  save(entry: SaveEntryInput): CalendarEntryData {
    return db.transaction((tx) => saveEntryWithinTx(tx, entry))
  }

  saveBatch(entries: SaveEntryInput[]): CalendarEntryData[] {
    return db.transaction((tx) => entries.map((e) => saveEntryWithinTx(tx, e)))
  }

  /**
   * Copy or move the entry of `source` onto `target` in one transaction,
   * replacing whatever `target` held. Acknowledged compliance violations stay
   * with the original day. Returns the saved entry and the prior state of
   * every touched day, so the caller can undo the transfer.
   */
  transfer(
    source: string,
    target: string,
    mode: TransferMode
  ): { entry: CalendarEntryData; undo: DaySnapshot[] } {
    return db.transaction((tx) => {
      const sourceEntry = getByDateWithinTx(tx, source)
      if (!sourceEntry) throw new TransferSourceMissingError(source)
      const targetEntry = getByDateWithinTx(tx, target)

      const undo: DaySnapshot[] = [
        { day: target, entry: targetEntry ? toEntryInput(targetEntry) : null },
      ]
      if (mode === "move") {
        undo.push({ day: source, entry: toEntryInput(sourceEntry) })
      }

      const entry = saveEntryWithinTx(tx, {
        ...toEntryInput(sourceEntry),
        day: target,
        acknowledgedViolations: null,
      })
      if (mode === "move") {
        tx.delete(calendarEntry).where(eq(calendarEntry.day, source)).run()
      }
      return { entry, undo }
    })
  }

  /** Put days back exactly as captured; an empty snapshot clears the day. */
  restore(snapshots: DaySnapshot[]): void {
    db.transaction((tx) => {
      for (const snap of snapshots) {
        if (snap.entry) {
          saveEntryWithinTx(tx, snap.entry)
        } else {
          tx.delete(calendarEntry).where(eq(calendarEntry.day, snap.day)).run()
        }
      }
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
  location: string | null
  day: string
}

interface DbEntryRow {
  day: string
  type: string
  note: string | null
  acknowledgedViolations: string | null
  timeLogs: DbLogRow[]
}

function toCalendarEntryData(row: DbEntryRow): CalendarEntryData {
  let ackViolations: string[] | null = null
  if (row.acknowledgedViolations) {
    try {
      ackViolations = JSON.parse(row.acknowledgedViolations)
    } catch {
      ackViolations = null
    }
  }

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
      location: log.location as LocationType | null,
    })),
    note: row.note,
    acknowledgedViolations: ackViolations,
  }
}
