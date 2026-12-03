import "server-only"
import Database from "better-sqlite3"
import { drizzle } from "drizzle-orm/better-sqlite3"
import { migrate } from "drizzle-orm/better-sqlite3/migrator"
import * as schema from "./schema"
import { seedMockData } from "./mock-seed"
import { existsSync, mkdirSync } from "fs"
import { join } from "path"

// DATA_DIR lets deployments and the e2e suite point at their own database dir
const dataDir = process.env.DATA_DIR || join(process.cwd(), "data")

if (!existsSync(dataDir)) {
  mkdirSync(dataDir, { recursive: true })
}

const isMockMode = process.env.MOCK_DATA === "true"
const dbFilename = isMockMode ? "clocker-mock.db" : "clocker.db"
export const DATABASE_PATH = join(dataDir, dbFilename)

// Raw connection, for whole-database operations (backup and restore)
export const sqlite = new Database(DATABASE_PATH)
sqlite.pragma("journal_mode = WAL")
sqlite.pragma("foreign_keys = ON")

export const db = drizzle(sqlite, { schema })

// Run pending migrations on startup
try {
  migrate(db, { migrationsFolder: join(process.cwd(), "drizzle") })
} catch {
  // Migrations may fail during build or if already applied
}

// Seed mock data when running in mock mode
if (isMockMode) {
  seedMockData(db)
}
