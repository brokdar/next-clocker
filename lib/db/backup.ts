import "server-only"
import { sqlite } from "./index"

// Parents before children, so foreign keys hold while inserting
const TABLES = ["settings", "calendarEntry", "timeLog"] as const

/**
 * A consistent snapshot of the live database. Serializing through the open
 * connection includes changes still in the WAL file, which a plain copy of
 * clocker.db would miss.
 */
export function exportDatabase(): Buffer {
  return sqlite.serialize()
}

function columnsOf(schema: string, table: string): string[] {
  return (
    sqlite.prepare(`PRAGMA ${schema}.table_info("${table}")`).all() as {
      name: string
    }[]
  ).map((c) => c.name)
}

/**
 * Replace all data with the contents of a validated Clocker database file.
 *
 * Copies rows through the live connection in one transaction instead of
 * overwriting clocker.db on disk: overwriting the file under an open WAL
 * connection is silently undone by the WAL. Only columns present in both
 * databases are copied, so backups from older schema versions restore too.
 */
export function restoreDatabase(sourcePath: string): void {
  sqlite.prepare("ATTACH DATABASE ? AS restore_src").run(sourcePath)
  try {
    sqlite.transaction(() => {
      for (const table of [...TABLES].reverse()) {
        sqlite.prepare(`DELETE FROM main."${table}"`).run()
      }
      for (const table of TABLES) {
        const source = new Set(columnsOf("restore_src", table))
        const columns = columnsOf("main", table)
          .filter((c) => source.has(c))
          .map((c) => `"${c}"`)
          .join(", ")
        sqlite
          .prepare(
            `INSERT INTO main."${table}" (${columns}) SELECT ${columns} FROM restore_src."${table}"`
          )
          .run()
      }
    })()
  } finally {
    sqlite.prepare("DETACH DATABASE restore_src").run()
  }
}
