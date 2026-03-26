"use client"

import { useRouter } from "next/navigation"
import { cn } from "@/lib/utils"
import { TableRow, TableCell } from "@/components/ui/table"
import { FlextimeBar } from "@/components/calendar/flextime-bar"
import {
  getWeekdayName,
  formatMinutes,
  formatTime,
  isWeekend,
} from "@/lib/services/display"
import { calculateDuration, calculatePauseTime } from "@/lib/services/time-logger"
import type { CalendarEntryData, EntryType } from "@/lib/types"

interface CalendarRowProps {
  entry: CalendarEntryData
  year: number
  month: number
  isToday: boolean
  flextime: number | null
  isHovered: boolean
  hasViolation: boolean
  onMouseEnter: () => void
  onMouseLeave: () => void
}

const ENTRY_TYPE_LABELS: Record<EntryType, string> = {
  work: "Work",
  vacation: "Vacation",
  holiday: "Holiday",
  sick: "Sick",
  flextime: "Flex",
}

const ENTRY_TYPE_CLASSES: Record<EntryType, string> = {
  work: "bg-entry-work-bg text-entry-work-text",
  vacation: "bg-entry-vacation-bg text-entry-vacation-text",
  holiday: "bg-entry-holiday-bg text-entry-holiday-text",
  sick: "bg-entry-sick-bg text-entry-sick-text",
  flextime: "bg-entry-flextime-bg text-entry-flextime-text",
}

export function CalendarRow({
  entry,
  year,
  month,
  isToday,
  flextime,
  isHovered,
  hasViolation,
  onMouseEnter,
  onMouseLeave,
}: CalendarRowProps) {
  const router = useRouter()
  const { day, type, logs } = entry

  const weekend = isWeekend(day)
  const dayNumber = parseInt(day.split("-")[2], 10)
  const weekday = getWeekdayName(day)
  const hasEntry = logs.length > 0 || type !== "work"

  // Duration and pause for the whole entry
  const duration = type === "work" ? calculateDuration(logs, type) : null
  const pause = type === "work" ? calculatePauseTime(logs, type) : null

  function handleClick() {
    router.push(
      `/entries/${day}?return_to=/calendar/${year}/${month}`
    )
  }

  return (
    <TableRow
      className={cn(
        "cursor-pointer select-none transition-colors",
        weekend && "opacity-50",
        isToday && "bg-primary/5 font-medium",
        hasViolation && "border-l-2 border-l-destructive",
        isHovered && "bg-muted/60",
        !isHovered && !isToday && "hover:bg-muted/40"
      )}
      onClick={handleClick}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault()
          handleClick()
        }
      }}
      aria-label={`${weekday}, ${day}${hasEntry ? `, ${type}` : ", no entry"}`}
      data-day={day}
    >
      {/* Weekday */}
      <TableCell className="hidden md:table-cell text-muted-foreground text-xs w-24 pr-2">
        {weekday.slice(0, 3)}
      </TableCell>

      {/* Date */}
      <TableCell className="w-10 text-center">
        <span
          className={cn(
            "inline-flex h-7 w-7 items-center justify-center rounded-full text-sm font-medium",
            isToday && "bg-primary text-primary-foreground"
          )}
        >
          {dayNumber}
        </span>
      </TableCell>

      {/* Type badge */}
      <TableCell className="hidden md:table-cell w-20">
        {hasEntry || type !== "work" ? (
          <span
            className={cn(
              "inline-block rounded px-2 py-0.5 text-xs font-medium",
              ENTRY_TYPE_CLASSES[type]
            )}
          >
            {ENTRY_TYPE_LABELS[type]}
          </span>
        ) : (
          <span className="text-muted-foreground/40 text-xs">—</span>
        )}
      </TableCell>

      {/* Log type abbreviations — one per line, matching source: W, T, T* */}
      <TableCell className="w-12 text-xs font-mono">
        {logs.length > 0 ? (
          <div className="flex flex-col gap-0.5">
            {logs.map((log, i) => (
              <span
                key={i}
                title={
                  log.type === "travel" && log.countsAsWork
                    ? "Travel (counts as work)"
                    : log.type === "travel"
                      ? "Travel"
                      : "Work"
                }
              >
                {log.type === "work" ? "W" : log.countsAsWork ? "T*" : "T"}
              </span>
            ))}
          </div>
        ) : (
          <span className="text-muted-foreground/30">—</span>
        )}
      </TableCell>

      {/* Start — one per log */}
      <TableCell className="w-16 font-mono text-xs tabular-nums">
        {logs.length > 0 ? (
          <div className="flex flex-col gap-0.5">
            {logs.map((log, i) => (
              <span key={i}>{formatTime(log.start)}</span>
            ))}
          </div>
        ) : (
          <span className="text-muted-foreground/30">—</span>
        )}
      </TableCell>

      {/* End — one per log */}
      <TableCell className="w-16 font-mono text-xs tabular-nums">
        {logs.length > 0 ? (
          <div className="flex flex-col gap-0.5">
            {logs.map((log, i) => (
              <span key={i}>
                {log.end ? formatTime(log.end) : <span className="italic text-muted-foreground">open</span>}
              </span>
            ))}
          </div>
        ) : (
          <span className="text-muted-foreground/30">—</span>
        )}
      </TableCell>

      {/* Pause — one per log */}
      <TableCell className="w-16 font-mono text-xs tabular-nums">
        {logs.length > 0 ? (
          <div className="flex flex-col gap-0.5">
            {logs.map((log, i) => (
              <span key={i}>{formatMinutes(log.pause)}</span>
            ))}
          </div>
        ) : pause !== null ? (
          formatMinutes(pause)
        ) : (
          <span className="text-muted-foreground/30">—</span>
        )}
      </TableCell>

      {/* Duration — total for entry */}
      <TableCell className="w-16 font-mono text-xs tabular-nums font-medium">
        {duration !== null ? formatMinutes(duration) : (
          <span className="text-muted-foreground/30">—</span>
        )}
      </TableCell>

      {/* Flextime bar */}
      <TableCell className="w-32">
        <FlextimeBar minutes={flextime} />
      </TableCell>
    </TableRow>
  )
}
