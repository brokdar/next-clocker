// Entry types
export const ENTRY_TYPES = [
  "work",
  "vacation",
  "holiday",
  "sick",
  "flextime",
] as const
export type EntryType = (typeof ENTRY_TYPES)[number]

// Log types
export const LOG_TYPES = ["work", "travel"] as const
export type LogType = (typeof LOG_TYPES)[number]

// Location types
export const LOCATION_TYPES = ["home", "office", "customer"] as const
export type LocationType = (typeof LOCATION_TYPES)[number]

// Violation types
export const VIOLATION_TYPES = [
  "max_work_hours_exceeded",
  "break_time_violation",
  "insufficient_rest_period",
] as const
export type ViolationType = (typeof VIOLATION_TYPES)[number]

// Data interfaces
export interface TimeLogData {
  id: number
  type: LogType
  start: string // "HH:MM"
  end: string | null // "HH:MM" or null for open-ended
  pause: number // minutes
  countsAsWork: boolean
  location?: LocationType | null
}

// Form-level time log (no id, used by entry drawer)
export interface TimeLogRowData {
  type: LogType
  start: string
  end: string | null
  pause: number
  countsAsWork: boolean
  location: LocationType | null
}

export interface CalendarEntryData {
  day: string // "YYYY-MM-DD"
  type: EntryType
  logs: TimeLogData[]
  note?: string | null
  acknowledgedViolations?: string[] | null
}

export interface ComplianceViolation {
  day: string
  type: ViolationType
  details: string
}

export interface TypeCount {
  work: number
  vacation: number
  holiday: number
  sick: number
  flexDays: number
  travel: number
}

export interface Statistics {
  entryCounts: TypeCount
  totalWorkMinutes: number
  flextimeBalance: number // minutes, can be negative
  complianceViolations: ComplianceViolation[]
}

// Statistics configuration (all values in minutes)
export interface StatisticsConfig {
  standardWorkMinutes: number // default 480 (8h)
  maxWorkMinutes: number // default 600 (10h)
  minBreakThreshold: number // default 360 (6h)
  minBreakDuration: number // default 30
  maxBreakThreshold: number // default 540 (9h)
  maxBreakDuration: number // default 45
  minRestPeriod: number // default 660 (11h)
}

// App settings stored in DB
export interface AppSettings extends StatisticsConfig {
  holidayState: string // default "BW"
  defaultPauseMinutes: number // default 45
}

export const DEFAULT_SETTINGS: AppSettings = {
  standardWorkMinutes: 480,
  maxWorkMinutes: 600,
  minBreakThreshold: 360,
  minBreakDuration: 30,
  maxBreakThreshold: 540,
  maxBreakDuration: 45,
  minRestPeriod: 660,
  holidayState: "BW",
  defaultPauseMinutes: 45,
}

// Input types (for creating/updating — no id on logs)
export interface TimeLogInput {
  type: LogType
  start: string
  end: string | null
  pause: number
  countsAsWork: boolean
  location?: LocationType | null
}

export interface EntryInput {
  day: string
  type: EntryType
  logs: TimeLogInput[]
  note?: string | null
  acknowledgedViolations?: string[] | null
}

/** How a day's entry is transferred onto another day */
export type TransferMode = "move" | "copy"

/** A day as it was before a change: `entry: null` means the day was empty */
export interface DaySnapshot {
  day: string
  entry: EntryInput | null
}

export interface TransferResult {
  entry: CalendarEntryData
  /** Restoring these snapshots reverts the transfer */
  undo: DaySnapshot[]
}

// Server action result pattern
export interface ActionResult<T = unknown> {
  success: boolean
  data?: T
  error?: string
}

// Bulk entry creation — non-work types only
export const BULK_ENTRY_TYPES = [
  "vacation",
  "holiday",
  "sick",
  "flextime",
] as const
export type BulkEntryType = (typeof BULK_ENTRY_TYPES)[number]

export interface BulkEntryInput {
  type: BulkEntryType
  startDate: string // "YYYY-MM-DD"
  endDate: string // "YYYY-MM-DD"
  note?: string | null
}

export interface BulkEntryPreviewInput {
  startDate: string
  endDate: string
}

export interface BulkEntryPreview {
  eligible: string[]
  skippedWeekends: string[]
  skippedExisting: string[]
}

export interface BulkEntryResult {
  created: number
  skippedWeekends: number
  skippedExisting: number
  createdDates: string[]
  skippedExistingDates: string[]
}

// Per-month statistics for yearly breakdown
export interface MonthlyStatistics {
  month: number // 1-12
  entryCounts: TypeCount
  totalWorkMinutes: number
  flextimeBalance: number // monthly delta
  locationSplit: { home: number; office: number; customer: number }
  commuteMinutes: number
  workTravelMinutes: number
  commuteTripCount: number
  workTravelTripCount: number
}

// Aggregated yearly statistics with per-month breakdown
export interface YearlyStatisticsData {
  months: MonthlyStatistics[] // always 12 entries
  totals: Omit<MonthlyStatistics, "month">
  cumulativeFlextime: number[] // 12 running sums
}

// Month view data
export interface MonthViewData {
  year: number
  month: number
  entries: CalendarEntryData[]
  today: string
}
