"use server"

import { revalidatePath } from "next/cache"
import { CalendarRepository } from "@/lib/db/repository"
import { getGermanHolidays } from "@/lib/holidays"
import type { ActionResult } from "@/lib/types"
import { actionsLogger } from "@/lib/logger"

const repo = new CalendarRepository()

export async function loadPublicHolidays(
  year: number,
  state: string
): Promise<ActionResult<number>> {
  try {
    const holidays = getGermanHolidays(year, state)
    let count = 0

    for (const [date] of holidays) {
      const existing = repo.getByDate(date)
      if (!existing) {
        repo.save({ day: date, type: "holiday", logs: [] })
        count++
      }
    }

    revalidatePath("/calendar", "page")
    revalidatePath("/entries", "page")
    return { success: true, data: count }
  } catch (error) {
    actionsLogger.error({ error }, "Failed to load public holidays")
    return { success: false, error: "Failed to load public holidays" }
  }
}
