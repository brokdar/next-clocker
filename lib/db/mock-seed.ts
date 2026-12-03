import { sql } from "drizzle-orm"
import { calendarEntry, timeLog, settings } from "./schema"
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3"
import type * as schema from "./schema"
import { getGermanHolidays } from "@/lib/holidays"

type DB = BetterSQLite3Database<typeof schema>

// Mock data uses Baden-Württemberg public holidays, resolved per year so the
// seed keeps working whatever the current year is.
const MOCK_HOLIDAY_STATE = "BW"

function holidaysFor(year: number): Record<string, string> {
  return Object.fromEntries(getGermanHolidays(year, MOCK_HOLIDAY_STATE))
}

const pad = (n: number) => String(n).padStart(2, "0")

function formatDay(year: number, month: number, day: number): string {
  return `${year}-${pad(month)}-${pad(day)}`
}

function isWeekend(dateStr: string): boolean {
  const d = new Date(dateStr + "T12:00:00Z")
  const dow = d.getUTCDay()
  return dow === 0 || dow === 6
}

function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate()
}

interface MockLog {
  type: "work" | "travel"
  start: string
  end: string | null
  pause: number
  countsAsWork: number
  location: string | null
}

interface MockEntry {
  day: string
  type: "work" | "vacation" | "holiday" | "sick" | "flextime"
  logs: MockLog[]
  note?: string | null
}

function workLog(
  start: string,
  end: string | null,
  pause: number = 30,
  location: "home" | "office" | "customer" | null = null
): MockLog {
  return { type: "work", start, end, pause, countsAsWork: 0, location }
}

function travelLog(
  start: string,
  end: string,
  countsAsWork: boolean = false
): MockLog {
  return {
    type: "travel",
    start,
    end,
    pause: 0,
    countsAsWork: countsAsWork ? 1 : 0,
    location: null,
  }
}

// Deterministic "random" based on date string
function hashDay(day: string): number {
  let h = 0
  for (let i = 0; i < day.length; i++) {
    h = ((h << 5) - h + day.charCodeAt(i)) | 0
  }
  return Math.abs(h)
}

// Standard work schedules with variety
const WORK_SCHEDULES: Array<{ start: string; end: string; pause: number }> = [
  { start: "08:00", end: "17:00", pause: 30 }, // 8.5h - 30min = 8h = +0
  { start: "08:00", end: "17:30", pause: 30 }, // +30min
  { start: "07:30", end: "16:30", pause: 30 }, // +30min
  { start: "08:00", end: "16:00", pause: 30 }, // -30min
  { start: "08:30", end: "17:00", pause: 30 }, // 0
  { start: "08:00", end: "16:30", pause: 30 }, // 0
  { start: "09:00", end: "18:00", pause: 30 }, // late start, 0
  { start: "07:45", end: "17:15", pause: 45 }, // long break, 0
  { start: "08:00", end: "17:15", pause: 30 }, // +15min
  { start: "08:00", end: "16:45", pause: 30 }, // -15min
]

const LOCATIONS: ("home" | "office" | "customer")[] = [
  "home",
  "office",
  "office",
  "home",
  "customer",
]

function generateWorkEntry(day: string): MockEntry {
  const h = hashDay(day)
  const schedule = WORK_SCHEDULES[h % WORK_SCHEDULES.length]
  const location = LOCATIONS[h % LOCATIONS.length]
  return {
    day,
    type: "work",
    logs: [workLog(schedule.start, schedule.end, schedule.pause, location)],
  }
}

/**
 * Build rich, scenario-varied data for a given month. Scenarios are dispatched
 * by the index of the workday within the month, so the same narrative (split
 * days, vacation block, violation days, sick, flextime, open-ended) lights up
 * whichever month the app is currently showing.
 */
function buildRichMonth(
  year: number,
  month: number,
  holidays: Record<string, string>
): MockEntry[] {
  const entries: MockEntry[] = []
  const daysInMonth = getDaysInMonth(year, month)

  // Collect workdays (Mon-Fri, not holidays) in order
  const workdays: string[] = []
  for (let d = 1; d <= daysInMonth; d++) {
    const day = formatDay(year, month, d)
    if (isWeekend(day)) continue
    if (day in holidays) continue
    workdays.push(day)
  }

  const scenarios: Array<(day: string) => MockEntry> = [
    // 0 — Standard office day
    (day) => ({
      day,
      type: "work",
      logs: [workLog("08:00", "17:00", 30, "office")],
    }),
    // 1 — Split-log morning office + afternoon home
    (day) => ({
      day,
      type: "work",
      logs: [
        workLog("08:00", "12:00", 0, "office"),
        workLog("13:00", "17:30", 0, "home"),
      ],
      note: "Left office early for plumber, finished from home",
    }),
    // 2 — Office + uncounted afternoon travel
    (day) => ({
      day,
      type: "work",
      logs: [
        workLog("07:30", "15:30", 30, "office"),
        travelLog("16:00", "17:30", false),
      ],
      note: "Team standup at 08:00, commute to Hamburg",
    }),
    // 3 — Customer day: travel + work + travel (counted in / uncounted out)
    (day) => ({
      day,
      type: "work",
      logs: [
        travelLog("06:30", "08:00", true),
        workLog("08:00", "16:30", 45, "customer"),
        travelLog("16:30", "18:30", false),
      ],
      note: "Full-day workshop at BMW Munich",
    }),
    // 4 — Short home day, negative flex
    (day) => ({
      day,
      type: "work",
      logs: [workLog("09:00", "16:00", 30, "home")],
    }),
    // 5 — Customer onsite + counted-as-work travel home
    (day) => ({
      day,
      type: "work",
      logs: [
        workLog("08:00", "17:00", 30, "customer"),
        travelLog("17:30", "19:00", true),
      ],
      note: "Client onsite sprint review",
    }),
    // 6 — Vacation
    (day) => ({ day, type: "vacation", logs: [] }),
    // 7 — Vacation (block day 2)
    (day) => ({ day, type: "vacation", logs: [] }),
    // 8 — VIOLATION: max_work_hours + break too short
    (day) => ({
      day,
      type: "work",
      logs: [
        workLog("07:00", "13:00", 15, "office"),
        workLog("13:15", "19:15", 10, "customer"),
      ],
    }),
    // 9 — VIOLATION: insufficient rest period (prev day ended 19:15)
    (day) => ({
      day,
      type: "work",
      logs: [workLog("04:00", "12:30", 30, "home")],
      note: "Early start for US call",
    }),
    // 10 — Sick day
    (day) => ({ day, type: "sick", logs: [] }),
    // 11 — Light home day
    (day) => ({
      day,
      type: "work",
      logs: [workLog("09:00", "17:00", 30, "home")],
    }),
    // 12 — Office with long lunch (multi-log)
    (day) => ({
      day,
      type: "work",
      logs: [
        workLog("08:00", "12:00", 0, "office"),
        workLog("13:30", "18:00", 0, "office"),
      ],
      note: "Long lunch with team",
    }),
    // 13 — Home + travel + customer (afternoon meeting)
    (day) => ({
      day,
      type: "work",
      logs: [
        workLog("08:00", "12:00", 0, "home"),
        travelLog("12:30", "13:30", false),
        workLog("13:30", "17:00", 0, "customer"),
      ],
      note: "Afternoon client meeting downtown",
    }),
    // 14 — Flextime day off
    (day) => ({ day, type: "flextime", logs: [] }),
    // 15 — Standard office
    (day) => ({
      day,
      type: "work",
      logs: [workLog("08:00", "17:00", 30, "office")],
    }),
    // 16 — Short home leaving early
    (day) => ({
      day,
      type: "work",
      logs: [workLog("08:00", "16:30", 30, "home")],
    }),
    // 17 — Open-ended (still working)
    (day) => ({
      day,
      type: "work",
      logs: [
        workLog("08:00", "12:30", 0, "office"),
        workLog("13:30", null, 0, "home"),
      ],
      note: "WFH afternoon, still working",
    }),
    // 18 — Full customer day, travel both ways counted
    (day) => ({
      day,
      type: "work",
      logs: [
        travelLog("07:00", "08:30", true),
        workLog("08:30", "16:00", 30, "customer"),
        travelLog("16:00", "17:30", true),
      ],
      note: "SAP workshop in Walldorf",
    }),
    // 19 — Home, slightly over standard
    (day) => ({
      day,
      type: "work",
      logs: [workLog("08:00", "17:15", 30, "home")],
    }),
  ]

  workdays.forEach((day, i) => {
    const scenario = scenarios[i]
    entries.push(scenario ? scenario(day) : generateWorkEntry(day))
  })

  return entries
}

/**
 * Fill prior months of the given year (before the rich/current month) with
 * varied work data plus a couple of vacation / sick / travel highlights.
 * Dates are chosen by day-of-month so the seed stays deterministic but isn't
 * anchored to a specific calendar month.
 */
function buildPriorMonths(
  year: number,
  currentMonth: number,
  holidays: Record<string, string>
): MockEntry[] {
  const entries: MockEntry[] = []

  for (let month = 1; month < currentMonth; month++) {
    const days = getDaysInMonth(year, month)
    // Deterministic highlight days within each prior month
    const vacationDays = new Set([
      formatDay(year, month, 12),
      formatDay(year, month, 13),
    ])
    const sickDay = formatDay(year, month, 26)
    const travelDay = formatDay(year, month, 5)

    for (let d = 1; d <= days; d++) {
      const day = formatDay(year, month, d)
      if (isWeekend(day)) continue
      if (day in holidays) continue

      if (vacationDays.has(day)) {
        entries.push({ day, type: "vacation", logs: [] })
      } else if (day === sickDay) {
        entries.push({ day, type: "sick", logs: [] })
      } else if (day === travelDay) {
        entries.push({
          day,
          type: "work",
          logs: [workLog("08:00", "14:00"), travelLog("14:30", "17:00", false)],
        })
      } else {
        entries.push(generateWorkEntry(day))
      }
    }
  }

  return entries
}

function buildPriorYear(
  year: number,
  holidays: Record<string, string>
): MockEntry[] {
  const entries: MockEntry[] = []
  // Vacation week in July
  const vacationDays = new Set([
    `${year}-07-14`,
    `${year}-07-15`,
    `${year}-07-16`,
    `${year}-07-17`,
    `${year}-07-18`,
  ])
  // Sick days in November
  const sickDays = new Set([`${year}-11-17`, `${year}-11-18`])

  for (let month = 1; month <= 12; month++) {
    const days = getDaysInMonth(year, month)
    let workCount = 0
    for (let d = 1; d <= days; d++) {
      const day = formatDay(year, month, d)
      if (isWeekend(day)) continue
      if (day in holidays) continue

      if (vacationDays.has(day)) {
        entries.push({ day, type: "vacation", logs: [] })
        continue
      }
      if (sickDays.has(day)) {
        entries.push({ day, type: "sick", logs: [] })
        continue
      }

      // Add ~5 work entries per month spread across the month
      const h = hashDay(day)
      if (workCount < 5 && h % 4 === 0) {
        entries.push(generateWorkEntry(day))
        workCount++
      } else if (workCount < 5 && d > 20) {
        // Ensure at least 5 per month by end of month
        entries.push(generateWorkEntry(day))
        workCount++
      }
    }
  }

  return entries
}

export function seedMockData(db: DB): void {
  // Idempotency: skip if data already exists
  const count = db
    .select({ count: sql<number>`count(*)` })
    .from(calendarEntry)
    .get()
  if (count && count.count > 0) return

  console.log("[mock] Seeding mock database...")

  // Insert settings
  const settingsData = [
    { key: "standardWorkMinutes", value: "480" },
    { key: "maxWorkMinutes", value: "600" },
    { key: "minBreakThreshold", value: "360" },
    { key: "minBreakDuration", value: "30" },
    { key: "maxBreakThreshold", value: "540" },
    { key: "maxBreakDuration", value: "45" },
    { key: "minRestPeriod", value: "660" },
    { key: "holidayState", value: "BW" },
    { key: "defaultPauseMinutes", value: "45" },
  ]

  for (const s of settingsData) {
    db.insert(settings).values(s).run()
  }

  // Collect all entries
  const allEntries: MockEntry[] = []

  // Resolve "now" so the rich dataset always lands on the real current month
  const now = new Date()
  const currentYear = now.getFullYear()
  const currentMonth = now.getMonth() + 1
  const priorYear = currentYear - 1
  const priorHolidays = holidaysFor(priorYear)
  const currentHolidays = holidaysFor(currentYear)

  for (const day of [
    ...Object.keys(priorHolidays),
    ...Object.keys(currentHolidays),
  ]) {
    allEntries.push({ day, type: "holiday", logs: [] })
  }

  // Sparse data for the previous year
  allEntries.push(...buildPriorYear(priorYear, priorHolidays))

  // Months of the current year before the current month
  allEntries.push(
    ...buildPriorMonths(currentYear, currentMonth, currentHolidays)
  )

  // Current month — rich, scenario-varied data
  allEntries.push(...buildRichMonth(currentYear, currentMonth, currentHolidays))

  // Insert all entries in a single transaction
  db.transaction((tx) => {
    for (const entry of allEntries) {
      tx.insert(calendarEntry)
        .values({
          day: entry.day,
          type: entry.type,
          note: entry.note ?? null,
        })
        .onConflictDoNothing()
        .run()

      for (const log of entry.logs) {
        tx.insert(timeLog)
          .values({
            type: log.type,
            start: log.start,
            end: log.end,
            pause: log.pause,
            countsAsWork: log.countsAsWork,
            location: log.location,
            day: entry.day,
          })
          .run()
      }
    }
  })

  const finalCount = db
    .select({ count: sql<number>`count(*)` })
    .from(calendarEntry)
    .get()
  console.log(`[mock] Seeded ${finalCount?.count ?? 0} calendar entries`)
}
