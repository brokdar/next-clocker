import { vi, describe, it, expect, beforeEach, afterEach } from "vitest"
import Database from "better-sqlite3"
import { drizzle } from "drizzle-orm/better-sqlite3"
import { migrate } from "drizzle-orm/better-sqlite3/migrator"
import { mkdtempSync, rmSync, writeFileSync } from "fs"
import { tmpdir } from "os"
import { join } from "path"
import * as schema from "./schema"

vi.mock("server-only", () => ({}))

// A real file database in WAL mode, like the app's: the bugs this guards
// against only show up with uncheckpointed WAL content.
const holder = vi.hoisted(() => ({ sqlite: null as unknown }))
vi.mock("./index", () => ({
  get sqlite() {
    return holder.sqlite
  },
}))

const { exportDatabase, restoreDatabase } = await import("./backup")

let dir: string
let live: Database.Database

function openMigrated(path: string): Database.Database {
  const sqlite = new Database(path)
  sqlite.pragma("journal_mode = WAL")
  sqlite.pragma("foreign_keys = ON")
  migrate(drizzle(sqlite, { schema }), {
    migrationsFolder: join(process.cwd(), "drizzle"),
  })
  return sqlite
}

function addWorkDay(db: Database.Database, day: string, location: string) {
  db.prepare("INSERT INTO calendarEntry (day, type) VALUES (?, 'work')").run(
    day
  )
  db.prepare(
    "INSERT INTO timeLog (type, start, end, pause, countsAsWork, location, day) VALUES ('work', '08:00', '16:30', 30, 0, ?, ?)"
  ).run(location, day)
}

const days = (db: Database.Database) =>
  (
    db.prepare("SELECT day FROM calendarEntry ORDER BY day").all() as {
      day: string
    }[]
  ).map((r) => r.day)

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "clocker-backup-test-"))
  live = openMigrated(join(dir, "clocker.db"))
  holder.sqlite = live
})

afterEach(() => {
  live.close()
  rmSync(dir, { recursive: true, force: true })
})

describe("exportDatabase", () => {
  it("includes writes that are still in the WAL", () => {
    addWorkDay(live, "2025-09-01", "home")
    // Opened as a file, exactly like a downloaded backup
    const backupPath = join(dir, "backup.db")
    writeFileSync(backupPath, exportDatabase())
    const snapshot = new Database(backupPath, { readonly: true })
    expect(days(snapshot)).toEqual(["2025-09-01"])
    snapshot.close()
  })
})

describe("restoreDatabase", () => {
  it("replaces all data with the source's, keeping ids", () => {
    addWorkDay(live, "2025-09-15", "office")
    live
      .prepare(
        "INSERT INTO settings (key, value) VALUES ('holidayState', 'BW')"
      )
      .run()

    const sourcePath = join(dir, "source.db")
    const source = openMigrated(sourcePath)
    addWorkDay(source, "2025-03-03", "customer")
    source
      .prepare(
        "INSERT INTO settings (key, value) VALUES ('holidayState', 'BY')"
      )
      .run()
    source.close()

    restoreDatabase(sourcePath)

    expect(days(live)).toEqual(["2025-03-03"])
    expect(live.prepare("SELECT location FROM timeLog").all()).toEqual([
      { location: "customer" },
    ])
    expect(live.prepare("SELECT value FROM settings").all()).toEqual([
      { value: "BY" },
    ])
  })

  it("restores the round trip of an export", () => {
    addWorkDay(live, "2025-09-01", "home")
    const backupPath = join(dir, "backup.db")
    writeFileSync(backupPath, exportDatabase())

    addWorkDay(live, "2025-09-15", "office")
    restoreDatabase(backupPath)

    expect(days(live)).toEqual(["2025-09-01"])
  })

  it("copies only shared columns from an older schema", () => {
    const sourcePath = join(dir, "old.db")
    const old = new Database(sourcePath)
    old.exec(`
      CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
      CREATE TABLE calendarEntry (day TEXT PRIMARY KEY, type TEXT NOT NULL);
      CREATE TABLE timeLog (id INTEGER PRIMARY KEY, type TEXT NOT NULL,
        start TEXT NOT NULL, end TEXT, pause INTEGER NOT NULL DEFAULT 0,
        countsAsWork INTEGER NOT NULL DEFAULT 0, day TEXT NOT NULL);
      INSERT INTO calendarEntry VALUES ('2025-02-03', 'work');
      INSERT INTO timeLog VALUES (7, 'work', '09:00', '17:00', 30, 0, '2025-02-03');
    `)
    old.close()

    restoreDatabase(sourcePath)

    expect(live.prepare("SELECT id, day, location FROM timeLog").all()).toEqual(
      [{ id: 7, day: "2025-02-03", location: null }]
    )
  })

  it("leaves the data untouched when the source is inconsistent", () => {
    addWorkDay(live, "2025-09-15", "office")
    const sourcePath = join(dir, "broken.db")
    const broken = openMigrated(sourcePath)
    broken.pragma("foreign_keys = OFF")
    // A time log whose day doesn't exist violates the foreign key
    broken
      .prepare(
        "INSERT INTO timeLog (type, start, end, pause, countsAsWork, day) VALUES ('work', '08:00', '12:00', 0, 0, '2025-01-01')"
      )
      .run()
    broken.close()

    expect(() => restoreDatabase(sourcePath)).toThrow()
    expect(days(live)).toEqual(["2025-09-15"])
  })
})
