import { sql } from "drizzle-orm"
import { calendarEntry, timeLog, settings } from "./schema"
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3"
import type * as schema from "./schema"

type DB = BetterSQLite3Database<typeof schema>

// Baden-Württemberg public holidays
const BW_HOLIDAYS_2026: Record<string, string> = {
  "2026-01-01": "Neujahr",
  "2026-01-06": "Heilige Drei Könige",
  "2026-04-03": "Karfreitag",
  "2026-04-06": "Ostermontag",
  "2026-05-01": "Tag der Arbeit",
  "2026-05-14": "Christi Himmelfahrt",
  "2026-05-25": "Pfingstmontag",
  "2026-06-04": "Fronleichnam",
  "2026-10-03": "Tag der Deutschen Einheit",
  "2026-11-01": "Allerheiligen",
  "2026-12-25": "1. Weihnachtstag",
  "2026-12-26": "2. Weihnachtstag",
}

const BW_HOLIDAYS_2025: Record<string, string> = {
  "2025-01-01": "Neujahr",
  "2025-01-06": "Heilige Drei Könige",
  "2025-04-18": "Karfreitag",
  "2025-04-21": "Ostermontag",
  "2025-05-01": "Tag der Arbeit",
  "2025-05-29": "Christi Himmelfahrt",
  "2025-06-09": "Pfingstmontag",
  "2025-06-19": "Fronleichnam",
  "2025-10-03": "Tag der Deutschen Einheit",
  "2025-11-01": "Allerheiligen",
  "2025-12-25": "1. Weihnachtstag",
  "2025-12-26": "2. Weihnachtstag",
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

function buildMarch2026(): MockEntry[] {
  const entries: MockEntry[] = []

  // Mar 2 Mon - Standard day, 0 flex, office
  entries.push({
    day: "2026-03-02",
    type: "work",
    logs: [workLog("08:00", "17:00", 30, "office")],
  })

  // Mar 3 Tue - Multi-log: morning office, afternoon home (split day)
  entries.push({
    day: "2026-03-03",
    type: "work",
    logs: [
      workLog("08:00", "12:00", 0, "office"),
      workLog("13:00", "17:30", 0, "home"),
    ],
    note: "Left office early for plumber, finished from home",
  })

  // Mar 4 Wed - Early start, office, travel in afternoon (not counted)
  entries.push({
    day: "2026-03-04",
    type: "work",
    logs: [
      workLog("07:30", "15:30", 30, "office"),
      travelLog("16:00", "17:30", false),
    ],
    note: "Team standup at 08:00, commute to Hamburg",
  })

  // Mar 5 Thu - Customer day: travel + work + travel (mixed locations)
  entries.push({
    day: "2026-03-05",
    type: "work",
    logs: [
      travelLog("06:30", "08:00", true),
      workLog("08:00", "16:30", 45, "customer"),
      travelLog("16:30", "18:30", false),
    ],
    note: "Full-day workshop at BMW Munich",
  })

  // Mar 6 Fri - Short home day, negative flex (-1h)
  entries.push({
    day: "2026-03-06",
    type: "work",
    logs: [workLog("09:00", "16:00", 30, "home")],
  })

  // Mar 9 Mon - Multi-log: work + travel (countsAsWork), customer site
  entries.push({
    day: "2026-03-09",
    type: "work",
    logs: [
      workLog("08:00", "17:00", 30, "customer"),
      travelLog("17:30", "19:00", true),
    ],
    note: "Client onsite sprint review",
  })

  // Mar 10-11 Tue-Wed - Vacation
  entries.push({ day: "2026-03-10", type: "vacation", logs: [] })
  entries.push({ day: "2026-03-11", type: "vacation", logs: [] })

  // Mar 12 Thu - VIOLATION: max_work_hours_exceeded + break_time_violation
  // Multi-log day that goes way over: office morning + customer afternoon
  entries.push({
    day: "2026-03-12",
    type: "work",
    logs: [
      workLog("07:00", "13:00", 15, "office"),
      workLog("13:15", "19:15", 10, "customer"),
    ],
  })

  // Mar 13 Fri - VIOLATION: insufficient_rest_period (prev end 19:15, start 04:00)
  entries.push({
    day: "2026-03-13",
    type: "work",
    logs: [workLog("04:00", "12:30", 30, "home")],
    note: "Early start for US call",
  })

  // Mar 16 Mon - Sick day
  entries.push({ day: "2026-03-16", type: "sick", logs: [] })

  // Mar 17 Tue - Back from sick, light home day
  entries.push({
    day: "2026-03-17",
    type: "work",
    logs: [workLog("09:00", "17:00", 30, "home")],
  })

  // Mar 18 Wed - Office day, two work blocks with long lunch
  entries.push({
    day: "2026-03-18",
    type: "work",
    logs: [
      workLog("08:00", "12:00", 0, "office"),
      workLog("13:30", "18:00", 0, "office"),
    ],
    note: "Long lunch with team",
  })

  // Mar 19 Thu - Home with travel for afternoon meeting
  entries.push({
    day: "2026-03-19",
    type: "work",
    logs: [
      workLog("08:00", "12:00", 0, "home"),
      travelLog("12:30", "13:30", false),
      workLog("13:30", "17:00", 0, "customer"),
    ],
    note: "Afternoon client meeting downtown",
  })

  // Mar 20 Fri - Flextime day off
  entries.push({ day: "2026-03-20", type: "flextime", logs: [] })

  // Mar 23 Mon - Standard office day
  entries.push({
    day: "2026-03-23",
    type: "work",
    logs: [workLog("08:00", "17:00", 30, "office")],
  })

  // Mar 24 Tue - Short home day, leaving early
  entries.push({
    day: "2026-03-24",
    type: "work",
    logs: [workLog("08:00", "16:30", 30, "home")],
  })

  // Mar 25 Wed - Multi-log: office morning + home afternoon, still working (open-ended)
  entries.push({
    day: "2026-03-25",
    type: "work",
    logs: [
      workLog("08:00", "12:30", 0, "office"),
      workLog("13:30", null, 0, "home"),
    ],
    note: "WFH afternoon, still working",
  })

  // Mar 26 Thu - Full customer day with both-way travel counted as work
  entries.push({
    day: "2026-03-26",
    type: "work",
    logs: [
      travelLog("07:00", "08:30", true),
      workLog("08:30", "16:00", 30, "customer"),
      travelLog("16:00", "17:30", true),
    ],
    note: "SAP workshop in Walldorf",
  })

  // Mar 27 Fri - Home day, slightly over
  entries.push({
    day: "2026-03-27",
    type: "work",
    logs: [workLog("08:00", "17:15", 30, "home")],
  })

  return entries
}

function buildJanFeb2026(holidays: Record<string, string>): MockEntry[] {
  const entries: MockEntry[] = []
  const vacationDays = new Set([
    "2026-01-12",
    "2026-01-13",
    "2026-02-16",
    "2026-02-17",
  ])
  const sickDays = new Set(["2026-01-26", "2026-02-23"])
  // A travel day in Feb
  const travelDay = "2026-02-05"

  for (let month = 1; month <= 2; month++) {
    const days = getDaysInMonth(2026, month)
    for (let d = 1; d <= days; d++) {
      const day = formatDay(2026, month, d)
      if (isWeekend(day)) continue
      if (day in holidays) continue // holiday already inserted

      if (vacationDays.has(day)) {
        entries.push({ day, type: "vacation", logs: [] })
      } else if (sickDays.has(day)) {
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

function build2025(holidays: Record<string, string>): MockEntry[] {
  const entries: MockEntry[] = []
  // Vacation week in July
  const vacationDays = new Set([
    "2025-07-14",
    "2025-07-15",
    "2025-07-16",
    "2025-07-17",
    "2025-07-18",
  ])
  // Sick days in November
  const sickDays = new Set(["2025-11-17", "2025-11-18"])

  for (let month = 1; month <= 12; month++) {
    const days = getDaysInMonth(2025, month)
    let workCount = 0
    for (let d = 1; d <= days; d++) {
      const day = formatDay(2025, month, d)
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

  // 2025 + 2026 holidays
  for (const [day] of Object.entries(BW_HOLIDAYS_2025)) {
    allEntries.push({ day, type: "holiday", logs: [] })
  }
  for (const [day] of Object.entries(BW_HOLIDAYS_2026)) {
    allEntries.push({ day, type: "holiday", logs: [] })
  }

  // 2025 sparse data
  allEntries.push(...build2025(BW_HOLIDAYS_2025))

  // Jan-Feb 2026
  allEntries.push(...buildJanFeb2026(BW_HOLIDAYS_2026))

  // March 2026 (current month, rich data)
  allEntries.push(...buildMarch2026())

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
