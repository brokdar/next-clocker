import { z } from "zod/v4"

// Time string validation (HH:MM format)
const timeString = z.string().regex(/^\d{2}:\d{2}$/, "Must be HH:MM format")

// Date string validation (YYYY-MM-DD)
const dateString = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Must be YYYY-MM-DD format")

// Time log input schema
export const timeLogSchema = z
  .object({
    type: z.enum(["work", "travel"]),
    start: timeString,
    end: timeString.nullable(),
    pause: z.number().int().min(0, "Pause cannot be negative"),
    countsAsWork: z.boolean().default(false),
    location: z.enum(["home", "office", "customer"]).nullable().default(null),
  })
  .refine(
    (log) => {
      // Only work logs can be open-ended
      if (log.end === null && log.type !== "work") {
        return false
      }
      return true
    },
    { message: "Only work logs can be open-ended (no end time)" }
  )
  .refine(
    (log) => {
      // Start must be before end
      if (log.end !== null && log.start >= log.end) {
        return false
      }
      return true
    },
    { message: "Start time must be before end time" }
  )
  .refine(
    (log) => {
      // Pause cannot exceed duration
      if (log.end === null) return true
      const [sh, sm] = log.start.split(":").map(Number)
      const [eh, em] = log.end.split(":").map(Number)
      const durationMinutes = eh * 60 + em - (sh * 60 + sm)
      return log.pause <= durationMinutes
    },
    { message: "Pause cannot exceed the log duration" }
  )

// Entry create schema
export const entryCreateSchema = z
  .object({
    day: dateString,
    type: z.enum(["work", "vacation", "holiday", "sick", "flextime"]),
    logs: z.array(timeLogSchema).default([]),
    note: z.string().max(500).nullable().default(null),
    acknowledgedViolations: z.array(z.string()).nullable().default(null),
  })
  .refine(
    (entry) => {
      // Only WORK entries can have time logs
      if (entry.type !== "work" && entry.logs.length > 0) {
        return false
      }
      return true
    },
    { message: "Only work entries can have time logs" }
  )

// Entry update schema (same as create)
export const entryUpdateSchema = entryCreateSchema

// Vacation range schema
export const vacationRangeSchema = z
  .object({
    startDate: dateString,
    endDate: dateString,
  })
  .refine((range) => range.startDate <= range.endDate, {
    message: "Start date must be before or equal to end date",
  })

// Bulk entry schema — non-work entry types applied across a date range
export const bulkEntrySchema = z
  .object({
    type: z.enum(["vacation", "holiday", "sick", "flextime"]),
    startDate: dateString,
    endDate: dateString,
    note: z.string().max(500).nullable().default(null),
  })
  .refine((range) => range.startDate <= range.endDate, {
    message: "Start date must be before or equal to end date",
  })

export const bulkPreviewSchema = vacationRangeSchema

// Query param schemas
export const dateParamSchema = z.object({
  date: dateString,
})

export const yearMonthSchema = z.object({
  year: z.coerce.number().int().min(2000).max(2100),
  month: z.coerce.number().int().min(1).max(12),
})

export const yearSchema = z.object({
  year: z.coerce.number().int().min(2000).max(2100),
})

// Settings update schema
export const settingsSchema = z
  .object({
    standardWorkMinutes: z.number().int().min(1).max(1440),
    maxWorkMinutes: z.number().int().min(1).max(1440),
    minBreakThreshold: z.number().int().min(0).max(1440),
    minBreakDuration: z.number().int().min(0).max(1440),
    maxBreakThreshold: z.number().int().min(0).max(1440),
    maxBreakDuration: z.number().int().min(0).max(1440),
    minRestPeriod: z.number().int().min(0).max(1440),
    holidayState: z.string().min(1).max(5),
    defaultPauseMinutes: z.number().int().min(0).max(120),
  })
  .refine((s) => s.maxWorkMinutes >= s.standardWorkMinutes, {
    message: "Max work hours must be >= standard work hours",
  })
  .refine((s) => s.maxBreakThreshold >= s.minBreakThreshold, {
    message: "Max break threshold must be >= min break threshold",
  })

// Copy entry schema
export const copyEntrySchema = z.object({
  targetDate: dateString,
  sourceDate: dateString,
})

// Transfer (move/copy) a day's entry onto another day
export const transferEntrySchema = z
  .object({
    sourceDate: dateString,
    targetDate: dateString,
  })
  .refine((t) => t.sourceDate !== t.targetDate, {
    message: "Source and target day must differ",
  })

// Snapshot of a day as read from the database, used to undo a transfer.
// Deliberately lenient: it restores stored data verbatim, it does not re-judge it.
const snapshotLogSchema = z.object({
  type: z.enum(["work", "travel"]),
  start: timeString,
  end: timeString.nullable(),
  pause: z.number().int().min(0),
  countsAsWork: z.boolean(),
  location: z.enum(["home", "office", "customer"]).nullable().optional(),
})

export const daySnapshotsSchema = z
  .array(
    z.object({
      day: dateString,
      entry: z
        .object({
          day: dateString,
          type: z.enum(["work", "vacation", "holiday", "sick", "flextime"]),
          logs: z.array(snapshotLogSchema),
          note: z.string().max(500).nullable().optional(),
          acknowledgedViolations: z.array(z.string()).nullable().optional(),
        })
        .nullable(),
    })
  )
  .min(1)
  .max(2)
  .refine((snaps) => snaps.every((s) => !s.entry || s.entry.day === s.day), {
    message: "Snapshot entry must belong to its day",
  })
