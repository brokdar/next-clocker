import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core"
import { relations } from "drizzle-orm"

export const calendarEntry = sqliteTable("calendarEntry", {
  day: text("day").primaryKey(),
  type: text("type", {
    enum: ["work", "vacation", "holiday", "sick", "flextime"],
  }).notNull(),
  note: text("note"),
  acknowledgedViolations: text("acknowledgedViolations"),
})

export const timeLog = sqliteTable("timeLog", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  type: text("type", { enum: ["work", "travel"] }).notNull(),
  start: text("start").notNull(),
  end: text("end"),
  pause: integer("pause").notNull().default(0),
  countsAsWork: integer("countsAsWork").notNull().default(0),
  location: text("location"),
  day: text("day")
    .notNull()
    .references(() => calendarEntry.day, { onDelete: "cascade" }),
})

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
})

export const calendarEntryRelations = relations(calendarEntry, ({ many }) => ({
  timeLogs: many(timeLog),
}))

export const timeLogRelations = relations(timeLog, ({ one }) => ({
  entry: one(calendarEntry, {
    fields: [timeLog.day],
    references: [calendarEntry.day],
  }),
}))
