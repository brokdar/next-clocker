"use server"

import { revalidatePath } from "next/cache"
import { CalendarRepository } from "@/lib/db/repository"
import { settingsSchema } from "@/lib/schemas"
import { loadPublicHolidays } from "./holidays"
import type { ActionResult, AppSettings } from "@/lib/types"
import { DEFAULT_SETTINGS } from "@/lib/types"
import { actionsLogger } from "@/lib/logger"

const repo = new CalendarRepository()

const NUMERIC_SETTING_KEYS: (keyof AppSettings)[] = [
  "standardWorkMinutes",
  "maxWorkMinutes",
  "minBreakThreshold",
  "minBreakDuration",
  "maxBreakThreshold",
  "maxBreakDuration",
  "minRestPeriod",
  "defaultPauseMinutes",
]

export async function getSettings(): Promise<ActionResult<AppSettings>> {
  try {
    const raw = repo.getSettings()
    const settings: AppSettings = { ...DEFAULT_SETTINGS }

    for (const key of NUMERIC_SETTING_KEYS) {
      if (key in raw) {
        settings[key] = parseInt(raw[key], 10) as never
      }
    }

    if ("holidayState" in raw) {
      settings.holidayState = raw.holidayState
    }

    return { success: true, data: settings }
  } catch (error) {
    actionsLogger.error({ error }, "Failed to get settings")
    return { success: false, error: "Failed to get settings" }
  }
}

export async function updateSettings(
  data: AppSettings
): Promise<ActionResult<void>> {
  try {
    const parsed = settingsSchema.safeParse(data)
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0].message }
    }

    for (const key of NUMERIC_SETTING_KEYS) {
      repo.setSetting(key, String(parsed.data[key]))
    }
    repo.setSetting("holidayState", parsed.data.holidayState)

    revalidatePath("/calendar", "page")
    revalidatePath("/settings", "page")
    return { success: true }
  } catch (error) {
    actionsLogger.error({ error }, "Failed to update settings")
    return { success: false, error: "Failed to update settings" }
  }
}

export async function reloadHolidays(
  year: number
): Promise<ActionResult<number>> {
  try {
    const settingsResult = await getSettings()
    if (!settingsResult.success || !settingsResult.data) {
      return { success: false, error: "Failed to read settings" }
    }

    const state = settingsResult.data.holidayState

    // Delete existing holiday entries for the year
    const entries = repo.getByYear(year)
    for (const entry of entries) {
      if (entry.type === "holiday") {
        repo.deleteEntry(entry.day)
      }
    }

    // Reload holidays
    const result = await loadPublicHolidays(year, state)
    return result
  } catch (error) {
    actionsLogger.error({ error }, "Failed to reload holidays")
    return { success: false, error: "Failed to reload holidays" }
  }
}
