"use client"

import { memo } from "react"
import { cn } from "@/lib/utils"
import { TableRow, TableCell } from "@/components/ui/table"
import { FlextimeBar } from "@/components/calendar/flextime-bar"
import {
  getWeekdayName,
  formatMinutes,
  isWeekend,
} from "@/lib/services/display"
import { calculateDuration } from "@/lib/services/time-logger"
import {
  Home,
  Building2,
  Briefcase,
  AlertTriangle,
  GripVertical,
  CornerDownRight,
  CopyPlus,
} from "lucide-react"
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "@/components/ui/tooltip"
import type { CalendarEntryData, EntryType, TransferMode } from "@/lib/types"

interface CalendarRowProps {
  entry: CalendarEntryData
  isToday: boolean
  flextime: number | null
  isHovered: boolean
  /** Roving tabindex: only one row's date control in the table is reachable with Tab */
  isTabbable: boolean
  hasViolation: boolean
  // Handlers take the day so the table can pass one stable function to
  // every row; rows are memoized and only re-render when their own props change.
  onHover: (day: string) => void
  onLeave: (day: string, row: HTMLTableRowElement) => void
  onFocusDay: (day: string) => void
  onSelect: (day: string) => void
  /** Whether this day can be picked up and dragged onto another day */
  isDraggable: boolean
  /** This row is the one being dragged */
  isDragSource: boolean
  /** Set while a dragged day hovers this row: what dropping here would do */
  dropMode: TransferMode | null
  /** The entry type a drop here would overwrite, if the day is occupied */
  dropReplaces: EntryType | null
  /** A transfer touching this day is being saved */
  isBusy: boolean
  /** Briefly highlight the row after it received an entry */
  isFlashing: boolean
  onDragStart: (e: React.DragEvent<HTMLTableRowElement>, day: string) => void
  onDragOver: (e: React.DragEvent<HTMLTableRowElement>, day: string) => void
  onDrop: (e: React.DragEvent<HTMLTableRowElement>, day: string) => void
  onDragEnd: () => void
}

export const ENTRY_TYPE_LABELS: Record<EntryType, string> = {
  work: "Work",
  vacation: "Vacation",
  holiday: "Holiday",
  sick: "Sick",
  flextime: "Flex",
}

export const ENTRY_TYPE_CLASSES: Record<EntryType, string> = {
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

export const CalendarRow = memo(function CalendarRow({
  entry,
  isToday,
  flextime,
  isHovered,
  isTabbable,
  hasViolation,
  onHover,
  onLeave,
  onFocusDay,
  onSelect,
  isDraggable,
  isDragSource,
  dropMode,
  dropReplaces,
  isBusy,
  isFlashing,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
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

  // Starts with the visible text ("Wed 1") so voice-control users can say
  // what they see (WCAG 2.5.3); the month is in the page heading
  const accessibleName = `${weekdayShort} ${dayNumber}: ${
    hasEntry ? ENTRY_TYPE_LABELS[type] : "no entry"
  }${hasViolation ? ", compliance issue" : ""}`

  return (
    <TableRow
      className={cn(
        // The date control holds keyboard focus; the whole row shows the ring
        "h-10 cursor-pointer transition-colors select-none has-[[data-row-focus]:focus-visible]:outline-2 has-[[data-row-focus]:focus-visible]:-outline-offset-2 has-[[data-row-focus]:focus-visible]:outline-ring",
        weekend && "bg-entry-weekend-bg/40 text-muted-foreground",
        isToday && "bg-primary/5 font-medium",
        isNonWorkType && hasEntry && ROW_TINT_CLASSES[type],
        isMissingWorkday && "border-b border-dashed border-border/60",
        isHovered && "bg-muted/60",
        !isHovered && !isToday && !isNonWorkType && "hover:bg-muted/40",
        isDragSource && "opacity-40",
        dropMode &&
          "bg-link/[0.07] outline-2 -outline-offset-2 outline-link hover:bg-link/[0.07]",
        dropMode === "copy" && "outline-dashed",
        isBusy && "opacity-60",
        isFlashing && "animate-row-flash"
      )}
      draggable={isDraggable}
      onDragStart={(e) => onDragStart(e, day)}
      onDragOver={(e) => onDragOver(e, day)}
      onDrop={(e) => onDrop(e, day)}
      onDragEnd={onDragEnd}
      aria-busy={isBusy || undefined}
      // Mouse users can click anywhere on the row; the date control below is
      // the keyboard and screen-reader way in, and its click bubbles here.
      onClick={() => onSelect(day)}
      onMouseEnter={() => onHover(day)}
      onMouseLeave={(e) => onLeave(day, e.currentTarget)}
      onFocus={() => onFocusDay(day)}
      data-day={day}
    >
      {/* Date: Combined weekday + number */}
      <TableCell className="w-[15%] py-2">
        <div className="flex items-center gap-1.5">
          <GripVertical
            className={cn(
              "-mr-0.5 -ml-1.5 hidden size-3.5 shrink-0 text-muted-foreground opacity-0 transition-opacity sm:block",
              isDraggable && isHovered && "opacity-70"
            )}
            aria-hidden="true"
          />
          {/* A span, not a <button>: Firefox won't start a drag from a button
              inside a draggable row, and this cell is the natural drag handle.
              Clicks bubble to the row; Enter and Space open the day here. */}
          <span
            role="button"
            data-row-focus
            tabIndex={isTabbable ? 0 : -1}
            aria-label={accessibleName}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault()
                onSelect(day)
              }
            }}
            className="flex items-center gap-1.5 outline-none"
          >
            <span className="w-7 text-xs text-muted-foreground">
              {weekdayShort}
            </span>
            {/* Not rendered between flex items, but makes the text "Wed 1"
                so it matches the start of the accessible name */}{" "}
            <span
              className={cn(
                "inline-flex h-6 w-6 items-center justify-center rounded-full font-mono text-sm tabular-nums",
                isToday &&
                  "bg-primary text-xs font-semibold text-primary-foreground",
                isMissingWorkday && !isToday && "text-muted-foreground"
              )}
            >
              {dayNumber}
            </span>
            {hasViolation && (
              <AlertTriangle
                className="size-3.5 shrink-0 text-warning"
                aria-hidden="true"
              />
            )}
          </span>
        </div>
      </TableCell>

      {/* Type badge */}
      <TableCell className="w-[12%] py-2">
        {hasEntry || isNonWorkType ? (
          <span
            className={cn(
              "inline-block rounded px-1.5 py-0.5 text-[11px] leading-tight font-medium",
              ENTRY_TYPE_CLASSES[type]
            )}
          >
            {ENTRY_TYPE_LABELS[type]}
          </span>
        ) : (
          <span className="text-xs text-muted-foreground" aria-hidden="true">
            —
          </span>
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
                    <Icon
                      className="size-3.5 text-muted-foreground"
                      aria-label={loc}
                    />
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
          <span className="text-muted-foreground" aria-hidden="true">
            —
          </span>
        )}
      </TableCell>

      {/* Flextime bar */}
      <TableCell className="w-[27%] py-2">
        <FlextimeBar minutes={flextime} />
      </TableCell>

      {/* Note */}
      <TableCell className="hidden w-[24%] overflow-hidden py-2 sm:table-cell">
        {dropMode ? (
          <DropLabel mode={dropMode} replaces={dropReplaces} />
        ) : entry.note ? (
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
})

/** Shown in the row a dragged day hovers: what letting go will do here. */
function DropLabel({
  mode,
  replaces,
}: {
  mode: TransferMode
  replaces: EntryType | null
}) {
  const Icon = mode === "copy" ? CopyPlus : CornerDownRight
  return (
    <span className="flex min-w-0 items-center gap-1.5 text-xs font-medium">
      <Icon className="size-3.5 shrink-0 text-link" aria-hidden="true" />
      <span className="shrink-0 text-link">
        {mode === "copy" ? "Copy here" : "Move here"}
      </span>
      {replaces && (
        <span className="truncate text-warning-text">
          · replaces {ENTRY_TYPE_LABELS[replaces]}
        </span>
      )}
    </span>
  )
}
