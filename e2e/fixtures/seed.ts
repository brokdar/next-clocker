/**
 * Build a fresh, deterministic e2e database at <dataDir>/clocker.db using the
 * real migrations. Runs under Bun (bun:sqlite), outside Next.js.
 */
import { Database } from "bun:sqlite"
import { drizzle } from "drizzle-orm/bun-sqlite"
import { migrate } from "drizzle-orm/bun-sqlite/migrator"
import HolidaysModule from "date-holidays"
import { mkdirSync, rmSync } from "fs"
import { join } from "path"
import * as schema from "@/lib/db/schema"
import {
  FIXTURE_HOLIDAY_STATE,
  FIXTURE_SETTINGS,
  FIXTURE_YEAR,
  REFERENCE_ENTRIES,
} from "./data"

const Holidays =
  typeof HolidaysModule === "function"
    ? HolidaysModule
    : ((HolidaysModule as unknown as { default: typeof HolidaysModule })
        .default ?? HolidaysModule)

export function publicHolidays(year: number, state: string): string[] {
  return new Holidays("DE", state)
    .getHolidays(year)
    .filter((h) => h.type === "public")
    .map((h) => h.date.split(" ")[0])
}

export function seedDatabase(dataDir: string): string {
  rmSync(dataDir, { recursive: true, force: true })
  mkdirSync(dataDir, { recursive: true })
  const dbPath = join(dataDir, "clocker.db")

  const sqlite = new Database(dbPath)
  sqlite.exec("PRAGMA journal_mode = WAL")
  sqlite.exec("PRAGMA foreign_keys = ON")
  const db = drizzle(sqlite, { schema })
  migrate(db, { migrationsFolder: join(process.cwd(), "drizzle") })

  db.transaction((tx) => {
    for (const [key, value] of Object.entries(FIXTURE_SETTINGS)) {
      tx.insert(schema.settings)
        .values({ key, value: String(value) })
        .run()
    }

    for (const day of publicHolidays(FIXTURE_YEAR, FIXTURE_HOLIDAY_STATE)) {
      tx.insert(schema.calendarEntry).values({ day, type: "holiday" }).run()
    }

    for (const entry of REFERENCE_ENTRIES) {
      tx.insert(schema.calendarEntry)
        .values({ day: entry.day, type: entry.type, note: entry.note ?? null })
        .run()
      for (const log of entry.logs) {
        tx.insert(schema.timeLog)
          .values({
            day: entry.day,
            type: log.type,
            start: log.start,
            end: log.end,
            pause: log.pause,
            countsAsWork: log.countsAsWork ? 1 : 0,
            location: log.location ?? null,
          })
          .run()
      }
    }
  })

  sqlite.close()
  return dbPath
}

if (import.meta.main) {
  const dataDir = process.argv[2] ?? process.env.DATA_DIR
  if (!dataDir) {
    console.error("Usage: bun e2e/fixtures/seed.ts <dataDir>")
    process.exit(1)
  }
  console.log(`[e2e] Seeded ${seedDatabase(dataDir)}`)
}
