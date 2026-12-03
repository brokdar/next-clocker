import { expect, type APIRequestContext } from "@playwright/test"
import type { CalendarEntryData, TimeLogInput } from "@/lib/types"

/** This chunk owns 2025-08 (no BW holidays). Everything it writes goes here. */
export const OWN_YEAR = 2025
export const OWN_MONTH = 8

export const entryUrl = (day: string) => `/api/v1/entries/${day}`

export function workLog(
  start: string,
  end: string,
  pause: number,
  location: TimeLogInput["location"] = null
): TimeLogInput {
  return { type: "work", start, end, pause, countsAsWork: false, location }
}

export function travelLog(
  start: string,
  end: string,
  countsAsWork: boolean
): TimeLogInput {
  return { type: "travel", start, end, pause: 0, countsAsWork, location: null }
}

export async function listMonth(
  request: APIRequestContext,
  year: number,
  month: number
): Promise<CalendarEntryData[]> {
  const res = await request.get(`/api/v1/entries?year=${year}&month=${month}`)
  expect(res.status()).toBe(200)
  return res.json()
}

/** Delete every entry in the owned month, so tests never depend on order. */
export async function clearOwnMonth(request: APIRequestContext) {
  for (const entry of await listMonth(request, OWN_YEAR, OWN_MONTH)) {
    const res = await request.delete(entryUrl(entry.day))
    expect(res.status()).toBe(204)
  }
}

/** Strip server-assigned log ids for comparisons. */
export function withoutIds(entry: CalendarEntryData) {
  return {
    ...entry,
    logs: entry.logs.map((log) => {
      const copy: Partial<typeof log> = { ...log }
      delete copy.id
      return copy
    }),
  }
}
