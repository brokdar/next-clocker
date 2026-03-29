"use server"

import { revalidatePath } from "next/cache"
import { CalendarRepository } from "@/lib/db/repository"
import {
  entryCreateSchema,
  dateParamSchema,
  vacationRangeSchema,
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

export async function createVacationBatch(
  startDate: string,
  endDate: string
): Promise<ActionResult<number>> {
  try {
    const parsed = vacationRangeSchema.safeParse({ startDate, endDate })
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0].message }
    }

    // Get existing entries in the range to exclude them
    const start = new Date(parsed.data.startDate + "T00:00:00")
    const end = new Date(parsed.data.endDate + "T00:00:00")

    // Collect all dates in range
    const datesToCheck: string[] = []
    const current = new Date(start)
    while (current <= end) {
      const dayStr = current.toISOString().split("T")[0]
      if (isWorkDay(dayStr)) {
        datesToCheck.push(dayStr)
      }
      current.setDate(current.getDate() + 1)
    }

    // Find which dates already have entries
    const existingDates = new Set<string>()
    for (const day of datesToCheck) {
      const entry = repo.getByDate(day)
      if (entry) {
        existingDates.add(day)
      }
    }

    // Create vacation entries for available dates
    const availableDates = datesToCheck.filter((d) => !existingDates.has(d))
    for (const day of availableDates) {
      repo.save({ day, type: "vacation", logs: [] })
    }

    revalidateCalendar()
    return { success: true, data: availableDates.length }
  } catch (error) {
    actionsLogger.error({ error }, "Failed to create vacation batch")
    return { success: false, error: "Failed to create vacation batch" }
  }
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
