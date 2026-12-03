import Link from "next/link"
import { cn } from "@/lib/utils"
import { getWeekdayName } from "@/lib/services/display"
import type { EntryType } from "@/lib/types"
import type { MonthDayData } from "@/app/statistics/[year]/page"

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
]

const DAY_HEADERS = ["M", "T", "W", "T", "F", "S", "S"]

function getISODayOfWeek(year: number, month: number, day: number): number {
  const d = new Date(year, month - 1, day)
  return (d.getDay() + 6) % 7
}

const ENTRY_LABELS: Record<EntryType, string> = {
  work: "Work",
  vacation: "Vacation",
  holiday: "Holiday",
  sick: "Sick leave",
  flextime: "Flex time",
}

const ENTRY_BG_CLASS: Record<EntryType, string> = {
  work: "bg-entry-work-bg text-entry-work-text",
  vacation: "bg-entry-vacation-bg text-entry-vacation-text",
  holiday: "bg-entry-holiday-bg text-entry-holiday-text",
  sick: "bg-entry-sick-bg text-entry-sick-text",
  flextime: "bg-entry-flextime-bg text-entry-flextime-text",
}

interface MonthMiniCalendarProps {
  year: number
  month: number
  days: MonthDayData[]
}

export function MonthMiniCalendar({
  year,
  month,
  days,
}: MonthMiniCalendarProps) {
  const firstDayOffset = getISODayOfWeek(year, month, 1)
  const pad = (n: number) => String(n).padStart(2, "0")

  return (
    <section
      className="overflow-hidden rounded-lg border bg-card shadow-sm"
      aria-labelledby={`month-${month}-title`}
    >
      {/* Month header — full-width primary bar */}
      <h2 id={`month-${month}-title`}>
        <Link
          href={`/calendar/${year}/${month}`}
          className="block bg-primary px-3 py-2.5 text-center text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-primary-foreground"
        >
          {MONTH_NAMES[month - 1]}
        </Link>
      </h2>

      <div className="p-3">
        {/* Weekday headers */}
        <div
          className="mb-2 grid grid-cols-7 gap-1 border-b pb-2"
          aria-hidden="true"
        >
          {DAY_HEADERS.map((d, i) => (
            <div
              key={i}
              className={cn(
                "text-center text-[11px] font-medium tracking-wide uppercase",
                "text-muted-foreground"
              )}
            >
              {d}
            </div>
          ))}
        </div>

        {/* Day grid */}
        <div className="grid grid-cols-7 gap-1">
          {/* Empty leading cells */}
          {Array.from({ length: firstDayOffset }).map((_, i) => (
            <div key={`empty-${i}`} aria-hidden="true" />
          ))}

          {/* Day cells */}
          {days.map(({ day, type, isWeekend: weekend }) => {
            const dateStr = `${year}-${pad(month)}-${pad(day)}`
            const colorClass = type
              ? ENTRY_BG_CLASS[type]
              : weekend
                ? "bg-entry-weekend-bg text-foreground/70"
                : ""
            // Names the day and its entry type, so meaning never rests on color
            const label = `${getWeekdayName(dateStr)}, ${MONTH_NAMES[month - 1]} ${day}: ${
              type ? ENTRY_LABELS[type] : weekend ? "Weekend" : "No entry"
            }`

            return (
              <Link
                key={day}
                href={`/calendar/${year}/${month}?day=${dateStr}`}
                aria-label={label}
                title={label}
                // Month header is the keyboard route in; 365 tab stops is a trap
                tabIndex={-1}
                className={cn(
                  "flex aspect-square items-center justify-center rounded text-xs font-medium transition-transform hover:scale-110 hover:opacity-80 motion-reduce:transition-none motion-reduce:hover:scale-100",
                  colorClass,
                  !type && !weekend && "text-foreground/70"
                )}
              >
                {day}
              </Link>
            )
          })}
        </div>
      </div>
    </section>
  )
}
