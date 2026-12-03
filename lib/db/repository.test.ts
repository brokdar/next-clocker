import { vi, describe, it, expect, beforeEach } from "vitest"
import Database from "better-sqlite3"
import { drizzle } from "drizzle-orm/better-sqlite3"
import { migrate } from "drizzle-orm/better-sqlite3/migrator"
import { join } from "path"
import * as schema from "./schema"

vi.mock("server-only", () => ({}))

// Real SQLite (in memory) with the real migrations: transfer() and restore()
// rely on transactions, cascades and relational queries inside a transaction.
const holder = vi.hoisted(() => ({ db: null as unknown }))
vi.mock("./index", () => ({
  get db() {
    return holder.db
  },
}))

function freshDb() {
  const sqlite = new Database(":memory:")
  sqlite.pragma("foreign_keys = ON")
  const db = drizzle(sqlite, { schema })
  migrate(db, { migrationsFolder: join(process.cwd(), "drizzle") })
  return db
}

const workLog = {
  type: "work" as const,
  start: "08:30",
  end: "17:00",
  pause: 45,
  countsAsWork: false,
  location: "office" as const,
}

describe("CalendarRepository transfer/restore", () => {
  beforeEach(() => {
    holder.db = freshDb()
  })

  it("moves an entry with its logs and note, leaving the source empty", async () => {
    const { CalendarRepository } = await import("./repository")
    const repo = new CalendarRepository()
    repo.save({
      day: "2026-03-23",
      type: "work",
      logs: [workLog],
      note: "on site",
      acknowledgedViolations: ["rest_period"],
    })

    const { entry, undo } = repo.transfer("2026-03-23", "2026-03-25", "move")

    expect(repo.getByDate("2026-03-23")).toBeNull()
    const moved = repo.getByDate("2026-03-25")!
    expect(moved.logs).toHaveLength(1)
    expect(moved.logs[0]).toMatchObject({ start: "08:30", location: "office" })
    expect(moved.note).toBe("on site")
    // Acknowledgements belong to the original day's context
    expect(moved.acknowledgedViolations).toBeNull()
    expect(entry.day).toBe("2026-03-25")
    expect(undo.map((u) => u.day)).toEqual(["2026-03-25", "2026-03-23"])
  })

  it("replaces an occupied target and restores both days exactly", async () => {
    const { CalendarRepository } = await import("./repository")
    const repo = new CalendarRepository()
    repo.save({
      day: "2026-03-23",
      type: "work",
      logs: [workLog],
      acknowledgedViolations: ["rest_period"],
    })
    repo.save({ day: "2026-03-25", type: "vacation", logs: [], note: "trip" })

    const { undo } = repo.transfer("2026-03-23", "2026-03-25", "move")
    expect(repo.getByDate("2026-03-25")!.type).toBe("work")

    repo.restore(undo)

    const target = repo.getByDate("2026-03-25")!
    expect(target.type).toBe("vacation")
    expect(target.logs).toHaveLength(0)
    expect(target.note).toBe("trip")
    const source = repo.getByDate("2026-03-23")!
    expect(source.logs[0]).toMatchObject({ start: "08:30", end: "17:00" })
    expect(source.acknowledgedViolations).toEqual(["rest_period"])
  })

  it("copies without touching the source; undo clears a previously empty target", async () => {
    const { CalendarRepository } = await import("./repository")
    const repo = new CalendarRepository()
    repo.save({ day: "2026-03-23", type: "work", logs: [workLog] })

    const { undo } = repo.transfer("2026-03-23", "2026-03-24", "copy")
    expect(repo.getByDate("2026-03-23")!.logs).toHaveLength(1)
    expect(repo.getByDate("2026-03-24")!.logs).toHaveLength(1)

    repo.restore(undo)
    expect(repo.getByDate("2026-03-24")).toBeNull()
    expect(repo.getByDate("2026-03-23")).not.toBeNull()
  })

  it("throws and changes nothing when the source is empty", async () => {
    const { CalendarRepository, TransferSourceMissingError } =
      await import("./repository")
    const repo = new CalendarRepository()
    repo.save({ day: "2026-03-25", type: "sick", logs: [] })

    expect(() => repo.transfer("2026-03-23", "2026-03-25", "move")).toThrow(
      TransferSourceMissingError
    )
    expect(repo.getByDate("2026-03-25")!.type).toBe("sick")
  })
})
