"use client"

import { cn } from "@/lib/utils"
import { TableRow, TableCell } from "@/components/ui/table"
import { FlextimeBar } from "@/components/calendar/flextime-bar"
import {
  getWeekdayName,
  formatMinutes,
  isWeekend,
} from "@/lib/services/display"
import { calculateDuration } from "@/lib/services/time-logger"
import { Home, Building2, Briefcase } from "lucide-react"
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "@/components/ui/tooltip"
import type { CalendarEntryData, EntryType } from "@/lib/types"

interface CalendarRowProps {
  entry: CalendarEntryData
  isToday: boolean
  flextime: number | null
  isHovered: boolean
  hasViolation: boolean
  onMouseEnter: () => void
  onMouseLeave: () => void
  onSelect: (day: string) => void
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

// Subtle row tint for non-work entries
const ROW_TINT_CLASSES: Partial<Record<EntryType, string>> = {
  vacation: "bg-entry-vacation-bg/[0.06] dark:bg-entry-vacation-bg/[0.08]",
  holiday: "bg-entry-holiday-bg/[0.06] dark:bg-entry-holiday-bg/[0.08]",
  sick: "bg-entry-sick-bg/[0.06] dark:bg-entry-sick-bg/[0.08]",
  flextime: "bg-entry-flextime-bg/[0.06] dark:bg-entry-flextime-bg/[0.08]",
}

const LOCATION_ICONS = {
  home: Home,
  office: Building2,
  customer: Briefcase,
} as const

export function CalendarRow({
  entry,
  isToday,
  flextime,
  isHovered,
  hasViolation,
  onMouseEnter,
  onMouseLeave,
  onSelect,
}: CalendarRowProps) {
  const { day, type, logs } = entry
  const weekend = isWeekend(day)
  const dayNumber = parseInt(day.split("-")[2], 10)
  const weekdayShort = getWeekdayName(day).slice(0, 3)
  const hasEntry = logs.length > 0 || type !== "work"
  const isNonWorkType = type !== "work"
  const isMissingWorkday = !weekend && !hasEntry

  // Duration for work entries (only when there are actual logs)
  const duration =
    type === "work" && logs.length > 0 ? calculateDuration(logs, type) : null

  // Unique locations from work logs
  const locations = new Set(
    logs.filter((l) => l.type === "work" && l.location).map((l) => l.location!)
  )

  function handleClick() {
    onSelect(day)
  }

  return (
    <TableRow
      className={cn(
        "h-10 cursor-pointer transition-colors select-none",
        weekend && "bg-entry-weekend-bg/40 text-muted-foreground",
        isToday && "bg-primary/5 font-medium",
        isNonWorkType && hasEntry && ROW_TINT_CLASSES[type],
        isMissingWorkday && "border-b border-dashed border-border/60",
        hasViolation && "border-l-2 border-l-warning",
        isHovered && "bg-muted/60",
        !isHovered && !isToday && !isNonWorkType && "hover:bg-muted/40"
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
      aria-label={`${getWeekdayName(day)}, ${day}${hasEntry ? `, ${type}` : ", no entry"}`}
      data-day={day}
    >
      {/* Date: Combined weekday + number */}
      <TableCell className="w-[15%] py-2">
        <div className="flex items-center gap-1.5">
          <span
            className={cn(
              "w-7 text-xs text-muted-foreground",
              isMissingWorkday && "text-muted-foreground/40"
            )}
          >
            {weekdayShort}
          </span>
          <span
            className={cn(
              "inline-flex h-6 w-6 items-center justify-center rounded-full font-mono text-sm tabular-nums",
              isToday &&
                "bg-primary text-xs font-semibold text-primary-foreground",
              isMissingWorkday && !isToday && "text-muted-foreground/40"
            )}
          >
            {dayNumber}
          </span>
        </div>
      </TableCell>

      {/* Type badge */}
      <TableCell className="w-[12%] py-2">
        {hasEntry || isNonWorkType ? (
          <span
            className={cn(
              "inline-block rounded px-2 py-0.5 text-[10px] leading-tight font-medium",
              ENTRY_TYPE_CLASSES[type]
            )}
          >
            {ENTRY_TYPE_LABELS[type]}
          </span>
        ) : (
          <span className="text-xs text-muted-foreground/30">—</span>
        )}
      </TableCell>

      {/* Location icons */}
      <TableCell className="hidden w-[10%] py-2 lg:table-cell">
        {locations.size > 0 ? (
          <div className="flex items-center gap-1">
            {Array.from(locations).map((loc) => {
              const Icon = LOCATION_ICONS[loc]
              return (
                <Tooltip key={loc}>
                  <TooltipTrigger asChild>
                    <Icon className="size-3.5 text-muted-foreground" />
                  </TooltipTrigger>
                  <TooltipContent side="top" className="text-xs capitalize">
                    {loc}
                  </TooltipContent>
                </Tooltip>
              )
            })}
          </div>
        ) : null}
      </TableCell>

      {/* Duration */}
      <TableCell className="w-[12%] py-2 font-mono text-xs font-medium tabular-nums">
        {duration !== null ? (
          formatMinutes(duration)
        ) : (
          <span className="text-muted-foreground/30">—</span>
        )}
      </TableCell>

      {/* Flextime bar */}
      <TableCell className="w-[27%] py-2">
        <FlextimeBar minutes={flextime} />
      </TableCell>

      {/* Note */}
      <TableCell className="hidden w-[24%] overflow-hidden py-2 sm:table-cell">
        {entry.note ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="block truncate text-xs text-muted-foreground">
                {entry.note}
              </span>
            </TooltipTrigger>
            <TooltipContent side="top" className="max-w-[200px] text-xs">
              {entry.note}
            </TooltipContent>
          </Tooltip>
        ) : null}
      </TableCell>
    </TableRow>
  )
}
