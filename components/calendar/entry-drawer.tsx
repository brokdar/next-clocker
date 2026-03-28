"use client"

import { useState, useEffect, useTransition, useCallback } from "react"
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
import { Switch } from "@/components/ui/switch"
import { Skeleton } from "@/components/ui/skeleton"
import { Separator } from "@/components/ui/separator"
import { AlertTriangle, PlusIcon, XIcon } from "lucide-react"
import type { TimeLogRowData } from "@/components/entries/time-log-row"
import {
  getEntryForDrawer,
  createEntry,
  updateEntry,
  deleteEntry,
  type DrawerData,
} from "@/lib/actions/entries"
import { getWeekdayName, formatMinutes } from "@/lib/services/display"
import {
  calculateDuration,
  calculatePauseTime,
  logDuration,
  minutesToTime,
  timeToMinutes,
} from "@/lib/services/time-logger"
import { StatisticsService } from "@/lib/services/statistics"
import type { EntryType, LogType, LocationType, ComplianceViolation } from "@/lib/types"
import { cn } from "@/lib/utils"

interface EntryDrawerProps {
  open: boolean
  day: string | null
  onOpenChange: (open: boolean) => void
  defaultPauseMinutes: number
}

const ENTRY_TYPES: { value: EntryType; label: string }[] = [
  { value: "work", label: "Work" },
  { value: "vacation", label: "Vacation" },
  { value: "holiday", label: "Holiday" },
  { value: "sick", label: "Sick" },
  { value: "flextime", label: "Flextime" },
]

function formatFullDate(day: string): string {
  const weekday = getWeekdayName(day)
  const [y, m, d] = day.split("-")
  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ]
  const monthName = monthNames[parseInt(m) - 1]
  return `${weekday}, ${monthName} ${parseInt(d)}, ${y}`
}

// --- Compact log card for drawer context ---

interface DrawerLogCardProps {
  log: TimeLogRowData
  index: number
  onChange: (index: number, updated: TimeLogRowData) => void
  onRemove: (index: number) => void
}

function DrawerLogCard({ log, index, onChange, onRemove }: DrawerLogCardProps) {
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

  const pauseAsTime = minutesToTime(log.pause)

  return (
    <div className="rounded-lg border bg-muted/30 p-3 space-y-3">
      {/* Row 1: Type + Location + Duration + Remove */}
      <div className="flex items-center gap-2">
        <Select
          value={log.type}
          onValueChange={(v) => {
            const newType = v as LogType
            const newEnd = newType !== "work" && log.end === null ? "17:00" : log.end
            update({ type: newType, end: newEnd, countsAsWork: newType === "travel" ? log.countsAsWork : false })
          }}
        >
          <SelectTrigger className="w-24" size="sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="work">Work</SelectItem>
            <SelectItem value="travel">Travel</SelectItem>
          </SelectContent>
        </Select>

        <Select
          value={log.location ?? "none"}
          onValueChange={(v) => update({ location: v === "none" ? null : v as LocationType })}
        >
          <SelectTrigger className="w-28" size="sm">
            <SelectValue placeholder="Location" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">No location</SelectItem>
            <SelectItem value="home">Home</SelectItem>
            <SelectItem value="office">Office</SelectItem>
            <SelectItem value="customer">Customer</SelectItem>
          </SelectContent>
        </Select>

        <span className="ml-auto font-mono text-xs tabular-nums text-muted-foreground">
          {durationLabel}
        </span>

        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={() => onRemove(index)}
          aria-label={`Remove log ${index + 1}`}
          className="text-muted-foreground hover:text-destructive shrink-0"
        >
          <XIcon className="size-3.5" />
        </Button>
      </div>

      {/* Row 2: Start + End + Pause */}
      <div className="grid grid-cols-3 gap-2">
        <div>
          <Label htmlFor={`d-start-${index}`} className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1 block">
            Start
          </Label>
          <Input
            id={`d-start-${index}`}
            type="time"
            value={log.start}
            onChange={(e) => update({ start: e.target.value })}
            className="h-8 text-sm tabular-nums"
          />
        </div>
        <div>
          <Label htmlFor={`d-end-${index}`} className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1 block">
            End
          </Label>
          <Input
            id={`d-end-${index}`}
            type="time"
            value={log.end ?? ""}
            onChange={(e) => update({ end: e.target.value || null })}
            placeholder="open"
            className="h-8 text-sm tabular-nums"
            disabled={log.type !== "work" && log.end === null}
          />
        </div>
        <div>
          <Label htmlFor={`d-pause-${index}`} className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1 block">
            Pause
          </Label>
          <Input
            id={`d-pause-${index}`}
            type="time"
            value={pauseAsTime}
            onChange={(e) => {
              const val = e.target.value
              update({ pause: val ? timeToMinutes(val) : 0 })
            }}
            className="h-8 text-sm tabular-nums"
          />
        </div>
      </div>

      {/* Row 3: Counts-as-work toggle (travel only) */}
      {log.type === "travel" && (
        <div className="flex items-center gap-2">
          <Switch
            id={`d-counts-${index}`}
            checked={log.countsAsWork}
            onCheckedChange={(v) => update({ countsAsWork: v })}
            size="sm"
          />
          <Label htmlFor={`d-counts-${index}`} className="text-xs text-muted-foreground cursor-pointer">
            Counts as work time
          </Label>
        </div>
      )}
    </div>
  )
}

// --- Main drawer ---

export function EntryDrawer({
  open,
  day,
  onOpenChange,
  defaultPauseMinutes,
}: EntryDrawerProps) {
  const [isLoading, setIsLoading] = useState(false)
  const [drawerData, setDrawerData] = useState<DrawerData | null>(null)
  const [entryType, setEntryType] = useState<EntryType>("work")
  const [logs, setLogs] = useState<TimeLogRowData[]>([])
  const [note, setNote] = useState("")
  const [acknowledgedViolations, setAcknowledgedViolations] = useState<Set<string>>(new Set())
  const [violations, setViolations] = useState<ComplianceViolation[]>([])
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [isSubmitting, startSubmit] = useTransition()
  const [isDeleting, startDelete] = useTransition()

  const hasExistingEntry = drawerData?.entry != null &&
    (drawerData.entry.logs.length > 0 || drawerData.entry.type !== "work")

  // Load entry data when day changes
  useEffect(() => {
    if (!open || !day) return

    setIsLoading(true)
    getEntryForDrawer(day).then((result) => {
      setIsLoading(false)
      if (!result.success || !result.data) {
        toast.error(result.error ?? "Failed to load entry")
        return
      }

      const data = result.data
      setDrawerData(data)

      const entry = data.entry
      if (entry) {
        setEntryType(entry.type)
        setLogs(
          entry.logs.map((log) => ({
            type: log.type,
            start: log.start,
            end: log.end,
            pause: log.pause,
            countsAsWork: log.countsAsWork,
            location: log.location ?? null,
          }))
        )
        setNote(entry.note ?? "")
        setAcknowledgedViolations(new Set(entry.acknowledgedViolations ?? []))
      } else {
        setEntryType("work")
        setLogs([])
        setNote("")
        setAcknowledgedViolations(new Set())
      }

      setViolations(data.complianceViolations)
    })
  }, [open, day])

  // Recalculate inline violations when logs change
  useEffect(() => {
    if (!drawerData?.settings || entryType !== "work") {
      setViolations([])
      return
    }

    if (!day || logs.length === 0) {
      setViolations([])
      return
    }

    const statsService = new StatisticsService(drawerData.settings)
    const mockEntry = { day, type: entryType as EntryType, logs: logs.map((l, i) => ({ ...l, id: i })) }
    const newViolations = statsService.complianceCheck(mockEntry)
    setViolations(newViolations)
  }, [logs, entryType, day, drawerData?.settings])

  const handleTypeChange = useCallback((newType: string) => {
    const type = newType as EntryType
    if (type !== "work" && logs.length > 0) {
      setLogs([])
    }
    setEntryType(type)
  }, [logs.length])

  function handleLogChange(index: number, updated: TimeLogRowData) {
    const next = [...logs]
    next[index] = updated
    setLogs(next)
  }

  function handleLogRemove(index: number) {
    setLogs(logs.filter((_, i) => i !== index))
  }

  function handleLogAdd() {
    setLogs([...logs, {
      type: "work",
      start: "09:00",
      end: "17:00",
      pause: defaultPauseMinutes,
      countsAsWork: false,
      location: null,
    }])
  }

  const handleSave = useCallback(() => {
    if (!day) return

    const unacknowledged = violations.filter((v) => !acknowledgedViolations.has(v.type))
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
        acknowledgedViolations: violations.length > 0
          ? violations.map((v) => v.type)
          : null,
      }

      const action = hasExistingEntry ? updateEntry : createEntry
      const result = await action(input)

      if (result.success) {
        toast.success(`Entry saved for ${day}`)
        onOpenChange(false)
      } else {
        toast.error(result.error ?? "Failed to save entry")
      }
    })
  }, [day, entryType, logs, note, violations, acknowledgedViolations, hasExistingEntry, onOpenChange])

  const handleDelete = useCallback(() => {
    if (!day) return
    startDelete(async () => {
      const result = await deleteEntry(day)
      if (result.success) {
        toast.success(`Deleted entry for ${day}`)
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
  const totalDuration = entryType === "work" ? calculateDuration(
    logs.map((l, i) => ({ ...l, id: i })),
    entryType
  ) : null
  const totalPause = entryType === "work" ? calculatePauseTime(
    logs.map((l, i) => ({ ...l, id: i })),
    entryType
  ) : null
  const dailyFlextime = totalDuration !== null && drawerData?.settings
    ? totalDuration - drawerData.settings.standardWorkMinutes
    : null

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          side="right"
          className="w-full sm:max-w-[480px] p-0"
          showCloseButton
        >
          <SheetHeader className={isLoading ? "sr-only" : "border-b p-5 pb-4"}>
            <SheetTitle className="text-lg font-heading">
              {day ? formatFullDate(day) : "Edit entry"}
            </SheetTitle>
            <SheetDescription className="sr-only">
              Edit calendar entry
            </SheetDescription>
          </SheetHeader>

          {isLoading ? (
            <div className="p-6 space-y-4">
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-32 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : (
            <div className="flex flex-col h-full">
              {/* Scrollable content */}
              <div className="flex-1 overflow-y-auto p-5 space-y-5">
                {/* Entry type selector */}
                <div className="space-y-1.5">
                  <Label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                    Entry Type
                  </Label>
                  <Select value={entryType} onValueChange={handleTypeChange}>
                    <SelectTrigger className="w-full">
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

                {/* Time logs — compact stacked cards */}
                {entryType === "work" && (
                  <div className="space-y-2">
                    <Label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                      Time Logs
                    </Label>

                    {logs.length === 0 && (
                      <p className="py-3 text-center text-sm text-muted-foreground">
                        No time logs yet.
                      </p>
                    )}

                    {logs.map((log, i) => (
                      <DrawerLogCard
                        key={i}
                        log={log}
                        index={i}
                        onChange={handleLogChange}
                        onRemove={handleLogRemove}
                      />
                    ))}

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleLogAdd}
                      className="gap-1.5 w-full"
                    >
                      <PlusIcon className="size-3.5" />
                      Add time log
                    </Button>
                  </div>
                )}

                {/* Compliance violations */}
                {violations.length > 0 && (
                  <div className="space-y-2 rounded-lg border border-warning-muted bg-warning-bg p-3">
                    <div className="flex items-center gap-1.5 text-warning">
                      <AlertTriangle className="size-4" />
                      <span className="text-sm font-medium">Compliance Violations</span>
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
                            className="text-xs text-warning-text leading-relaxed cursor-pointer"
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
                  <Label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                    Note
                  </Label>
                  <Textarea
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Optional note for this day..."
                    className="resize-none text-sm"
                    rows={2}
                    maxLength={500}
                  />
                </div>

                {/* Summary (work entries with logs) */}
                {entryType === "work" && logs.length > 0 && (
                  <>
                    <Separator />
                    <div className="grid grid-cols-3 gap-4 text-center">
                      <div>
                        <span className="text-[10px] uppercase tracking-wider text-muted-foreground block">
                          Work
                        </span>
                        <span className="text-sm font-mono tabular-nums font-medium">
                          {totalDuration !== null ? formatMinutes(totalDuration) : "—"}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] uppercase tracking-wider text-muted-foreground block">
                          Pause
                        </span>
                        <span className="text-sm font-mono tabular-nums font-medium">
                          {totalPause !== null ? formatMinutes(totalPause) : "—"}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] uppercase tracking-wider text-muted-foreground block">
                          Flextime
                        </span>
                        <span
                          className={cn(
                            "text-sm font-mono tabular-nums font-medium",
                            dailyFlextime !== null && dailyFlextime > 0 && "text-success",
                            dailyFlextime !== null && dailyFlextime < 0 && "text-error"
                          )}
                        >
                          {dailyFlextime !== null ? formatMinutes(dailyFlextime) : "—"}
                        </span>
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Footer actions */}
              <div className="border-t p-5 pt-4 flex items-center gap-2">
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
                    className="text-destructive hover:text-destructive"
                  >
                    Delete
                  </Button>
                )}
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* Delete confirmation */}
      <AlertDialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete entry?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove the entry for{" "}
              <strong>{day}</strong> and all its time logs.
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
