"use server"

import { revalidatePath } from "next/cache"
import {
  CalendarRepository,
  TransferSourceMissingError,
} from "@/lib/db/repository"
import {
  entryCreateSchema,
  dateParamSchema,
  vacationRangeSchema,
  bulkEntrySchema,
  bulkPreviewSchema,
  transferEntrySchema,
  daySnapshotsSchema,
} from "@/lib/schemas"
import { validateTimeLogs } from "@/lib/services/time-logger"
import { StatisticsService } from "@/lib/services/statistics"
import { isWorkDay } from "@/lib/services/display"
import { getSettings } from "./settings"
import type {
  ActionResult,
  CalendarEntryData,
  ComplianceViolation,
  EntryInput,
  AppSettings,
  BulkEntryInput,
  BulkEntryPreview,
  BulkEntryPreviewInput,
  BulkEntryResult,
  DaySnapshot,
  TransferMode,
  TransferResult,
} from "@/lib/types"
import { actionsLogger } from "@/lib/logger"

const repo = new CalendarRepository()

function revalidateCalendar() {
  revalidatePath("/calendar", "page")
  revalidatePath("/entries", "page")
}

export async function createEntry(
  input: EntryInput
): Promise<ActionResult<CalendarEntryData>> {
  try {
    const parsed = entryCreateSchema.safeParse(input)
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0].message }
    }

    const logError = validateTimeLogs(parsed.data.logs)
    if (logError) {
      return { success: false, error: logError }
    }

    const saved = repo.save(parsed.data)
    revalidateCalendar()
    return { success: true, data: saved }
  } catch (error) {
    actionsLogger.error({ error }, "Failed to create entry")
    return { success: false, error: "Failed to create entry" }
  }
}

export async function updateEntry(
  input: EntryInput
): Promise<ActionResult<CalendarEntryData>> {
  try {
    const parsed = entryCreateSchema.safeParse(input)
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0].message }
    }

    const logError = validateTimeLogs(parsed.data.logs)
    if (logError) {
      return { success: false, error: logError }
    }

    const saved = repo.save(parsed.data)
    revalidateCalendar()
    return { success: true, data: saved }
  } catch (error) {
    actionsLogger.error({ error }, "Failed to update entry")
    return { success: false, error: "Failed to update entry" }
  }
}

export async function deleteEntry(day: string): Promise<ActionResult<void>> {
  try {
    const parsed = dateParamSchema.safeParse({ date: day })
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0].message }
    }

    repo.deleteEntry(parsed.data.date)
    revalidateCalendar()
    return { success: true }
  } catch (error) {
    actionsLogger.error({ error }, "Failed to delete entry")
    return { success: false, error: "Failed to delete entry" }
  }
}

async function transferEntry(
  sourceDay: string,
  targetDay: string,
  mode: TransferMode
): Promise<ActionResult<TransferResult>> {
  const verb = mode === "move" ? "move" : "copy"
  try {
    if (!dateParamSchema.safeParse({ date: targetDay }).success) {
      return { success: false, error: "Invalid target date" }
    }
    if (!dateParamSchema.safeParse({ date: sourceDay }).success) {
      return { success: false, error: "Invalid source date" }
    }
    const parsed = transferEntrySchema.safeParse({
      sourceDate: sourceDay,
      targetDate: targetDay,
    })
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0].message }
    }

    const sourceEntry = repo.getByDate(sourceDay)
    if (!sourceEntry) {
      return { success: false, error: "Source entry not found" }
    }
    if (mode === "move" && sourceEntry.type === "holiday") {
      return {
        success: false,
        error: "Public holidays stay on their date. Copy it instead.",
      }
    }

    const result = repo.transfer(sourceDay, targetDay, mode)
    actionsLogger.info({ sourceDay, targetDay, mode }, "Transferred entry")
    revalidateCalendar()
    return { success: true, data: result }
  } catch (error) {
    if (error instanceof TransferSourceMissingError) {
      return { success: false, error: "Source entry not found" }
    }
    actionsLogger.error(
      { error, sourceDay, targetDay },
      `Failed to ${verb} entry`
    )
    return { success: false, error: `Failed to ${verb} entry` }
  }
}

/** Copy the entry of `sourceDay` onto `targetDay`, replacing what was there. */
export async function copyEntry(
  targetDay: string,
  sourceDay: string
): Promise<ActionResult<TransferResult>> {
  return transferEntry(sourceDay, targetDay, "copy")
}

/** Move the entry of `sourceDay` onto `targetDay`, leaving `sourceDay` empty. */
export async function moveEntry(
  targetDay: string,
  sourceDay: string
): Promise<ActionResult<TransferResult>> {
  return transferEntry(sourceDay, targetDay, "move")
}

/** Undo a transfer by putting the captured days back as they were. */
export async function restoreEntries(
  snapshots: DaySnapshot[]
): Promise<ActionResult<void>> {
  try {
    const parsed = daySnapshotsSchema.safeParse(snapshots)
    if (!parsed.success) {
      return { success: false, error: "Nothing to restore" }
    }
    repo.restore(parsed.data)
    revalidateCalendar()
    return { success: true }
  } catch (error) {
    actionsLogger.error({ error }, "Failed to restore entries")
    return { success: false, error: "Failed to undo" }
  }
}

/** Classify every date in [start, end] into eligible / skipped-weekend / skipped-existing. */
function classifyRange(startDate: string, endDate: string): BulkEntryPreview {
  const eligible: string[] = []
  const skippedWeekends: string[] = []
  const skippedExisting: string[] = []

  const start = new Date(startDate + "T00:00:00")
  const end = new Date(endDate + "T00:00:00")
  const current = new Date(start)

  while (current <= end) {
    const y = current.getFullYear()
    const m = String(current.getMonth() + 1).padStart(2, "0")
    const d = String(current.getDate()).padStart(2, "0")
    const dayStr = `${y}-${m}-${d}`

    if (!isWorkDay(dayStr)) {
      skippedWeekends.push(dayStr)
    } else if (repo.getByDate(dayStr)) {
      skippedExisting.push(dayStr)
    } else {
      eligible.push(dayStr)
    }
    current.setDate(current.getDate() + 1)
  }

  return { eligible, skippedWeekends, skippedExisting }
}

export async function getBulkEntryPreview(
  input: BulkEntryPreviewInput
): Promise<ActionResult<BulkEntryPreview>> {
  try {
    const parsed = bulkPreviewSchema.safeParse(input)
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0].message }
    }
    const preview = classifyRange(parsed.data.startDate, parsed.data.endDate)
    return { success: true, data: preview }
  } catch (error) {
    actionsLogger.error({ error }, "Failed to preview bulk entries")
    return { success: false, error: "Failed to preview bulk entries" }
  }
}

export async function createBulkEntries(
  input: BulkEntryInput
): Promise<ActionResult<BulkEntryResult>> {
  try {
    const parsed = bulkEntrySchema.safeParse(input)
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0].message }
    }

    const { type, startDate, endDate, note } = parsed.data
    const { eligible, skippedWeekends, skippedExisting } = classifyRange(
      startDate,
      endDate
    )

    if (eligible.length > 0) {
      repo.saveBatch(
        eligible.map((day) => ({ day, type, logs: [], note: note ?? null }))
      )
    }

    revalidateCalendar()
    return {
      success: true,
      data: {
        created: eligible.length,
        skippedWeekends: skippedWeekends.length,
        skippedExisting: skippedExisting.length,
        createdDates: eligible,
        skippedExistingDates: skippedExisting,
      },
    }
  } catch (error) {
    actionsLogger.error({ error }, "Failed to create bulk entries")
    return { success: false, error: "Failed to create bulk entries" }
  }
}

/** @deprecated Use createBulkEntries with type="vacation". Kept for backwards compatibility. */
export async function createVacationBatch(
  startDate: string,
  endDate: string
): Promise<ActionResult<number>> {
  // Preserve legacy validation message for range ordering
  const parsed = vacationRangeSchema.safeParse({ startDate, endDate })
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message }
  }
  const result = await createBulkEntries({
    type: "vacation",
    startDate: parsed.data.startDate,
    endDate: parsed.data.endDate,
    note: null,
  })
  if (!result.success || !result.data) {
    return { success: false, error: result.error ?? "Failed" }
  }
  return { success: true, data: result.data.created }
}

export interface DrawerData {
  entry: CalendarEntryData | null
  complianceViolations: ComplianceViolation[]
  settings: AppSettings
}

export async function getEntryForDrawer(
  day: string
): Promise<ActionResult<DrawerData>> {
  try {
    const parsed = dateParamSchema.safeParse({ date: day })
    if (!parsed.success) {
      return { success: false, error: "Invalid date" }
    }

    const entry = repo.getByDate(parsed.data.date)

    const settingsResult = await getSettings()
    if (!settingsResult.success || !settingsResult.data) {
      return { success: false, error: "Failed to load settings" }
    }

    const settings = settingsResult.data
    let violations: ComplianceViolation[] = []

    if (entry && entry.type === "work") {
      const statsService = new StatisticsService(settings)

      // Find previous entry for rest period check
      const dateObj = new Date(parsed.data.date + "T00:00:00")
      dateObj.setDate(dateObj.getDate() - 1)
      const prevDay = dateObj.toISOString().split("T")[0]
      const previousEntry = repo.getByDate(prevDay)

      violations = statsService.complianceCheck(entry, previousEntry)
    }

    return {
      success: true,
      data: { entry, complianceViolations: violations, settings },
    }
  } catch (error) {
    actionsLogger.error({ error }, "Failed to get entry for drawer")
    return { success: false, error: "Failed to load entry" }
  }
}
