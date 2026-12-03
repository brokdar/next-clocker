import { NextRequest, NextResponse } from "next/server"
import { writeFileSync, unlinkSync } from "fs"
import { join } from "path"
import { tmpdir } from "os"
import { randomUUID } from "crypto"
import Database from "better-sqlite3"
import { revalidatePath } from "next/cache"
import { exportDatabase, restoreDatabase } from "@/lib/db/backup"
import { actionsLogger } from "@/lib/logger"

const MAX_FILE_SIZE = 100 * 1024 * 1024 // 100 MB
const SQLITE_MAGIC = "SQLite format 3\0"
const REQUIRED_TABLES = ["calendarEntry", "timeLog", "settings"]

export async function GET() {
  try {
    const data = exportDatabase()
    return new NextResponse(new Uint8Array(data), {
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Disposition": 'attachment; filename="clocker-backup.db"',
      },
    })
  } catch (error) {
    actionsLogger.error({ error }, "Failed to export database")
    return NextResponse.json(
      { error: "Failed to read database" },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const file = formData.get("file") as File | null
    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 })
    }
    const buffer = Buffer.from(await file.arrayBuffer())

    // 1. Check file size
    if (buffer.length > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "File too large. Maximum allowed size is 100 MB." },
        { status: 400 }
      )
    }

    // 2. Check SQLite magic bytes (first 16 bytes)
    if (buffer.length < 16 || buffer.toString("utf8", 0, 16) !== SQLITE_MAGIC) {
      return NextResponse.json(
        { error: "Invalid file. Not a SQLite database." },
        { status: 400 }
      )
    }

    // 3. Try opening with better-sqlite3 in read-only mode
    const tmpPath = join(tmpdir(), `clocker-restore-${randomUUID()}.db`)
    writeFileSync(tmpPath, buffer)
    try {
      try {
        const testDb = new Database(tmpPath, { readonly: true })

        // 4. Verify required tables exist
        const tables = testDb
          .prepare(
            "SELECT name FROM sqlite_master WHERE type='table' AND name IN (" +
              REQUIRED_TABLES.map(() => "?").join(",") +
              ")"
          )
          .all(...REQUIRED_TABLES) as { name: string }[]

        testDb.close()

        const foundNames = new Set(tables.map((t) => t.name))
        const missing = REQUIRED_TABLES.filter((t) => !foundNames.has(t))
        if (missing.length > 0) {
          return NextResponse.json(
            {
              error: `Invalid Clocker database. Missing required tables: ${missing.join(", ")}`,
            },
            { status: 400 }
          )
        }
      } catch (validationError) {
        return NextResponse.json(
          {
            error:
              "File is not a valid SQLite database: " +
              (validationError instanceof Error
                ? validationError.message
                : "unknown error"),
          },
          { status: 400 }
        )
      }

      // 5. Replace the data through the live connection
      restoreDatabase(tmpPath)
    } finally {
      // Attaching a WAL-mode backup may leave -wal/-shm side files
      for (const path of [tmpPath, `${tmpPath}-wal`, `${tmpPath}-shm`]) {
        try {
          unlinkSync(path)
        } catch {
          // ignore cleanup errors
        }
      }
    }

    revalidatePath("/", "layout")
    return NextResponse.json({ success: true })
  } catch (error) {
    actionsLogger.error({ error }, "Failed to restore database")
    return NextResponse.json(
      { error: "Failed to restore database" },
      { status: 500 }
    )
  }
}
