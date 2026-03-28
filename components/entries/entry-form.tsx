"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { ArrowLeftIcon, TrashIcon, TriangleAlertIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { TimeLogTable } from "./time-log-table"
import { RangeSection } from "./range-section"
import type { TimeLogRowData } from "./time-log-row"
import { createEntry, updateEntry, deleteEntry } from "@/lib/actions/entries"
import type { CalendarEntryData, ComplianceViolation, EntryType } from "@/lib/types"

interface EntryFormProps {
  date: string
  initialEntry: CalendarEntryData | null
  complianceViolations: ComplianceViolation[]
  returnTo: string
}

const VIOLATION_LABELS: Record<string, string> = {
  max_work_hours_exceeded: "Maximum work hours exceeded",
  break_time_violation: "Insufficient break time",
  insufficient_rest_period: "Insufficient rest period",
}

function formatDate(date: string): string {
  const d = new Date(date + "T00:00:00")
  return d.toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })
}

function toRowData(entry: CalendarEntryData): TimeLogRowData[] {
  return entry.logs.map((log) => ({
    type: log.type,
    start: log.start,
    end: log.end,
    pause: log.pause,
    countsAsWork: log.countsAsWork,
    location: log.location ?? null,
  }))
}

export function EntryForm({
  date,
  initialEntry,
  complianceViolations,
  returnTo,
}: EntryFormProps) {
  const router = useRouter()
  const isEditing = initialEntry !== null

  const [entryType, setEntryType] = useState<EntryType>(
    initialEntry?.type ?? "work"
  )
  const [logs, setLogs] = useState<TimeLogRowData[]>(
    initialEntry ? toRowData(initialEntry) : []
  )
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, startSubmit] = useTransition()
  const [isDeleting, startDelete] = useTransition()

  const formattedDate = formatDate(date)

  function handleTypeChange(type: EntryType) {
    setEntryType(type)
    // Non-work entries cannot have logs
    if (type !== "work") {
      setLogs([])
    }
    setError(null)
  }

  function handleSubmit() {
    setError(null)
    startSubmit(async () => {
      const input = {
        day: date,
        type: entryType,
        logs: entryType === "work"
          ? logs.map((l) => ({
              type: l.type,
              start: l.start,
              end: l.end,
              pause: l.pause,
              countsAsWork: l.countsAsWork,
              location: l.location,
            }))
          : [],
      }

      const result = isEditing
        ? await updateEntry(input)
        : await createEntry(input)

      if (!result.success) {
        setError(result.error ?? "Something went wrong")
        return
      }

      toast.success("Entry saved")
      router.push(returnTo)
      router.refresh()
    })
  }

  function handleDelete() {
    setError(null)
    startDelete(async () => {
      const result = await deleteEntry(date)
      if (!result.success) {
        setError(result.error ?? "Failed to delete entry")
        return
      }
      toast.success("Entry deleted")
      router.push(returnTo)
      router.refresh()
    })
  }

  function handleBack() {
    router.push(returnTo)
  }

  return (
    <div className="min-h-screen bg-background px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-3xl space-y-6">
        {/* Header — matches source: back arrow, date, type select inline */}
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={handleBack}
            aria-label="Go back"
            className="shrink-0"
          >
            <ArrowLeftIcon />
          </Button>
          <h1 className="font-heading text-lg font-medium flex-1">
            Calendar Entry Details
          </h1>
        </div>

        <div className="flex items-center justify-between gap-4 flex-wrap">
          <span className="text-base font-medium">{formattedDate}</span>
          <Select value={entryType} onValueChange={handleTypeChange}>
            <SelectTrigger id="entry-type" className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="work">Work</SelectItem>
              <SelectItem value="vacation">Vacation</SelectItem>
              <SelectItem value="holiday">Holiday</SelectItem>
              <SelectItem value="sick">Sick</SelectItem>
              <SelectItem value="flextime">Flextime</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Compliance violations */}
        {complianceViolations.length > 0 && (
          <Alert variant="destructive">
            <TriangleAlertIcon />
            <AlertTitle>Compliance violations</AlertTitle>
            <AlertDescription>
              <ul className="mt-1 list-disc pl-4 space-y-0.5">
                {complianceViolations.map((v, i) => (
                  <li key={i}>
                    <span className="font-medium">
                      {VIOLATION_LABELS[v.type] ?? v.type}:
                    </span>{" "}
                    {v.details}
                  </li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>
        )}

        {/* Action error */}
        <div aria-live="polite">
          {error && (
            <Alert variant="destructive">
              <TriangleAlertIcon />
              <AlertTitle>Error</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
        </div>

        {/* Time logs — work only */}
        {entryType === "work" && (
          <Card>
            <CardHeader>
              <CardTitle>Time logs</CardTitle>
            </CardHeader>
            <CardContent>
              <TimeLogTable logs={logs} onChange={setLogs} />
            </CardContent>
          </Card>
        )}

        {/* Date range (new entries only) */}
        {!isEditing && (
          <RangeSection
            entryType={entryType}
            anchorDate={date}
            onBatchCreate={() => {
              router.push(returnTo)
              router.refresh()
            }}
          />
        )}

        {/* Actions */}
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <Button
            type="button"
            onClick={handleSubmit}
            disabled={isSubmitting || isDeleting}
          >
            {isSubmitting ? "Saving…" : isEditing ? "Update entry" : "Create entry"}
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={handleBack}
            disabled={isSubmitting || isDeleting}
          >
            Cancel
          </Button>

          {isEditing && (
            <Button
              type="button"
              variant="destructive"
              className="ml-auto"
              onClick={handleDelete}
              disabled={isSubmitting || isDeleting}
            >
              <TrashIcon />
              {isDeleting ? "Deleting…" : "Delete entry"}
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
