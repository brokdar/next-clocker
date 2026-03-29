import Link from "next/link"
import { cn } from "@/lib/utils"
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
    <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
      {/* Month header — full-width primary bar */}
      <Link
        href={`/calendar/${year}/${month}`}
        className="block bg-primary px-3 py-2.5 text-center text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
      >
        {MONTH_NAMES[month - 1]}
      </Link>

      <div className="p-3">
        {/* Weekday headers */}
        <div className="mb-2 grid grid-cols-7 gap-1 border-b pb-2">
          {DAY_HEADERS.map((d, i) => (
            <div
              key={i}
              className={cn(
                "text-center text-[11px] font-medium tracking-wide uppercase",
                i >= 5 ? "text-muted-foreground/50" : "text-muted-foreground"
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
            <div key={`empty-${i}`} />
          ))}

          {/* Day cells */}
          {days.map(({ day, type, isWeekend: weekend }) => {
            const dateStr = `${year}-${pad(month)}-${pad(day)}`
            const colorClass = type
              ? ENTRY_BG_CLASS[type]
              : weekend
                ? "bg-entry-weekend-bg text-muted-foreground"
                : ""

            return (
              <Link
                key={day}
                href={`/calendar/${year}/${month}?day=${dateStr}`}
                className={cn(
                  "flex aspect-square items-center justify-center rounded text-[12px] font-medium transition-transform hover:scale-110 hover:opacity-80",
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
    </div>
  )
}
