"use client"

import { useState, useTransition } from "react"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Button } from "@/components/ui/button"
import { ProgressModal } from "./progress-modal"
import { createEntry, createVacationBatch } from "@/lib/actions/entries"
import type { EntryType } from "@/lib/types"
import { isWorkDay } from "@/lib/services/display"
import { toast } from "sonner"

interface RangeSectionProps {
  /** The currently selected entry type from the parent form */
  entryType: EntryType
  /** Starting date for the range (used as default startDate) */
  anchorDate: string
  onBatchCreate: () => void
}

interface VacationPreview {
  availableCount: number
  availableDates: string[]
}

function iterateWorkdays(startDate: string, endDate: string): string[] {
  const days: string[] = []
  const start = new Date(startDate + "T00:00:00")
  const end = new Date(endDate + "T00:00:00")
  const current = new Date(start)
  while (current <= end) {
    const iso = current.toISOString().split("T")[0]
    if (isWorkDay(iso)) days.push(iso)
    current.setDate(current.getDate() + 1)
  }
  return days
}

export function RangeSection({ entryType, anchorDate, onBatchCreate }: RangeSectionProps) {
  const [enabled, setEnabled] = useState(false)
  const [startDate, setStartDate] = useState(anchorDate)
  const [endDate, setEndDate] = useState(anchorDate)
  const [preview, setPreview] = useState<VacationPreview | null>(null)
  const [isPreviewing, startPreview] = useTransition()
  const [isSubmitting, startSubmit] = useTransition()

  // Progress modal state
  const [modalOpen, setModalOpen] = useState(false)
  const [progressTotal, setProgressTotal] = useState(0)
  const [progressCurrent, setProgressCurrent] = useState(0)

  function handleToggle(checked: boolean) {
    setEnabled(checked)
    if (!checked) setPreview(null)
  }

  function handleDateChange(field: "start" | "end", value: string) {
    if (field === "start") setStartDate(value)
    else setEndDate(value)
    setPreview(null)
  }

  function fetchVacationPreview() {
    startPreview(async () => {
      try {
        const res = await fetch(
          `/api/entries/batch/vacation/preview?start_date=${startDate}&end_date=${endDate}`
        )
        if (!res.ok) throw new Error("Preview failed")
        const data = (await res.json()) as VacationPreview
        setPreview(data)
      } catch {
        toast.error("Could not load preview")
      }
    })
  }

  function handleSubmit() {
    if (!startDate || !endDate || startDate > endDate) {
      toast.error("Invalid date range")
      return
    }

    if (entryType === "vacation") {
      // Use the batch server action — it handles exclusion internally
      startSubmit(async () => {
        const result = await createVacationBatch(startDate, endDate)
        if (result.success) {
          toast.success(`${result.data} vacation ${result.data === 1 ? "day" : "days"} created`)
          onBatchCreate()
        } else {
          toast.error(result.error ?? "Batch creation failed")
        }
      })
      return
    }

    // For other types: iterate work days and create one-by-one with progress
    const days = iterateWorkdays(startDate, endDate)
    if (days.length === 0) {
      toast.info("No work days found in that range")
      return
    }

    setProgressTotal(days.length)
    setProgressCurrent(0)
    setModalOpen(true)

    startSubmit(async () => {
      let created = 0
      for (const day of days) {
        const result = await createEntry({ day, type: entryType, logs: [] })
        if (result.success) created++
        setProgressCurrent((prev) => prev + 1)
      }
      toast.success(`${created} ${entryType} ${created === 1 ? "entry" : "entries"} created`)
      onBatchCreate()
    })
  }

  const canPreview = entryType === "vacation" && enabled && startDate && endDate && startDate <= endDate
  const canSubmit = enabled && startDate && endDate && startDate <= endDate && !isSubmitting

  return (
    <div className="space-y-4 rounded-xl border border-border bg-muted/30 p-4">
      <div className="flex items-center justify-between">
        <div className="space-y-0.5">
          <Label htmlFor="range-toggle" className="text-sm font-medium cursor-pointer">
            Apply to date range
          </Label>
          <p className="text-xs text-muted-foreground">
            Create entries for multiple dates at once
          </p>
        </div>
        <Switch
          id="range-toggle"
          checked={enabled}
          onCheckedChange={handleToggle}
        />
      </div>

      {enabled && (
        <div className="space-y-4 pt-2">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="range-start">Start date</Label>
              <Input
                id="range-start"
                type="date"
                value={startDate}
                onChange={(e) => handleDateChange("start", e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="range-end">End date</Label>
              <Input
                id="range-end"
                type="date"
                value={endDate}
                onChange={(e) => handleDateChange("end", e.target.value)}
              />
            </div>
          </div>

          {entryType === "vacation" && (
            <div className="flex items-center gap-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!canPreview || isPreviewing}
                onClick={fetchVacationPreview}
              >
                {isPreviewing ? "Checking…" : "Preview"}
              </Button>
              {preview !== null && (
                <p className="text-sm text-muted-foreground">
                  {preview.availableCount === 0
                    ? "No available work days in this range"
                    : `${preview.availableCount} available work ${preview.availableCount === 1 ? "day" : "days"}`}
                </p>
              )}
            </div>
          )}

          <Button
            type="button"
            disabled={!canSubmit}
            onClick={handleSubmit}
            size="sm"
          >
            {isSubmitting ? "Creating…" : `Create ${entryType} entries`}
          </Button>
        </div>
      )}

      <ProgressModal
        open={modalOpen}
        total={progressTotal}
        current={progressCurrent}
        onClose={() => setModalOpen(false)}
      />
    </div>
  )
}
