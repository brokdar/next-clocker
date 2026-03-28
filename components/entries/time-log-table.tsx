"use client"

import { PlusIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { TimeLogRow, type TimeLogRowData } from "./time-log-row"

interface TimeLogTableProps {
  logs: TimeLogRowData[]
  onChange: (logs: TimeLogRowData[]) => void
  defaultPauseMinutes?: number
}

function makeDefaultLog(pauseMinutes: number): TimeLogRowData {
  return {
    type: "work",
    start: "09:00",
    end: "17:00",
    pause: pauseMinutes,
    countsAsWork: false,
    location: null,
  }
}

export function TimeLogTable({ logs, onChange, defaultPauseMinutes = 0 }: TimeLogTableProps) {
  function handleChange(index: number, updated: TimeLogRowData) {
    const next = [...logs]
    next[index] = updated
    onChange(next)
  }

  function handleRemove(index: number) {
    onChange(logs.filter((_, i) => i !== index))
  }

  function handleAdd() {
    onChange([...logs, makeDefaultLog(defaultPauseMinutes)])
  }

  return (
    <div className="space-y-3">
      {logs.length > 0 && (
        <div className="space-y-2">
          {/* Column headers */}
          <div className="grid grid-cols-[100px_90px_1fr_1fr_70px_auto_32px] gap-2 px-0.5">
            <span className="text-xs font-medium text-muted-foreground">Type</span>
            <span className="text-xs font-medium text-muted-foreground">Location</span>
            <span className="text-xs font-medium text-muted-foreground">Start</span>
            <span className="text-xs font-medium text-muted-foreground">End</span>
            <span className="text-xs font-medium text-muted-foreground">Pause</span>
            <span className="text-xs font-medium text-muted-foreground">Duration</span>
            <span className="sr-only">Remove</span>
          </div>

          {/* Rows */}
          <div className="space-y-2">
            {logs.map((log, i) => (
              <TimeLogRow
                key={i}
                log={log}
                index={i}
                onChange={handleChange}
                onRemove={handleRemove}
              />
            ))}
          </div>
        </div>
      )}

      {logs.length === 0 && (
        <p className="py-4 text-center text-sm text-muted-foreground">
          No time logs yet. Add one below.
        </p>
      )}

      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={handleAdd}
        className="gap-1.5"
      >
        <PlusIcon />
        Add time log
      </Button>
    </div>
  )
}
