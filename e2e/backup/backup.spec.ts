import { expect, test, type Page } from "@playwright/test"
import {
  chooseRestoreFile,
  confirmRestore,
  downloadBackup,
  openDataTab,
  queryDatabase,
  SQLITE_MAGIC,
  sqliteFileWithTables,
} from "./helpers"

// Settings → Data: backup download and restore. This chunk owns 2025-09 and
// may swap the whole database, which is why it runs on its own server.

async function dayControl(page: Page, day: string) {
  const [y, m] = day.split("-")
  await page.goto(`/calendar/${y}/${parseInt(m, 10)}`)
  return page
    .locator(`tr[data-day="${day}"]`)
    .getByRole("button", { name: /^Open / })
}

test.describe("backup download", () => {
  test("downloads the database as a SQLite file", async ({ page }) => {
    await openDataTab(page)
    const bytes = await downloadBackup(page)

    expect(bytes.subarray(0, 16).equals(SQLITE_MAGIC)).toBe(true)
    const tables = queryDatabase<{ name: string }>(
      bytes,
      "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name"
    ).map((t) => t.name)
    expect(tables).toEqual(
      expect.arrayContaining(["calendarEntry", "settings", "timeLog"])
    )
    // Seeded reference data is in the file
    expect(
      queryDatabase<{ note: string }>(
        bytes,
        "SELECT note FROM calendarEntry WHERE day = '2025-01-08'"
      )
    ).toEqual([{ note: "Customer workshop" }])
  })

  test("GET /api/backup is served as an attachment", async ({ request }) => {
    const res = await request.get("/api/backup")
    expect(res.status()).toBe(200)
    expect(res.headers()["content-type"]).toBe("application/octet-stream")
    expect(res.headers()["content-disposition"]).toBe(
      'attachment; filename="clocker-backup.db"'
    )
    const body = await res.body()
    expect(body.subarray(0, 16).equals(SQLITE_MAGIC)).toBe(true)
  })

  // BUG: app/api/backup/route.ts:14 copies only the main database file with
  // readFileSync, but lib/db/index.ts:23 runs SQLite in WAL mode. Changes
  // that haven't been checkpointed yet (i.e. everything recent) live in
  // clocker.db-wal and are missing from the downloaded backup.
  test.fixme("a backup includes changes saved just before", async ({
    page,
    request,
  }) => {
    const day = "2025-09-03"
    const created = await request.post(`/api/v1/entries/${day}`, {
      data: { type: "sick", logs: [] },
    })
    expect(created.status()).toBe(201)
    try {
      await openDataTab(page)
      const bytes = await downloadBackup(page)
      expect(
        queryDatabase<{ type: string }>(
          bytes,
          `SELECT type FROM calendarEntry WHERE day = '${day}'`
        )
      ).toEqual([{ type: "sick" }])
    } finally {
      await request.delete(`/api/v1/entries/${day}`)
    }
  })
})

test.describe("backup restore", () => {
  test("rejects a file that is not a SQLite database", async ({ page }) => {
    await openDataTab(page)
    await chooseRestoreFile(page, {
      name: "notes.db",
      buffer: Buffer.from("These are plain text notes, not a database.\n"),
    })
    const res = await confirmRestore(page)
    expect(res.status()).toBe(400)
    await expect(
      page.getByText("Invalid file. Not a SQLite database.")
    ).toBeVisible()

    // Nothing was replaced
    await expect(await dayControl(page, "2025-01-08")).toHaveAccessibleName(
      /: Work$/
    )
  })

  test("rejects a SQLite file without the Clocker tables", async ({ page }) => {
    await openDataTab(page)
    await chooseRestoreFile(page, {
      name: "other-app.db",
      buffer: sqliteFileWithTables(["calendarEntry"]),
    })
    const res = await confirmRestore(page)
    expect(res.status()).toBe(400)
    await expect(
      page.getByText(
        "Invalid Clocker database. Missing required tables: timeLog, settings"
      )
    ).toBeVisible()

    await expect(await dayControl(page, "2025-01-08")).toHaveAccessibleName(
      /: Work$/
    )
  })

  test("cancelling the confirmation uploads nothing", async ({ page }) => {
    const uploads: string[] = []
    page.on("request", (req) => {
      if (req.method() === "POST" && req.url().endsWith("/api/backup")) {
        uploads.push(req.url())
      }
    })
    await openDataTab(page)
    const dialog = await chooseRestoreFile(page, {
      name: "other-app.db",
      buffer: sqliteFileWithTables(["calendarEntry", "timeLog", "settings"]),
    })
    await dialog.getByRole("button", { name: "Cancel" }).click()
    await expect(dialog).toBeHidden()
    await expect(
      page.getByRole("button", { name: "Restore from Backup" })
    ).toBeEnabled()
    expect(uploads).toEqual([])
  })

  test("POST /api/backup rejects a missing file", async ({ request }) => {
    const res = await request.post("/api/backup", {
      multipart: { other: "value" },
    })
    expect(res.status()).toBe(400)
    expect(await res.json()).toEqual({ error: "No file provided" })
  })

  test("POST /api/backup rejects a corrupt file with a SQLite header", async ({
    request,
  }) => {
    const corrupt = Buffer.concat([SQLITE_MAGIC, Buffer.alloc(4096, 0xab)])
    const res = await request.post("/api/backup", {
      multipart: {
        file: {
          name: "corrupt.db",
          mimeType: "application/octet-stream",
          buffer: corrupt,
        },
      },
    })
    expect(res.status()).toBe(400)
    expect((await res.json()).error).toMatch(
      /^File is not a valid SQLite database: /
    )
  })

  // BUG: app/api/backup/route.ts:105 overwrites clocker.db with writeFileSync
  // while the app keeps its WAL-mode connection open (lib/db/index.ts:22-23).
  // Pages in clocker.db-wal / the open connection still win: the restore
  // reports success, but the replaced data stays (also after a restart, when
  // the stale WAL is replayed over the restored file).
  test.fixme("restoring a backup replaces the current data", async ({
    page,
    request,
  }) => {
    await openDataTab(page)
    const backup = await downloadBackup(page)

    const day = "2025-09-15"
    const created = await request.post(`/api/v1/entries/${day}`, {
      data: { type: "vacation", logs: [] },
    })
    expect(created.status()).toBe(201)
    await expect(await dayControl(page, day)).toHaveAccessibleName(
      /: Vacation$/
    )

    await openDataTab(page)
    await chooseRestoreFile(page, { name: "clocker-backup.db", buffer: backup })
    const res = await confirmRestore(page)
    expect(res.status()).toBe(200)
    await expect(
      page.getByText(
        "Database restored successfully. Reload the app to see changes."
      )
    ).toBeVisible()

    // The entry created after the backup is gone, the reference data is back
    await expect(await dayControl(page, day)).toHaveAccessibleName(
      /: no entry$/
    )
    await expect(await dayControl(page, "2025-01-08")).toHaveAccessibleName(
      /: Work$/
    )
  })
})
