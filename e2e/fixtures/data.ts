/**
 * Deterministic dummy data for the e2e suite. No real records, no dependence
 * on "today": everything lives in the fixed year 2025.
 *
 * Month ownership: each chunk only touches the months assigned below, so specs
 * never collide and a chunk can run serially against one seeded database.
 *
 *   2025-01, 2025-02  reference data (READ-ONLY): flextime, statistics, a11y,
 *                     visual, smoke, navigation
 *   2025-03           entry-drawer
 *   2025-04           compliance
 *   2025-06           calendar-ops
 *   2025-07           settings
 *   2025-08           api-reports
 *   2025-09           backup
 *   2025-10..12       free (empty except holidays)
 *
 * Expected values (default settings: 8h standard day) are derived by hand and
 * written next to each day so assertions don't just echo the app's output.
 */
import type { EntryInput } from "@/lib/types"
import { DEFAULT_SETTINGS } from "@/lib/types"

export const FIXTURE_YEAR = 2025
export const FIXTURE_HOLIDAY_STATE = "BW"
export const FIXTURE_SETTINGS = DEFAULT_SETTINGS

const work = (
  start: string,
  end: string,
  pause: number,
  location: "home" | "office" | "customer" | null
) => ({
  type: "work" as const,
  start,
  end,
  pause,
  countsAsWork: false,
  location,
})

const travel = (start: string, end: string, countsAsWork: boolean) => ({
  type: "travel" as const,
  start,
  end,
  pause: 0,
  countsAsWork,
  location: null,
})

/** Reference entries. Holidays for 2025 (BW) are added by the seed. */
export const REFERENCE_ENTRIES: EntryInput[] = [
  // ── January 2025 (holidays: 01-01 Neujahr, 01-06 Heilige Drei Könige) ──
  // 480 min → ±0
  {
    day: "2025-01-02",
    type: "work",
    logs: [work("08:00", "16:30", 30, "office")],
  },
  // 540 min → +60
  {
    day: "2025-01-03",
    type: "work",
    logs: [work("08:00", "17:30", 30, "home")],
  },
  // 450 min → −30
  {
    day: "2025-01-07",
    type: "work",
    logs: [work("08:00", "16:00", 30, "office")],
  },
  // 480 min work + 120 min travel NOT counted → ±0, travel day
  {
    day: "2025-01-08",
    type: "work",
    logs: [
      work("08:00", "16:30", 30, "customer"),
      travel("17:00", "19:00", false),
    ],
    note: "Customer workshop",
  },
  { day: "2025-01-09", type: "vacation", logs: [] },
  { day: "2025-01-10", type: "sick", logs: [] },
  // flextime day → −480
  { day: "2025-01-13", type: "flextime", logs: [] },
  // 645 min → +165, VIOLATION: max work hours (> 600)
  {
    day: "2025-01-14",
    type: "work",
    logs: [work("07:00", "18:30", 45, "office")],
  },
  // 480 min → ±0 (rest since 18:30 = 13.5h, fine)
  {
    day: "2025-01-15",
    type: "work",
    logs: [work("08:00", "16:45", 45, "home")],
  },

  // ── February 2025 (no holidays) ──
  // 510 min → +30
  {
    day: "2025-02-03",
    type: "work",
    logs: [work("08:00", "17:00", 30, "office")],
  },
  // 480 min → ±0
  {
    day: "2025-02-04",
    type: "work",
    logs: [work("09:00", "17:30", 30, "home")],
  },
  // 420 min work + 90 min travel counted → 510 → +30, travel day
  {
    day: "2025-02-05",
    type: "work",
    logs: [
      work("08:00", "15:30", 30, "customer"),
      travel("16:00", "17:30", true),
    ],
  },
  { day: "2025-02-06", type: "vacation", logs: [] },
  { day: "2025-02-07", type: "vacation", logs: [] },
  // 330 min → −150 (under 6h, no break needed)
  {
    day: "2025-02-10",
    type: "work",
    logs: [work("08:00", "13:30", 0, "office")],
  },
]

/**
 * Hand-derived expectations for the reference data.
 * January: 7 counted days (6 work + 1 flextime), 3075 of 3360 min → −285 (−4:45)
 * February: 4 work days, 1830 of 1920 min → −90 (−1:30)
 * Year 2025 (only reference data): −375 (−6:15)
 */
export const EXPECTED = {
  january: {
    workDays: 6,
    flexDays: 1,
    vacation: 1,
    sick: 1,
    holidays: 2,
    travelDays: 1,
    workedMinutes: 3075,
    flextimeMinutes: -285,
    violations: 1,
  },
  february: {
    workDays: 4,
    flexDays: 0,
    vacation: 2,
    sick: 0,
    holidays: 0,
    travelDays: 1,
    workedMinutes: 1830,
    flextimeMinutes: -90,
    violations: 0,
  },
  year: {
    holidays: 12,
    flextimeMinutes: -375,
  },
} as const
