"use server"

import { revalidatePath } from "next/cache"
import { CalendarRepository } from "@/lib/db/repository"
import {
  entryCreateSchema,
  dateParamSchema,
  vacationRangeSchema,
  bulkEntrySchema,
  bulkPreviewSchema,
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

export async function copyEntry(
  targetDay: string,
  sourceDay: string
): Promise<ActionResult<CalendarEntryData>> {
  try {
    const targetParsed = dateParamSchema.safeParse({ date: targetDay })
    if (!targetParsed.success) {
      return { success: false, error: "Invalid target date" }
    }

    const sourceParsed = dateParamSchema.safeParse({ date: sourceDay })
    if (!sourceParsed.success) {
      return { success: false, error: "Invalid source date" }
    }

    const sourceEntry = repo.getByDate(sourceParsed.data.date)
    if (!sourceEntry) {
      return { success: false, error: "Source entry not found" }
    }

    const saved = repo.save({
      day: targetParsed.data.date,
      type: sourceEntry.type,
      logs: sourceEntry.logs.map((log) => ({
        type: log.type,
        start: log.start,
        end: log.end,
        pause: log.pause,
        countsAsWork: log.countsAsWork,
        location: log.location,
      })),
      note: sourceEntry.note,
    })

    revalidateCalendar()
    return { success: true, data: saved }
  } catch (error) {
    actionsLogger.error({ error }, "Failed to copy entry")
    return { success: false, error: "Failed to copy entry" }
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
