"use client"

import { XIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import type { LogType, LocationType } from "@/lib/types"
import { formatMinutes } from "@/lib/services/display"
import { logDuration, minutesToTime, timeToMinutes } from "@/lib/services/time-logger"

export interface TimeLogRowData {
  type: LogType
  start: string
  end: string | null
  pause: number
  countsAsWork: boolean
  location: LocationType | null
}

interface TimeLogRowProps {
  log: TimeLogRowData
  index: number
  onChange: (index: number, updated: TimeLogRowData) => void
  onRemove: (index: number) => void
}

export function TimeLogRow({ log, index, onChange, onRemove }: TimeLogRowProps) {
  function update(patch: Partial<TimeLogRowData>) {
    onChange(index, { ...log, ...patch })
  }

  const duration = log.end
    ? logDuration({ start: log.start, end: log.end, pause: log.pause })
    : null

  const durationLabel = log.end === null
    ? "open"
    : duration !== null && duration >= 0
      ? formatMinutes(duration)
      : "—"

  // Convert pause minutes to HH:MM for the time input
  const pauseAsTime = minutesToTime(log.pause)

  return (
    <div className="grid grid-cols-[100px_90px_1fr_1fr_70px_auto_32px] items-center gap-2">
      {/* Type */}
      <Select
        value={log.type}
        onValueChange={(v) => {
          const newType = v as LogType
          const newEnd = newType !== "work" && log.end === null ? "17:00" : log.end
          update({ type: newType, end: newEnd, countsAsWork: newType === "travel" ? log.countsAsWork : false })
        }}
      >
        <SelectTrigger className="w-full" size="sm">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="work">Work</SelectItem>
          <SelectItem value="travel">Travel</SelectItem>
        </SelectContent>
      </Select>

      {/* Location */}
      <Select
        value={log.location ?? "none"}
        onValueChange={(v) => update({ location: v === "none" ? null : v as LocationType })}
      >
        <SelectTrigger className="w-full" size="sm">
          <SelectValue placeholder="—" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="none">—</SelectItem>
          <SelectItem value="home">Home</SelectItem>
          <SelectItem value="office">Office</SelectItem>
          <SelectItem value="customer">Customer</SelectItem>
        </SelectContent>
      </Select>

      {/* Start time */}
      <div className="space-y-0.5">
        <Label htmlFor={`start-${index}`} className="sr-only">Start time</Label>
        <Input
          id={`start-${index}`}
          type="time"
          value={log.start}
          onChange={(e) => update({ start: e.target.value })}
          className="h-8 text-sm tabular-nums"
        />
      </div>

      {/* End time */}
      <div className="space-y-0.5">
        <Label htmlFor={`end-${index}`} className="sr-only">End time</Label>
        <Input
          id={`end-${index}`}
          type="time"
          value={log.end ?? ""}
          onChange={(e) => update({ end: e.target.value || null })}
          placeholder="open"
          className="h-8 text-sm tabular-nums"
          disabled={log.type !== "work" && log.end === null}
        />
      </div>

      {/* Pause — HH:MM format using time input, like source app */}
      <div className="space-y-0.5">
        <Label htmlFor={`pause-${index}`} className="sr-only">Pause duration</Label>
        <Input
          id={`pause-${index}`}
          type="time"
          value={pauseAsTime}
          onChange={(e) => {
            const val = e.target.value
            if (val) {
              update({ pause: timeToMinutes(val) })
            } else {
              update({ pause: 0 })
            }
          }}
          className="h-8 text-sm tabular-nums"
        />
      </div>

      {/* Duration + counts-as-work */}
      <div className="flex min-w-[80px] flex-col items-center gap-1">
        <span
          className="font-mono text-xs tabular-nums text-muted-foreground"
          aria-label="Calculated duration"
        >
          {durationLabel}
        </span>
        {log.type === "travel" && (
          <div className="flex items-center gap-1">
            <Switch
              id={`counts-${index}`}
              checked={log.countsAsWork}
              onCheckedChange={(v) => update({ countsAsWork: v })}
            />
            <Label htmlFor={`counts-${index}`} className="text-xs text-muted-foreground cursor-pointer">
              Work
            </Label>
          </div>
        )}
      </div>

      {/* Remove */}
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={() => onRemove(index)}
        aria-label={`Remove time log ${index + 1}`}
        className="text-muted-foreground hover:text-destructive h-8 w-8"
      >
        <XIcon className="h-4 w-4" />
      </Button>
    </div>
  )
}
