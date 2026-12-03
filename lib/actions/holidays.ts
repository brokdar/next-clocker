"use server"

import { revalidatePath } from "next/cache"
import { CalendarRepository } from "@/lib/db/repository"
import { insertMissingHolidays } from "@/lib/db/holiday-sync"
import type { ActionResult } from "@/lib/types"
import { actionsLogger } from "@/lib/logger"

const repo = new CalendarRepository()

export async function loadPublicHolidays(
  year: number,
  state: string
): Promise<ActionResult<number>> {
  try {
    const count = insertMissingHolidays(repo, year, state)

    revalidatePath("/calendar", "page")
    revalidatePath("/entries", "page")
    return { success: true, data: count }
  } catch (error) {
    actionsLogger.error({ error }, "Failed to load public holidays")
    return { success: false, error: "Failed to load public holidays" }
  }
}
