import Database from "better-sqlite3"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs"
import { tmpdir } from "os"
import { join } from "path"
import { expect, type Page } from "@playwright/test"

export const SQLITE_MAGIC = Buffer.from("SQLite format 3\0", "binary")

/**
 * Build a small SQLite database file with the given tables (each a single
 * id column) and return its bytes.
 */
export function sqliteFileWithTables(tables: string[]): Buffer {
  const dir = mkdtempSync(join(tmpdir(), "clocker-e2e-backup-"))
  try {
    const path = join(dir, "fixture.db")
    const db = new Database(path)
    for (const table of tables) {
      db.exec(`CREATE TABLE "${table}" (id INTEGER PRIMARY KEY)`)
    }
    db.close()
    return readFileSync(path)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

/** Run a query against a database file given as bytes (read-only copy). */
export function queryDatabase<T>(bytes: Buffer, sql: string): T[] {
  const dir = mkdtempSync(join(tmpdir(), "clocker-e2e-backup-"))
  try {
    const path = join(dir, "backup.db")
    writeFileSync(path, bytes)
    const db = new Database(path, { readonly: true })
    try {
      return db.prepare(sql).all() as T[]
    } finally {
      db.close()
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

export async function openDataTab(page: Page) {
  await page.goto("/settings")
  await page.getByRole("tab", { name: "Data" }).click()
  await expect(
    page.getByRole("heading", { name: "Data Management" })
  ).toBeVisible()
}

/** Download a backup through the "Download Backup" link. */
export async function downloadBackup(page: Page): Promise<Buffer> {
  const downloadPromise = page.waitForEvent("download")
  await page.getByRole("link", { name: "Download Backup" }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toBe("clocker-backup.db")
  const path = await download.path()
  return readFileSync(path)
}

/**
 * Pick a file through "Restore from Backup" (the real file chooser) and
 * answer the confirmation dialog.
 */
export async function chooseRestoreFile(
  page: Page,
  file: { name: string; buffer: Buffer }
) {
  const chooserPromise = page.waitForEvent("filechooser")
  await page.getByRole("button", { name: "Restore from Backup" }).click()
  const chooser = await chooserPromise
  await chooser.setFiles({
    name: file.name,
    mimeType: "application/octet-stream",
    buffer: file.buffer,
  })
  const dialog = page.getByRole("alertdialog", { name: "Restore database?" })
  await expect(dialog).toBeVisible()
  await expect(dialog).toContainText(file.name)
  return dialog
}

/** Confirm the restore dialog and wait for the upload to be answered. */
export async function confirmRestore(page: Page) {
  const response = page.waitForResponse(
    (res) =>
      res.request().method() === "POST" &&
      new URL(res.url()).pathname === "/api/backup"
  )
  await page
    .getByRole("alertdialog", { name: "Restore database?" })
    .getByRole("button", { name: "Restore" })
    .click()
  return response
}
