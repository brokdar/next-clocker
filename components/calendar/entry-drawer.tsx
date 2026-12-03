"use client"

import { useState, useEffect, useTransition, useCallback, useMemo } from "react"
import { toast } from "sonner"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogAction,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { AlertTriangle } from "lucide-react"
import type {
  TimeLogRowData,
  BulkEntryPreview,
  BulkEntryType,
  TransferMode,
} from "@/lib/types"
import {
  getEntryForDrawer,
  createEntry,
  updateEntry,
  deleteEntry,
  createBulkEntries,
  getBulkEntryPreview,
  type DrawerData,
} from "@/lib/actions/entries"
import { formatDayShort, getWeekdayName } from "@/lib/services/display"
import {
  calculateDuration,
  calculatePauseTime,
} from "@/lib/services/time-logger"
import { StatisticsService } from "@/lib/services/statistics"
import type { EntryType, ComplianceViolation } from "@/lib/types"
import { TimeLogsSection, DayTotals } from "@/components/calendar/time-logs"

interface EntryDrawerProps {
  open: boolean
  day: string | null
  onOpenChange: (open: boolean) => void
  /** Reports whether the form holds edits that would be lost on day change */
  onDirtyChange?: (dirty: boolean) => void
  defaultPauseMinutes: number
  /** Move or copy this day's saved entry onto another day */
  onTransfer?: (source: string, target: string, mode: TransferMode) => void
}

const ENTRY_TYPES: { value: EntryType; label: string }[] = [
  { value: "work", label: "Work" },
  { value: "vacation", label: "Vacation" },
  { value: "holiday", label: "Holiday" },
  { value: "sick", label: "Sick" },
  { value: "flextime", label: "Flextime" },
]

function serializeForm(
  type: EntryType,
  logs: TimeLogRowData[],
  note: string,
  bulkMode: boolean
): string {
  return JSON.stringify({ type, logs, note: note.trim(), bulkMode })
}

function formatFullDate(day: string): string {
  const weekday = getWeekdayName(day)
  const [y, m, d] = day.split("-")
  const monthNames = [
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
  const monthName = monthNames[parseInt(m) - 1]
  return `${weekday}, ${monthName} ${parseInt(d)}, ${y}`
}

const EMPTY_PREVIEW: BulkEntryPreview = {
  eligible: [],
  skippedWeekends: [],
  skippedExisting: [],
}

// --- Main drawer ---

export function EntryDrawer({
  open,
  day,
  onOpenChange,
  onDirtyChange,
  defaultPauseMinutes,
  onTransfer,
}: EntryDrawerProps) {
  const [isLoading, setIsLoading] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  // Bumped by "Try again" to rerun the load for the same day
  const [reloadKey, setReloadKey] = useState(0)
  const [drawerData, setDrawerData] = useState<DrawerData | null>(null)
  const [entryType, setEntryType] = useState<EntryType>("work")
  const [logs, setLogs] = useState<TimeLogRowData[]>([])
  // Accordion: at most one time log is expanded at a time
  const [expandedLogIndex, setExpandedLogIndex] = useState<number | null>(null)
  const [note, setNote] = useState("")
  const [acknowledgedViolations, setAcknowledgedViolations] = useState<
    Set<string>
  >(new Set())
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false)
  const [isSubmitting, startSubmit] = useTransition()
  const [isDeleting, startDelete] = useTransition()

  // Bulk-add state: only meaningful when entryType is non-work
  const [bulkMode, setBulkMode] = useState(false)
  const [rangeStart, setRangeStart] = useState<string>("")
  const [rangeEnd, setRangeEnd] = useState<string>("")
  // Last fetched bulk preview, tagged with the range it answers
  const [fetchedPreview, setFetchedPreview] = useState<{
    range: string
    data: BulkEntryPreview | null
  } | null>(null)
  // Serialized form state as loaded; compared against the live state for dirtiness
  const [loadedSnapshot, setLoadedSnapshot] = useState<string | null>(null)

  const hasExistingEntry =
    drawerData?.entry != null &&
    (drawerData.entry.logs.length > 0 || drawerData.entry.type !== "work")

  // Reset load state during render when a day is opened, so the first paint
  // never shows the previously open day's form or error (and Ctrl+S in that
  // frame can't save it). Closing clears the marker so reopening resets too.
  const openedDay = open ? day : null
  const [shownDay, setShownDay] = useState<string | null>(openedDay)
  if (shownDay !== openedDay) {
    setShownDay(openedDay)
    if (openedDay) {
      setIsLoading(true)
      setLoadError(null)
      setLoadedSnapshot(null)
    }
  }

  // Load entry data when day changes
  useEffect(() => {
    if (!open || !day) return

    // A response for a day that is no longer open must never fill the form:
    // saving would write that day's logs onto this one.
    // (Load state is reset during render on open, and by "Try again".)
    let cancelled = false

    function fail(message: string) {
      if (cancelled) return
      // Drop the previous day's form so nothing stale stays editable
      setDrawerData(null)
      setEntryType("work")
      setLogs([])
      setNote("")
      setLoadError(message)
      setIsLoading(false)
    }

    getEntryForDrawer(day).then(
      (result) => {
        if (cancelled) return
        if (!result.success || !result.data) {
          fail(result.error ?? "Couldn't load this day.")
          return
        }
        setIsLoading(false)

        const data = result.data
        setDrawerData(data)

        const entry = data.entry
        setExpandedLogIndex(null)
        const loadedType: EntryType = entry?.type ?? "work"
        const loadedLogs: TimeLogRowData[] =
          entry?.logs.map((log) => ({
            type: log.type,
            start: log.start,
            end: log.end,
            pause: log.pause,
            countsAsWork: log.countsAsWork,
            location: log.location ?? null,
          })) ?? []
        const loadedNote = entry?.note ?? ""
        setEntryType(loadedType)
        setLogs(loadedLogs)
        setNote(loadedNote)
        setAcknowledgedViolations(new Set(entry?.acknowledgedViolations ?? []))
        setLoadedSnapshot(
          serializeForm(loadedType, loadedLogs, loadedNote, false)
        )

        // Reset bulk UI on day change
        setBulkMode(false)
        setRangeStart(day)
        setRangeEnd(day)
      },
      () => fail("Couldn't load this day.")
    )

    return () => {
      cancelled = true
    }
  }, [open, day, reloadKey])

  // Track unsaved edits so callers can guard navigation that would drop them
  const isDirty =
    loadedSnapshot !== null &&
    serializeForm(entryType, logs, note, bulkMode) !== loadedSnapshot
  useEffect(() => {
    onDirtyChange?.(open && isDirty)
  }, [open, isDirty, onDirtyChange])

  // Escape, overlay click and the close button all land here: ask before
  // throwing away edits. Save/delete close via onOpenChange directly.
  const handleSheetOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen && isDirty && !isSubmitting) {
        setShowDiscardConfirm(true)
        return
      }
      onOpenChange(nextOpen)
    },
    [isDirty, isSubmitting, onOpenChange]
  )

  // Compliance violations, recomputed as logs are edited. Includes the
  // previous day so the 11h rest-period rule is checked too.
  const violations = useMemo<ComplianceViolation[]>(() => {
    if (!drawerData?.settings || entryType !== "work") return []
    if (!day || logs.length === 0) return []
    const statsService = new StatisticsService(drawerData.settings)
    return statsService.complianceCheck(
      { day, type: entryType, logs: logs.map((l, i) => ({ ...l, id: i })) },
      drawerData.previousEntry
    )
  }, [logs, entryType, day, drawerData])

  const handleTypeChange = useCallback(
    (newType: string) => {
      const type = newType as EntryType
      if (type !== "work" && logs.length > 0) {
        setLogs([])
        setExpandedLogIndex(null)
      }
      if (type === "work") {
        // Bulk mode supports non-work types only
        setBulkMode(false)
      }
      setEntryType(type)
    },
    [logs.length]
  )

  // Bulk preview. An empty or reversed range is answered right here; a
  // valid one is fetched (debounced), and only a response for the range
  // still on screen is shown.
  const previewRange = `${rangeStart}|${rangeEnd}`
  const hasRange = bulkMode && !!rangeStart && !!rangeEnd
  const rangeReversed = hasRange && rangeStart > rangeEnd
  const needsFetch = hasRange && !rangeReversed

  useEffect(() => {
    if (!needsFetch) return
    let cancelled = false
    const timer = setTimeout(() => {
      getBulkEntryPreview({ startDate: rangeStart, endDate: rangeEnd }).then(
        (result) => {
          if (cancelled) return
          setFetchedPreview({
            range: previewRange,
            data: result.success && result.data ? result.data : null,
          })
        },
        () => {
          if (!cancelled) setFetchedPreview({ range: previewRange, data: null })
        }
      )
    }, 250)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [needsFetch, rangeStart, rangeEnd, previewRange])

  const isPreviewFresh = fetchedPreview?.range === previewRange
  const preview: BulkEntryPreview | null = !hasRange
    ? null
    : rangeReversed
      ? EMPTY_PREVIEW
      : isPreviewFresh
        ? fetchedPreview.data
        : null
  const isPreviewing = needsFetch && !isPreviewFresh

  const handleSave = useCallback(() => {
    // Only save a form that was loaded for this day (Ctrl+S can fire anytime)
    if (
      !day ||
      isLoading ||
      loadError ||
      loadedSnapshot === null ||
      isSubmitting ||
      isDeleting
    )
      return

    // Bulk path: applies non-work type across a date range
    if (bulkMode && entryType !== "work") {
      if (!rangeStart || !rangeEnd) {
        toast.error("Please pick a start and end date")
        return
      }
      if (rangeStart > rangeEnd) {
        toast.error("Start date must be before or equal to end date")
        return
      }
      startSubmit(async () => {
        const result = await createBulkEntries({
          type: entryType as BulkEntryType,
          startDate: rangeStart,
          endDate: rangeEnd,
          note: note.trim() || null,
        })
        if (result.success && result.data) {
          const { created, skippedWeekends, skippedExisting } = result.data
          const skipped = skippedWeekends + skippedExisting
          if (created === 0) {
            toast.error(
              `Created 0 entries — all ${skipped} days in range are weekends or already have entries`
            )
            return
          }
          const parts = [
            `Created ${created} ${entryType} ${created === 1 ? "entry" : "entries"}`,
          ]
          if (skipped > 0) parts.push(`skipped ${skipped}`)
          toast.success(parts.join(" · "))
          onOpenChange(false)
        } else {
          toast.error(result.error ?? "Failed to create entries")
        }
      })
      return
    }

    const unacknowledged = violations.filter(
      (v) => !acknowledgedViolations.has(v.type)
    )
    if (unacknowledged.length > 0) {
      toast.error("Please acknowledge all compliance violations before saving")
      return
    }

    startSubmit(async () => {
      const input = {
        day,
        type: entryType,
        logs: logs.map((l) => ({
          type: l.type,
          start: l.start,
          end: l.end,
          pause: l.pause,
          countsAsWork: l.countsAsWork,
          location: l.location,
        })),
        note: note.trim() || null,
        acknowledgedViolations:
          violations.length > 0 ? violations.map((v) => v.type) : null,
      }

      const action = hasExistingEntry ? updateEntry : createEntry
      const result = await action(input)

      if (result.success) {
        toast.success(`Saved ${formatDayShort(day)}`)
        onOpenChange(false)
      } else {
        toast.error(result.error ?? "Failed to save entry")
      }
    })
  }, [
    day,
    entryType,
    logs,
    note,
    violations,
    acknowledgedViolations,
    hasExistingEntry,
    onOpenChange,
    bulkMode,
    rangeStart,
    rangeEnd,
    isLoading,
    loadError,
    loadedSnapshot,
    isSubmitting,
    isDeleting,
  ])

  const handleDelete = useCallback(() => {
    if (!day) return
    startDelete(async () => {
      const result = await deleteEntry(day)
      if (result.success) {
        toast.success(`Deleted ${formatDayShort(day)}`)
        setShowDeleteConfirm(false)
        onOpenChange(false)
      } else {
        toast.error(result.error ?? "Failed to delete entry")
      }
    })
  }, [day, onOpenChange])

  // Ctrl+S to save
  useEffect(() => {
    if (!open) return
    function onKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key === "s") {
        e.preventDefault()
        handleSave()
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [open, handleSave])

  // Computed summary
  const totalDuration =
    entryType === "work"
      ? calculateDuration(
          logs.map((l, i) => ({ ...l, id: i })),
          entryType
        )
      : null
  const totalPause =
    entryType === "work"
      ? calculatePauseTime(
          logs.map((l, i) => ({ ...l, id: i })),
          entryType
        )
      : null
  const dailyFlextime =
    totalDuration !== null && drawerData?.settings
      ? totalDuration - drawerData.settings.standardWorkMinutes
      : null

  return (
    <>
      <Sheet open={open} onOpenChange={handleSheetOpenChange}>
        <SheetContent
          side="right"
          className="p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-[480px]"
          showCloseButton
        >
          <SheetHeader className={isLoading ? "sr-only" : "border-b p-5 pb-4"}>
            <SheetTitle className="pr-8 font-heading text-lg">
              {day ? formatFullDate(day) : "Edit entry"}
            </SheetTitle>
            <SheetDescription className="sr-only">
              Edit calendar entry
            </SheetDescription>
          </SheetHeader>

          {isLoading ? (
            <div className="space-y-4 p-6">
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-32 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : loadError ? (
            <div
              role="alert"
              className="flex flex-1 flex-col items-start gap-3 p-5"
            >
              <div className="flex items-start gap-2 text-sm">
                <AlertTriangle
                  className="mt-0.5 size-4 shrink-0 text-warning"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <p className="font-medium">{loadError}</p>
                  <p className="text-muted-foreground">
                    Nothing was changed. Try again, or close and reopen the day.
                  </p>
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setIsLoading(true)
                  setLoadError(null)
                  setReloadKey((k) => k + 1)
                }}
              >
                Try again
              </Button>
            </div>
          ) : (
            <div className="flex min-h-0 flex-1 flex-col">
              {/* Scrollable content */}
              <div className="flex-1 space-y-5 overflow-y-auto p-5">
                {/* Entry type selector */}
                <div className="space-y-1.5">
                  <Label
                    htmlFor="entry-type"
                    className="text-xs font-medium text-muted-foreground"
                  >
                    Entry type
                  </Label>
                  <Select value={entryType} onValueChange={handleTypeChange}>
                    <SelectTrigger id="entry-type" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ENTRY_TYPES.map((t) => (
                        <SelectItem key={t.value} value={t.value}>
                          {t.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Time logs with timeline bar */}
                {entryType === "work" && (
                  <TimeLogsSection
                    logs={logs}
                    onLogsChange={setLogs}
                    defaultPauseMinutes={defaultPauseMinutes}
                    expandedIndex={expandedLogIndex}
                    onExpandedIndexChange={setExpandedLogIndex}
                  />
                )}

                {/* Bulk range toggle (non-work types only, new entries only) */}
                {entryType !== "work" && !hasExistingEntry && (
                  <div className="space-y-2 rounded-lg border border-border p-3">
                    <div className="flex items-start gap-2">
                      <Checkbox
                        id="bulk-toggle"
                        checked={bulkMode}
                        onCheckedChange={(checked) => setBulkMode(!!checked)}
                        className="mt-0.5"
                      />
                      <div className="space-y-0.5">
                        <Label
                          htmlFor="bulk-toggle"
                          className="cursor-pointer text-sm font-medium"
                        >
                          Apply to date range
                        </Label>
                        <p className="text-xs text-muted-foreground">
                          Weekends and days with existing entries are skipped.
                        </p>
                      </div>
                    </div>

                    {bulkMode && (
                      <div className="space-y-3 pt-2">
                        <div className="grid grid-cols-2 gap-2">
                          <div className="space-y-1">
                            <Label
                              htmlFor="range-start"
                              className="text-xs font-medium text-muted-foreground"
                            >
                              From
                            </Label>
                            <Input
                              id="range-start"
                              type="date"
                              value={rangeStart}
                              onChange={(e) => setRangeStart(e.target.value)}
                            />
                          </div>
                          <div className="space-y-1">
                            <Label
                              htmlFor="range-end"
                              className="text-xs font-medium text-muted-foreground"
                            >
                              To
                            </Label>
                            <Input
                              id="range-end"
                              type="date"
                              value={rangeEnd}
                              onChange={(e) => setRangeEnd(e.target.value)}
                            />
                          </div>
                        </div>

                        <BulkPreviewBlock
                          preview={preview}
                          isLoading={isPreviewing}
                          entryType={entryType}
                        />
                      </div>
                    )}
                  </div>
                )}

                {/* Compliance violations */}
                {violations.length > 0 && (
                  <div className="space-y-2 rounded-lg border border-warning-muted bg-warning-bg p-3">
                    <div className="flex items-center gap-1.5 text-warning-text">
                      <AlertTriangle
                        className="size-4 text-warning"
                        aria-hidden="true"
                      />
                      <span className="text-sm font-medium">
                        Compliance violations: confirm each to save
                      </span>
                    </div>
                    <div className="space-y-2">
                      {violations.map((v) => (
                        <div key={v.type} className="flex items-start gap-2">
                          <Checkbox
                            id={`ack-${v.type}`}
                            checked={acknowledgedViolations.has(v.type)}
                            onCheckedChange={(checked) => {
                              const next = new Set(acknowledgedViolations)
                              if (checked) next.add(v.type)
                              else next.delete(v.type)
                              setAcknowledgedViolations(next)
                            }}
                            className="mt-0.5"
                          />
                          <Label
                            htmlFor={`ack-${v.type}`}
                            className="cursor-pointer text-xs leading-relaxed text-warning-text"
                          >
                            {v.details}
                          </Label>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Note */}
                <div className="space-y-1.5">
                  <Label
                    htmlFor="entry-note"
                    className="text-xs font-medium text-muted-foreground"
                  >
                    Note
                  </Label>
                  <Textarea
                    id="entry-note"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Optional note for this day..."
                    className="resize-none text-sm"
                    rows={2}
                    maxLength={500}
                  />
                </div>

                {hasExistingEntry && day && onTransfer && drawerData?.entry && (
                  <TransferSection
                    day={day}
                    isHoliday={drawerData.entry.type === "holiday"}
                    isDirty={isDirty}
                    onTransfer={(target, mode) => onTransfer(day, target, mode)}
                  />
                )}
              </div>

              {/* Footer actions */}
              <div className="space-y-3 border-t p-5 pt-4">
                {entryType === "work" && logs.length > 0 && (
                  <DayTotals
                    totalDuration={totalDuration}
                    totalPause={totalPause}
                    dailyFlextime={dailyFlextime}
                  />
                )}
                <div className="flex items-center gap-2">
                  <Button
                    onClick={handleSave}
                    disabled={isSubmitting}
                    className="flex-1"
                  >
                    {isSubmitting ? "Saving..." : "Save"}
                  </Button>
                  {hasExistingEntry && (
                    <Button
                      variant="outline"
                      onClick={() => setShowDeleteConfirm(true)}
                      disabled={isDeleting}
                      // Plain background in light mode: red on the outline's grey tint
                      // falls just short of 4.5:1 contrast
                      className="bg-background text-destructive hover:text-destructive dark:bg-input/30"
                    >
                      Delete
                    </Button>
                  )}
                </div>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* Unsaved changes confirmation */}
      <AlertDialog
        open={showDiscardConfirm}
        onOpenChange={setShowDiscardConfirm}
      >
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogTitle>Discard unsaved changes?</AlertDialogTitle>
            <AlertDialogDescription>
              Your edits to{" "}
              <strong className="whitespace-nowrap">
                {day && formatDayShort(day)}
              </strong>{" "}
              haven&apos;t been saved.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep editing</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                setShowDiscardConfirm(false)
                onOpenChange(false)
              }}
            >
              Discard
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete confirmation */}
      <AlertDialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete entry?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove the entry for{" "}
              <strong className="whitespace-nowrap">
                {day && formatDayShort(day)}
              </strong>{" "}
              and all its time logs.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={handleDelete}>
              {isDeleting ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

function BulkPreviewBlock({
  preview,
  isLoading,
  entryType,
}: {
  preview: BulkEntryPreview | null
  isLoading: boolean
  entryType: EntryType
}) {
  if (isLoading && !preview) {
    return <p className="text-xs text-muted-foreground">Calculating range…</p>
  }
  if (!preview) return null

  const { eligible, skippedWeekends, skippedExisting } = preview
  const skippedTotal = skippedWeekends.length + skippedExisting.length

  if (eligible.length === 0 && skippedTotal === 0) {
    return <p className="text-xs text-muted-foreground">No days in range.</p>
  }

  if (eligible.length === 0) {
    return (
      <p className="text-xs text-warning-text">
        No eligible workdays — all {skippedTotal} days in range are weekends or
        already have entries.
      </p>
    )
  }

  return (
    <div className="space-y-1 text-xs">
      <p className="text-foreground">
        {eligible.length} {entryType}{" "}
        {eligible.length === 1 ? "entry" : "entries"} will be created
        {skippedTotal > 0 && (
          <span className="text-muted-foreground">
            {" "}
            · skipping {skippedTotal}
          </span>
        )}
      </p>
      {eligible.length <= 10 && (
        <p className="text-muted-foreground">
          {eligible.map(formatDayShort).join(", ")}
        </p>
      )}
      {skippedTotal > 0 && (
        <p className="text-muted-foreground">
          {skippedWeekends.length > 0 &&
            `${skippedWeekends.length} weekend${skippedWeekends.length === 1 ? "" : " days"}`}
          {skippedWeekends.length > 0 && skippedExisting.length > 0 && ", "}
          {skippedExisting.length > 0 &&
            `${skippedExisting.length} with existing entr${skippedExisting.length === 1 ? "y" : "ies"}`}
        </p>
      )}
    </div>
  )
}

/**
 * Pointer-free counterpart to drag-and-drop: works on touch, from the
 * keyboard, and across months.
 */
function TransferSection({
  day,
  isHoliday,
  isDirty,
  onTransfer,
}: {
  day: string
  isHoliday: boolean
  isDirty: boolean
  onTransfer: (target: string, mode: TransferMode) => void
}) {
  const [target, setTarget] = useState("")
  const isValidTarget = /^\d{4}-\d{2}-\d{2}$/.test(target) && target !== day
  const blocked = isDirty || !isValidTarget

  let hint =
    "Anything already on that day is replaced. You can undo right after."
  if (isDirty) hint = "Save or discard your changes first."
  else if (target === day) hint = "Pick a different day."
  else if (isHoliday)
    hint = "Public holidays stay on their date, but can be copied."

  return (
    <div className="space-y-1.5 border-t pt-4">
      <Label
        htmlFor="transfer-target"
        className="text-xs font-medium text-muted-foreground"
      >
        Move or copy to
      </Label>
      <div className="flex gap-2">
        <Input
          id="transfer-target"
          type="date"
          value={target}
          onChange={(e) => setTarget(e.target.value)}
          className="min-w-0 flex-1"
          aria-describedby="transfer-hint"
        />
        <Button
          variant="outline"
          disabled={blocked || isHoliday}
          onClick={() => onTransfer(target, "move")}
        >
          Move
        </Button>
        <Button
          variant="outline"
          disabled={blocked}
          onClick={() => onTransfer(target, "copy")}
        >
          Copy
        </Button>
      </div>
      <p id="transfer-hint" className="text-xs text-muted-foreground">
        {hint}
      </p>
    </div>
  )
}
