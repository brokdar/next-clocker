import "server-only"
import { getGermanHolidays } from "@/lib/holidays"
import type { CalendarRepository } from "./repository"

/**
 * Insert public holidays for a year, skipping days that already have an entry.
 * Plain function (no revalidation) so it can run during a server render;
 * callers outside render revalidate themselves.
 */
export function insertMissingHolidays(
  repo: CalendarRepository,
  year: number,
  state: string
): number {
  let count = 0
  for (const [date] of getGermanHolidays(year, state)) {
    if (!repo.getByDate(date)) {
      repo.save({ day: date, type: "holiday", logs: [] })
      count++
    }
  }
  return count
}
