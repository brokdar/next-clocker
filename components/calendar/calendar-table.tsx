"use client"

import { useState, useEffect, useTransition, useCallback, useMemo } from "react"
import { toast } from "sonner"
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
} from "@/components/ui/table"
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
import { CalendarRow } from "@/components/calendar/calendar-row"
import { copyEntry, deleteEntry } from "@/lib/actions/entries"
import type { CalendarEntryData } from "@/lib/types"

interface CalendarTableProps {
  entries: CalendarEntryData[]
  year: number
  month: number
  today: string
  flextimeMap: Record<string, number | null>
  violationDays?: string[]
}

// Days that have actual entries (not just empty placeholders)
function hasActualEntry(entry: CalendarEntryData): boolean {
  return entry.logs.length > 0 || entry.type !== "work"
}

export function CalendarTable({
  entries,
  year,
  month,
  today,
  flextimeMap,
  violationDays = [],
}: CalendarTableProps) {
  const violationSet = useMemo(() => new Set(violationDays), [violationDays])
  const [hoveredDay, setHoveredDay] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const handleCopy = useCallback((day: string) => {
    localStorage.setItem("clocker-copied-date", day)
    toast.info(`Copied ${day}`, { duration: 2000 })
  }, [])

  const handlePaste = useCallback(
    (targetDay: string) => {
      const sourceDay = localStorage.getItem("clocker-copied-date")
      if (!sourceDay) {
        toast.error("Nothing to paste — copy an entry first (Ctrl+C)")
        return
      }
      if (sourceDay === targetDay) {
        toast.error("Cannot paste entry onto itself")
        return
      }

      startTransition(async () => {
        const result = await copyEntry(targetDay, sourceDay)
        if (result.success) {
          toast.success(`Pasted ${sourceDay} → ${targetDay}`)
        } else {
          toast.error(result.error ?? "Failed to paste entry")
        }
      })
    },
    []
  )

  const handleDelete = useCallback((day: string) => {
    // Only allow deleting days that have actual entries
    const entry = entries.find((e) => e.day === day)
    if (!entry || !hasActualEntry(entry)) {
      toast.error("No entry to delete on this day")
      return
    }
    setDeleteTarget(day)
  }, [entries])

  const confirmDelete = useCallback(() => {
    if (!deleteTarget) return
    const day = deleteTarget
    setDeleteTarget(null)

    startTransition(async () => {
      const result = await deleteEntry(day)
      if (result.success) {
        toast.success(`Deleted entry for ${day}`)
      } else {
        toast.error(result.error ?? "Failed to delete entry")
      }
    })
  }, [deleteTarget])

  // Global keyboard handler
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      // Don't fire when typing in inputs
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return
      }

      if (!hoveredDay) return

      if (e.ctrlKey && e.key === "c") {
        e.preventDefault()
        handleCopy(hoveredDay)
      } else if (e.ctrlKey && e.key === "v") {
        e.preventDefault()
        handlePaste(hoveredDay)
      } else if (e.key === "Delete" || e.key === "Backspace") {
        if (e.key === "Backspace" && !e.metaKey) return
        e.preventDefault()
        handleDelete(hoveredDay)
      }
    }

    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [hoveredDay, handleCopy, handlePaste, handleDelete])

  return (
    <>
      <div
        className="overflow-x-auto rounded-2xl border border-border"
        aria-label="Monthly calendar"
        aria-busy={isPending}
      >
        <Table role="grid" aria-label="Calendar entries for the month">
          <TableHeader>
            <TableRow className="hover:bg-transparent border-b border-border">
              <TableHead className="hidden md:table-cell text-xs uppercase tracking-wider text-muted-foreground font-medium w-24">
                Weekday
              </TableHead>
              <TableHead className="text-xs uppercase tracking-wider text-muted-foreground font-medium w-10 text-center">
                Date
              </TableHead>
              <TableHead className="hidden md:table-cell text-xs uppercase tracking-wider text-muted-foreground font-medium w-20">
                Type
              </TableHead>
              <TableHead className="text-xs uppercase tracking-wider text-muted-foreground font-medium w-12">
                Log
              </TableHead>
              <TableHead className="text-xs uppercase tracking-wider text-muted-foreground font-medium w-16">
                Start
              </TableHead>
              <TableHead className="text-xs uppercase tracking-wider text-muted-foreground font-medium w-16">
                End
              </TableHead>
              <TableHead className="text-xs uppercase tracking-wider text-muted-foreground font-medium w-16">
                Pause
              </TableHead>
              <TableHead className="text-xs uppercase tracking-wider text-muted-foreground font-medium w-16">
                Duration
              </TableHead>
              <TableHead className="text-xs uppercase tracking-wider text-muted-foreground font-medium w-32">
                Flextime
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {entries.map((entry) => (
              <CalendarRow
                key={entry.day}
                entry={entry}
                year={year}
                month={month}
                isToday={entry.day === today}
                flextime={flextimeMap[entry.day] ?? null}
                isHovered={hoveredDay === entry.day}
                hasViolation={violationSet.has(entry.day)}
                onMouseEnter={() => setHoveredDay(entry.day)}
                onMouseLeave={() => setHoveredDay(null)}
              />
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Keyboard shortcut hint */}
      <p className="text-xs text-muted-foreground/60 text-right">
        Hover a row: Ctrl+C copy · Ctrl+V paste · Delete remove
      </p>

      {/* Delete confirmation dialog */}
      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null) }}
      >
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete entry?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove the entry for{" "}
              <strong>{deleteTarget}</strong> and all its time logs.
              This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={confirmDelete}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
