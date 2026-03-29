import type { EntryType, LogType } from "@/lib/types"

/** Convert "HH:MM" string to minutes */
export function timeToMinutes(time: string): number {
  const [hours, minutes] = time.split(":").map(Number)
  return hours * 60 + minutes
}

/** Convert minutes to "HH:MM" string */
export function minutesToTime(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`
}

/** Calculate duration of a time log in minutes (end - start - pause). Returns 0 if open-ended. */
export function logDuration(log: {
  start: string
  end: string | null
  pause: number
}): number {
  if (log.end === null) return 0
  return timeToMinutes(log.end) - timeToMinutes(log.start) - log.pause
}

/** Calculate total work duration of an entry in minutes.
 *  Only WORK entries have duration.
 *  Counts WORK logs + TRAVEL logs where countsAsWork=true. */
export function calculateDuration(
  logs: Array<{
    type: LogType
    start: string
    end: string | null
    pause: number
    countsAsWork: boolean
  }>,
  entryType: EntryType
): number | null {
  if (entryType !== "work") return null

  const qualifying = logs.filter(
    (log) => log.type === "work" || (log.type === "travel" && log.countsAsWork)
  )

  return qualifying.reduce((total, log) => total + logDuration(log), 0)
}

/** Calculate total pause time for a WORK entry in minutes.
 *  Includes: explicit pause from each qualifying log + gaps between qualifying logs.
 *  Qualifying = WORK logs + TRAVEL logs where countsAsWork=true.
 *  Returns null for non-WORK entries. */
export function calculatePauseTime(
  logs: Array<{
    type: LogType
    start: string
    end: string | null
    pause: number
    countsAsWork: boolean
  }>,
  entryType: EntryType
): number | null {
  if (entryType !== "work") return null

  const qualifying = logs
    .filter(
      (log) =>
        log.type === "work" || (log.type === "travel" && log.countsAsWork)
    )
    .sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start))

  let totalPause = 0

  // Sum explicit pause from each qualifying log
  for (const log of qualifying) {
    totalPause += log.pause
  }

  // Sum gaps between consecutive qualifying logs
  for (let i = 1; i < qualifying.length; i++) {
    const prev = qualifying[i - 1]
    const curr = qualifying[i]
    if (prev.end !== null) {
      const gap = timeToMinutes(curr.start) - timeToMinutes(prev.end)
      if (gap > 0) {
        totalPause += gap
      }
    }
  }

  return totalPause
}

/** Check if two time ranges overlap */
export function isOverlapping(
  left: { start: string; end: string },
  right: { start: string; end: string }
): boolean {
  const ls = timeToMinutes(left.start)
  const le = timeToMinutes(left.end)
  const rs = timeToMinutes(right.start)
  const re = timeToMinutes(right.end)

  return (le > rs && le < re) || (ls > rs && ls < re) || (ls <= rs && le >= re)
}

/** Validate a list of time log inputs. Returns error message or null if valid.
 *  Checks: max 1 open-ended log, no overlapping logs. */
export function validateTimeLogs(
  logs: Array<{ start: string; end: string | null }>
): string | null {
  const sorted = [...logs].sort(
    (a, b) => timeToMinutes(a.start) - timeToMinutes(b.start)
  )

  // Check all pairs (combinations of 2)
  for (let i = 0; i < sorted.length; i++) {
    for (let j = i + 1; j < sorted.length; j++) {
      const a = sorted[i]
      const b = sorted[j]

      // Both must have end times to check overlap; otherwise check for multiple open-ended
      if (a.end === null || b.end === null) {
        if (a.end === null && b.end === null) {
          return "Only one open-ended time log is allowed"
        }
        continue
      }

      if (
        isOverlapping(
          { start: a.start, end: a.end },
          { start: b.start, end: b.end }
        )
      ) {
        return "Time logs must not overlap"
      }
    }
  }

  return null
}
