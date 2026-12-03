"use client"

import { useState, useEffect, useMemo, useCallback, useRef } from "react"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import {
  ChevronDownIcon,
  PlusIcon,
  XIcon,
  BriefcaseIcon,
  PlaneIcon,
  HomeIcon,
  BuildingIcon,
  UsersIcon,
} from "lucide-react"
import type { TimeLogRowData } from "@/lib/types"
import type { LogType, LocationType } from "@/lib/types"
import { logDuration, timeToMinutes } from "@/lib/services/time-logger"
import { formatMinutes } from "@/lib/services/display"
import { cn } from "@/lib/utils"

// --- Timeline Bar ---

const TIMELINE_START = 6 // 6:00
const TIMELINE_END = 21 // 21:00
const TIMELINE_HOURS = TIMELINE_END - TIMELINE_START

interface TimelineBarProps {
  logs: TimeLogRowData[]
}

function timeToPercent(time: string): number {
  const mins = timeToMinutes(time)
  const startMins = TIMELINE_START * 60
  const endMins = TIMELINE_END * 60
  const clamped = Math.max(startMins, Math.min(endMins, mins))
  return ((clamped - startMins) / (endMins - startMins)) * 100
}

function TimelineBar({ logs }: TimelineBarProps) {
  const hours = Array.from(
    { length: TIMELINE_HOURS + 1 },
    (_, i) => TIMELINE_START + i
  )
  // Only show labels at every 2-hour mark to avoid crowding
  const labelHours = hours.filter((h) => h % 2 === 0)

  // Decorative overview: every value is listed in the log rows below
  return (
    <div className="space-y-1" aria-hidden="true">
      {/* Bar */}
      <div className="relative h-6 overflow-hidden rounded-md bg-muted/50">
        {/* Hour gridlines */}
        {hours.map((h) => (
          <div
            key={h}
            className="absolute top-0 bottom-0 w-px bg-border/40"
            style={{
              left: `${((h - TIMELINE_START) / TIMELINE_HOURS) * 100}%`,
            }}
          />
        ))}

        {/* Log blocks */}
        {logs.map((log, i) => {
          const left = timeToPercent(log.start)
          const right = log.end ? timeToPercent(log.end) : 100
          const width = right - left
          if (width <= 0) return null

          const isTravel = log.type === "travel"

          return (
            <Tooltip key={i}>
              <TooltipTrigger asChild>
                <div
                  className={cn(
                    "absolute top-1 bottom-1 rounded-sm transition-colors",
                    isTravel
                      ? "bg-entry-vacation-bg/80 dark:bg-entry-vacation-bg/60"
                      : "bg-entry-work-bg dark:bg-entry-work-bg/80"
                  )}
                  style={{ left: `${left}%`, width: `${width}%` }}
                />
              </TooltipTrigger>
              <TooltipContent>
                {log.start} – {log.end ?? "open"} · {log.type}
                {log.location ? ` · ${log.location}` : ""}
              </TooltipContent>
            </Tooltip>
          )
        })}
      </div>

      {/* Hour labels */}
      <div className="relative h-3.5">
        {labelHours.map((h) => (
          <span
            key={h}
            className="absolute -translate-x-1/2 text-[11px] leading-none text-muted-foreground tabular-nums"
            style={{
              left: `${((h - TIMELINE_START) / TIMELINE_HOURS) * 100}%`,
            }}
          >
            {h}
          </span>
        ))}
      </div>
    </div>
  )
}

// --- Location icon helper ---

const LOCATION_ICONS: Record<string, typeof HomeIcon> = {
  home: HomeIcon,
  office: BuildingIcon,
  customer: UsersIcon,
}

const LOCATION_LABELS: Record<string, string> = {
  home: "Home",
  office: "Office",
  customer: "Customer",
}

function LocationIcon({ location }: { location: LocationType | null }) {
  if (!location) return null
  const Icon = LOCATION_ICONS[location]
  if (!Icon) return null
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Icon
          className="size-3 text-muted-foreground"
          aria-label={LOCATION_LABELS[location]}
        />
      </TooltipTrigger>
      <TooltipContent>{LOCATION_LABELS[location]}</TooltipContent>
    </Tooltip>
  )
}

// --- Inline Time Log Row ---

interface TimeLogRowProps {
  log: TimeLogRowData
  index: number
  expanded: boolean
  /** Scroll the row into view and focus its End field (set right after adding). */
  focusEnd: boolean
  onToggle: (index: number) => void
  onChange: (index: number, updated: TimeLogRowData) => void
  onRemove: (index: number) => void
}

function TimeLogRow({
  log,
  index,
  expanded,
  focusEnd,
  onToggle,
  onChange,
  onRemove,
}: TimeLogRowProps) {
  const rowRef = useRef<HTMLDivElement>(null)
  const endInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!focusEnd || !expanded) return
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches
    rowRef.current?.scrollIntoView({
      block: "nearest",
      behavior: reduceMotion ? "auto" : "smooth",
    })
    endInputRef.current?.focus({ preventScroll: true })
  }, [focusEnd, expanded])

  const update = useCallback(
    (patch: Partial<TimeLogRowData>) => {
      onChange(index, { ...log, ...patch })
    },
    [onChange, index, log]
  )

  const duration = log.end
    ? logDuration({ start: log.start, end: log.end, pause: log.pause })
    : null

  const durationLabel =
    log.end === null
      ? "open"
      : duration !== null && duration >= 0
        ? formatMinutes(duration)
        : "—"

  const isTravel = log.type === "travel"

  return (
    <div
      ref={rowRef}
      className={cn(
        "group scroll-my-2 rounded-lg border transition-colors",
        expanded
          ? "border-border bg-muted/30"
          : "border-transparent hover:bg-muted/20"
      )}
    >
      {/* Collapsed row */}
      <button
        type="button"
        onClick={() => onToggle(index)}
        aria-expanded={expanded}
        className="flex w-full min-w-0 items-center gap-2 rounded-lg px-3 py-2 text-left focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        {/* Type indicator */}
        <span
          className={cn(
            "flex size-5 shrink-0 items-center justify-center rounded-full",
            isTravel
              ? "bg-entry-vacation-bg text-entry-vacation-text"
              : "bg-entry-work-bg text-entry-work-text"
          )}
        >
          {isTravel ? (
            <PlaneIcon className="size-2.5" />
          ) : (
            <BriefcaseIcon className="size-2.5" />
          )}
        </span>

        {/* Time range */}
        <span className="shrink-0 font-mono text-sm tabular-nums">
          {log.start}
        </span>
        <span className="text-xs text-muted-foreground" aria-label="to">
          →
        </span>
        <span className="shrink-0 font-mono text-sm tabular-nums">
          {log.end ?? "…"}
        </span>

        {/* Pause indicator */}
        {log.pause > 0 && (
          <span className="min-w-0 truncate text-xs whitespace-nowrap text-muted-foreground">
            · {log.pause}m pause
          </span>
        )}

        {/* Spacer */}
        <span className="min-w-0 flex-1" />

        {/* Location icon */}
        <LocationIcon location={log.location} />

        {/* Duration */}
        <span className="min-w-[3ch] shrink-0 text-right font-mono text-xs text-muted-foreground tabular-nums">
          {durationLabel}
        </span>

        {/* Expand chevron */}
        <ChevronDownIcon
          className={cn(
            "size-3.5 text-muted-foreground transition-transform",
            expanded && "rotate-180"
          )}
        />
      </button>

      {/* Expanded editor */}
      {expanded && (
        <div className="space-y-3 px-3 pb-3">
          {/* Time inputs row */}
          {/* Two columns on phones so 12-hour times (with AM/PM) are never cut */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <div>
              <Label
                htmlFor={`tl-start-${index}`}
                className="mb-1 block text-xs text-muted-foreground"
              >
                Start
              </Label>
              <Input
                id={`tl-start-${index}`}
                type="time"
                value={log.start}
                onChange={(e) => update({ start: e.target.value })}
                className="h-8 text-sm tabular-nums max-sm:h-11"
              />
            </div>
            <div>
              <Label
                htmlFor={`tl-end-${index}`}
                className="mb-1 block text-xs text-muted-foreground"
              >
                End
              </Label>
              <Input
                ref={endInputRef}
                id={`tl-end-${index}`}
                type="time"
                value={log.end ?? ""}
                onChange={(e) => update({ end: e.target.value || null })}
                placeholder="open"
                className="h-8 text-sm tabular-nums max-sm:h-11"
              />
            </div>
            <div>
              <Label
                htmlFor={`tl-pause-${index}`}
                className="mb-1 block text-xs text-muted-foreground"
              >
                Pause (min)
              </Label>
              <Input
                id={`tl-pause-${index}`}
                type="number"
                min={0}
                step={5}
                value={log.pause}
                onChange={(e) =>
                  update({ pause: Math.max(0, parseInt(e.target.value) || 0) })
                }
                className="h-8 text-sm tabular-nums max-sm:h-11"
              />
            </div>
          </div>

          {/* Type + Location row */}
          <div className="flex items-center gap-2">
            <Select
              value={log.type}
              onValueChange={(v) => {
                const newType = v as LogType
                const newEnd =
                  newType !== "work" && log.end === null ? "17:00" : log.end
                update({
                  type: newType,
                  end: newEnd,
                  countsAsWork: newType === "travel" ? log.countsAsWork : false,
                })
              }}
            >
              <SelectTrigger
                // Full 44px touch height on phones; compact at desk widths
                className="w-24 max-sm:data-[size=sm]:h-11"
                size="sm"
                aria-label={`Log ${index + 1} type`}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="work">Work</SelectItem>
                <SelectItem value="travel">Travel</SelectItem>
              </SelectContent>
            </Select>

            <Select
              value={log.location ?? "none"}
              onValueChange={(v) =>
                update({ location: v === "none" ? null : (v as LocationType) })
              }
            >
              <SelectTrigger
                // Full 44px touch height on phones; compact at desk widths
                className="w-28 max-sm:data-[size=sm]:h-11"
                size="sm"
                aria-label={`Log ${index + 1} location`}
              >
                <SelectValue placeholder="Location" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No location</SelectItem>
                <SelectItem value="home">Home</SelectItem>
                <SelectItem value="office">Office</SelectItem>
                <SelectItem value="customer">Customer</SelectItem>
              </SelectContent>
            </Select>

            <span className="flex-1" />

            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={(e) => {
                e.stopPropagation()
                onRemove(index)
              }}
              aria-label={`Remove log ${index + 1}`}
              className="shrink-0 text-muted-foreground hover:text-destructive max-sm:size-11"
            >
              <XIcon className="size-3.5" />
            </Button>
          </div>

          {/* Travel: counts as work toggle */}
          {isTravel && (
            <div className="flex items-center gap-2">
              <Switch
                id={`tl-counts-${index}`}
                checked={log.countsAsWork}
                onCheckedChange={(v) => update({ countsAsWork: v })}
                size="sm"
              />
              <Label
                htmlFor={`tl-counts-${index}`}
                className="cursor-pointer text-xs text-muted-foreground"
              >
                Counts as work time
              </Label>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// --- Day totals (rendered in the drawer footer so they stay visible) ---

interface DayTotalsProps {
  totalDuration: number | null
  totalPause: number | null
  dailyFlextime: number | null
}

export function DayTotals({
  totalDuration,
  totalPause,
  dailyFlextime,
}: DayTotalsProps) {
  return (
    <div className="flex items-center gap-3 font-mono text-xs tabular-nums">
      <span className="text-muted-foreground">
        <span className="text-foreground">
          {totalDuration !== null ? formatMinutes(totalDuration) : "—"}
        </span>{" "}
        work
      </span>
      <span className="text-muted-foreground">
        <span className="text-foreground">
          {totalPause !== null ? formatMinutes(totalPause) : "—"}
        </span>{" "}
        pause
      </span>
      {dailyFlextime !== null && (
        <span
          className={cn(
            "ml-auto font-medium",
            dailyFlextime > 0 && "text-success",
            dailyFlextime < 0 && "text-error",
            dailyFlextime === 0 && "text-muted-foreground"
          )}
        >
          {dailyFlextime > 0 ? "+" : ""}
          {formatMinutes(dailyFlextime)}
        </span>
      )}
    </div>
  )
}

// --- Time Logs Section (composed together) ---

interface TimeLogsSectionProps {
  logs: TimeLogRowData[]
  onLogsChange: (logs: TimeLogRowData[]) => void
  defaultPauseMinutes: number
  /** Index of the single expanded log, or null when all are collapsed. */
  expandedIndex: number | null
  onExpandedIndexChange: (index: number | null) => void
}

export function TimeLogsSection({
  logs,
  onLogsChange,
  defaultPauseMinutes,
  expandedIndex,
  onExpandedIndexChange,
}: TimeLogsSectionProps) {
  // Index of a log that was just added: it gets scrolled to and its End field focused
  const [justAddedIndex, setJustAddedIndex] = useState<number | null>(null)

  const handleChange = useCallback(
    (index: number, updated: TimeLogRowData) => {
      const next = [...logs]
      next[index] = updated
      onLogsChange(next)
    },
    [logs, onLogsChange]
  )

  const handleToggle = useCallback(
    (index: number) => {
      setJustAddedIndex(null)
      onExpandedIndexChange(expandedIndex === index ? null : index)
    },
    [expandedIndex, onExpandedIndexChange]
  )

  const handleRemove = useCallback(
    (index: number) => {
      onLogsChange(logs.filter((_, i) => i !== index))
      setJustAddedIndex(null)
      if (expandedIndex === null) return
      if (expandedIndex === index) onExpandedIndexChange(null)
      else if (expandedIndex > index) onExpandedIndexChange(expandedIndex - 1)
    },
    [logs, onLogsChange, expandedIndex, onExpandedIndexChange]
  )

  // Smart start: from end of last log, or 09:00
  const smartStart = useMemo(() => {
    if (logs.length === 0) return "09:00"
    const lastLog = logs[logs.length - 1]
    return lastLog.end ?? "17:00"
  }, [logs])

  // Only apply default pause if no log in the entry has any pause set
  const hasAnyPause = useMemo(() => logs.some((l) => l.pause > 0), [logs])

  const handleAdd = useCallback(() => {
    const idx = logs.length
    const pause = !hasAnyPause ? defaultPauseMinutes : 0
    onLogsChange([
      ...logs,
      {
        type: "work",
        start: smartStart,
        end: null,
        pause,
        countsAsWork: false,
        location: null,
      },
    ])
    setJustAddedIndex(idx)
    // Accordion: the new log opens, every other log collapses
    onExpandedIndexChange(idx)
  }, [
    logs,
    onLogsChange,
    smartStart,
    hasAnyPause,
    defaultPauseMinutes,
    onExpandedIndexChange,
  ])

  return (
    <div className="space-y-3">
      <h3 className="text-xs font-medium text-muted-foreground">Time logs</h3>

      {/* Timeline visualization */}
      {logs.length > 0 && <TimelineBar logs={logs} />}

      {/* Log rows */}
      {logs.length === 0 ? (
        <p className="py-3 text-center text-sm text-muted-foreground">
          No time logs yet.
        </p>
      ) : (
        <div className="space-y-0.5">
          {logs.map((log, i) => (
            <TimeLogRow
              key={i}
              log={log}
              index={i}
              expanded={i === expandedIndex}
              focusEnd={i === justAddedIndex}
              onToggle={handleToggle}
              onChange={handleChange}
              onRemove={handleRemove}
            />
          ))}
        </div>
      )}

      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={handleAdd}
        className="gap-1.5 max-sm:h-11"
      >
        <PlusIcon className="size-3.5" />
        {logs.length === 0 ? "Add time log" : `Add from ${smartStart}`}
      </Button>
    </div>
  )
}
