#!/usr/bin/env bun
/**
 * Migrate a legacy Python clocker SQLite database to the new format.
 *
 * Usage:
 *   bun scripts/migrate-legacy.ts <legacy.db> [target.db]
 *
 * The target defaults to data/clocker.db. The target DB must already
 * have the correct schema (run `bun db:migrate` or start the app first).
 * Pass --force to overwrite existing data in the target.
 */

import { Database } from "bun:sqlite"
import { existsSync } from "fs"
import { join } from "path"

const VALID_ENTRY_TYPES = new Set([
  "work",
  "vacation",
  "holiday",
  "sick",
  "flextime",
])
const VALID_LOG_TYPES = new Set(["work", "travel"])

// ---------------------------------------------------------------------------
// Conversion helpers
// ---------------------------------------------------------------------------

function convertTime(time: string | null): string | null {
  if (time == null) return null
  // "08:00:00.000000" → "08:00"
  return time.slice(0, 5)
}

function convertPause(pause: string | number | null): number {
  if (pause == null || pause === 0 || pause === "0") return 0

  if (typeof pause === "number") {
    // Stored as raw seconds
    return Math.round(pause / 60)
  }

  // "1970-01-01 00:30:00.000000" or "00:30:00.000000"
  const str = String(pause)
  const timePart = str.includes(" ") ? str.split(" ")[1] : str
  const [hours, minutes, secondsStr] = timePart.split(":")
  const seconds = parseFloat(secondsStr)
  return (
    parseInt(hours, 10) * 60 +
    parseInt(minutes, 10) +
    Math.round(seconds / 60)
  )
}

// ---------------------------------------------------------------------------
// CLI argument parsing
// ---------------------------------------------------------------------------

const args = process.argv.slice(2)
const force = args.includes("--force")
const positional = args.filter((a) => !a.startsWith("--"))

const legacyPath = positional[0]
const targetPath =
  positional[1] ?? join(process.cwd(), "data", "clocker.db")

if (!legacyPath) {
  console.error(
    "Usage: bun scripts/migrate-legacy.ts <legacy.db> [target.db] [--force]"
  )
  process.exit(1)
}

if (!existsSync(legacyPath)) {
  console.error(`Legacy database not found: ${legacyPath}`)
  process.exit(1)
}

if (!existsSync(targetPath)) {
  console.error(
    `Target database not found: ${targetPath}\n` +
      "Start the app once or run `bun db:migrate` to create it."
  )
  process.exit(1)
}

// ---------------------------------------------------------------------------
// Open databases
// ---------------------------------------------------------------------------

const legacy = new Database(legacyPath, { readonly: true })
const target = new Database(targetPath)
target.exec("PRAGMA journal_mode = WAL")
target.exec("PRAGMA foreign_keys = ON")

// ---------------------------------------------------------------------------
// Pre-flight checks
// ---------------------------------------------------------------------------

// Verify legacy tables exist
const legacyTables = legacy
  .prepare(
    "SELECT name FROM sqlite_master WHERE type='table' AND name IN ('calendar_entry','time_log')"
  )
  .all() as { name: string }[]

if (legacyTables.length < 2) {
  console.error(
    "Legacy database is missing expected tables (calendar_entry, time_log)."
  )
  process.exit(1)
}

// Verify target has the correct schema
const targetTables = target
  .prepare(
    "SELECT name FROM sqlite_master WHERE type='table' AND name='calendarEntry'"
  )
  .all()

if (targetTables.length === 0) {
  console.error(
    "Target database is missing the calendarEntry table.\n" +
      "Run `bun db:migrate` first to set up the schema."
  )
  process.exit(1)
}

// Check if target already has data
const existingCount = (
  target
    .prepare("SELECT count(*) as c FROM calendarEntry")
    .get() as { c: number }
).c

if (existingCount > 0 && !force) {
  console.error(
    `Target database already contains ${existingCount} entries.\n` +
      "Pass --force to delete existing data before migrating."
  )
  process.exit(1)
}

// Check if legacy time_log has counts_as_work column
const legacyColumns = legacy
  .prepare("PRAGMA table_info(time_log)")
  .all() as { name: string }[]
const hasCountsAsWork = legacyColumns.some(
  (c) => c.name === "counts_as_work"
)

// ---------------------------------------------------------------------------
// Read legacy data
// ---------------------------------------------------------------------------

interface LegacyEntry {
  day: string
  type: string
}

interface LegacyLog {
  id: number
  day: string
  type: string
  start: string
  end: string | null
  pause: string | number | null
  counts_as_work?: number | boolean
}

const entries = legacy
  .prepare("SELECT * FROM calendar_entry ORDER BY day")
  .all() as LegacyEntry[]

const logQuery = hasCountsAsWork
  ? "SELECT * FROM time_log ORDER BY day, start"
  : "SELECT id, day, type, start, end, pause FROM time_log ORDER BY day, start"
const logs = legacy.prepare(logQuery).all() as LegacyLog[]

console.log(`Legacy database: ${legacyPath}`)
console.log(`  ${entries.length} calendar entries`)
console.log(`  ${logs.length} time logs`)
console.log()

// ---------------------------------------------------------------------------
// Migrate
// ---------------------------------------------------------------------------

let migratedEntries = 0
let migratedLogs = 0
let skippedEntries = 0
let skippedLogs = 0

const insertEntry = target.prepare(
  "INSERT INTO calendarEntry (day, type, note, acknowledgedViolations) VALUES (?, ?, NULL, NULL)"
)
const insertLog = target.prepare(
  "INSERT INTO timeLog (type, start, end, pause, countsAsWork, location, day) VALUES (?, ?, ?, ?, ?, NULL, ?)"
)

const migrate = target.transaction(() => {
  // Clear existing data if --force
  if (force && existingCount > 0) {
    target.prepare("DELETE FROM timeLog").run()
    target.prepare("DELETE FROM calendarEntry").run()
    console.log(`Cleared ${existingCount} existing entries from target.`)
  }

  // Insert calendar entries
  for (const e of entries) {
    const type = e.type.toLowerCase()
    if (!VALID_ENTRY_TYPES.has(type)) {
      console.warn(`  Skipping entry ${e.day}: unknown type "${e.type}"`)
      skippedEntries++
      continue
    }
    insertEntry.run(e.day, type)
    migratedEntries++
  }

  // Insert time logs
  for (const l of logs) {
    const type = l.type.toLowerCase()
    if (!VALID_LOG_TYPES.has(type)) {
      console.warn(
        `  Skipping log ${l.id} (${l.day}): unknown type "${l.type}"`
      )
      skippedLogs++
      continue
    }

    const countsAsWork = hasCountsAsWork ? (l.counts_as_work ? 1 : 0) : 0

    insertLog.run(
      type,
      convertTime(l.start),
      convertTime(l.end),
      convertPause(l.pause),
      countsAsWork,
      l.day
    )
    migratedLogs++
  }
})

migrate()

// ---------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------

console.log()
console.log(`Target database: ${targetPath}`)
console.log(`  Migrated ${migratedEntries} calendar entries`)
console.log(`  Migrated ${migratedLogs} time logs`)
if (skippedEntries > 0) console.log(`  Skipped ${skippedEntries} entries`)
if (skippedLogs > 0) console.log(`  Skipped ${skippedLogs} logs`)
console.log()
console.log("Done!")

legacy.close()
target.close()
