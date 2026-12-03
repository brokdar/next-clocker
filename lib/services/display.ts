/** Check if a date string "YYYY-MM-DD" falls on weekend */
export function isWeekend(day: string): boolean {
  const date = new Date(day + "T00:00:00")
  const dow = date.getDay()
  return dow === 0 || dow === 6
}

/** Get weekday name for a date string */
export function getWeekdayName(day: string): string {
  const date = new Date(day + "T00:00:00")
  return date.toLocaleDateString("en-US", { weekday: "long" })
}

/** Get "Month YYYY" for a date string */
export function monthName(year: number, month: number): string {
  const date = new Date(year, month - 1, 1)
  return date.toLocaleDateString("en-US", { month: "long", year: "numeric" })
}

/** Format minutes as "HH:MM" or "-HH:MM" for negative. Returns "" for null. */
export function formatMinutes(minutes: number | null): string {
  if (minutes === null) return ""
  const sign = minutes < 0 ? "-" : ""
  const abs = Math.abs(minutes)
  const h = Math.floor(abs / 60)
  const m = abs % 60
  return `${sign}${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`
}

/** Format time string or return "" for null */
export function formatTime(time: string | null): string {
  if (time === null) return ""
  return time
}

/** Get the number of days in a month */
export function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate()
}

/** Get first and last day of month as ISO date strings */
export function getMonthRange(year: number, month: number): [string, string] {
  const pad = (n: number) => String(n).padStart(2, "0")
  const first = `${year}-${pad(month)}-01`
  const lastDay = getDaysInMonth(year, month)
  const last = `${year}-${pad(month)}-${pad(lastDay)}`
  return [first, last]
}

/** Check if a date is a workday (Mon-Fri) */
export function isWorkDay(day: string): boolean {
  return !isWeekend(day)
}

/** Compact day label for toasts and drag previews: "Tue 14 Mar" */
export function formatDayShort(day: string): string {
  const date = new Date(day + "T00:00:00")
  const weekday = date.toLocaleDateString("en-US", { weekday: "short" })
  const month = date.toLocaleDateString("en-US", { month: "short" })
  return `${weekday} ${date.getDate()} ${month}`
}

/** Spoken-style day label for accessible names: "Monday, November 2" */
export function formatDayLong(day: string): string {
  return new Date(day + "T00:00:00").toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  })
}

/** Local "YYYY-MM-DD" for a Date (never toISOString, which shifts to UTC) */
function toDayString(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, "0")
  const d = String(date.getDate()).padStart(2, "0")
  return `${y}-${m}-${d}`
}

/** The day `delta` days from `day`: shiftDay("2026-03-01", -1) → "2026-02-28" */
export function shiftDay(day: string, delta: number): string {
  const date = new Date(day + "T00:00:00")
  date.setDate(date.getDate() + delta)
  return toDayString(date)
}

/** Every day from `start` to `end`, inclusive; empty when start > end */
export function daysInRange(start: string, end: string): string[] {
  const days: string[] = []
  for (let day = start; day <= end; day = shiftDay(day, 1)) {
    days.push(day)
  }
  return days
}
