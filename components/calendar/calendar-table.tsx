"use client"

import { useState, useEffect, useTransition, useCallback, useMemo } from "react"
import { useSearchParams } from "next/navigation"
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
import { EntryDrawer } from "@/components/calendar/entry-drawer"
import { copyEntry, deleteEntry } from "@/lib/actions/entries"
import type { CalendarEntryData } from "@/lib/types"

interface CalendarTableProps {
  entries: CalendarEntryData[]
  year: number
  month: number
  today: string
  flextimeMap: Record<string, number | null>
  violationDays?: string[]
  defaultPauseMinutes: number
}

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
  defaultPauseMinutes,
}: CalendarTableProps) {
  const violationSet = useMemo(() => new Set(violationDays), [violationDays])
  const searchParams = useSearchParams()
  const scrollToDay = searchParams.get("day")

  // Scroll to target day on mount or when ?day= param changes
  useEffect(() => {
    const targetDay =
      scrollToDay ?? (entries.some((e) => e.day === today) ? today : null)
    if (!targetDay) return

    const row = document.querySelector(`[data-day="${targetDay}"]`)
    if (!row) return

    requestAnimationFrame(() => {
      const rect = row.getBoundingClientRect()
      const headerOffset = 72 // sticky header (56px) + breathing room (16px)
      const scrollTarget = rect.top + window.scrollY - headerOffset

      const prefersReduced = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches
      window.scrollTo({
        top: scrollTarget,
        behavior: prefersReduced ? "instant" : "smooth",
      })
    })
  }, [scrollToDay]) // eslint-disable-line react-hooks/exhaustive-deps

  // Show all days including weekends (provides visual boundary)
  const visibleEntries = entries

  const [hoveredDay, setHoveredDay] = useState<string | null>(null)
  const [selectedDay, setSelectedDay] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const handleCopy = useCallback((day: string) => {
    localStorage.setItem("clocker-copied-date", day)
    toast.info(`Copied ${day}`, { duration: 2000 })
  }, [])

  const handlePaste = useCallback((targetDay: string) => {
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
  }, [])

  const handleDelete = useCallback(
    (day: string) => {
      const entry = entries.find((e) => e.day === day)
      if (!entry || !hasActualEntry(entry)) {
        toast.error("No entry to delete on this day")
        return
      }
      setDeleteTarget(day)
    },
    [entries]
  )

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
      // Don't fire when typing in inputs or when drawer is open
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return
      }

      // Arrow navigation when drawer is open: navigate between days
      if (
        selectedDay &&
        (e.key === "ArrowLeft" ||
          e.key === "ArrowRight" ||
          e.key === "ArrowUp" ||
          e.key === "ArrowDown")
      ) {
        e.preventDefault()
        const currentIndex = entries.findIndex(
          (entry) => entry.day === selectedDay
        )
        const delta = e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 1
        const nextIndex = Math.max(
          0,
          Math.min(currentIndex + delta, entries.length - 1)
        )
        const nextDay = entries[nextIndex]?.day
        if (nextDay && nextDay !== selectedDay) {
          setSelectedDay(nextDay)
          setHoveredDay(nextDay)
        }
        return
      }

      // Arrow navigation when drawer is closed: move hover
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault()
        const currentIndex = hoveredDay
          ? visibleEntries.findIndex((entry) => entry.day === hoveredDay)
          : -1
        const nextIndex =
          e.key === "ArrowDown"
            ? Math.min(currentIndex + 1, visibleEntries.length - 1)
            : Math.max(currentIndex - 1, 0)
        const nextDay = visibleEntries[nextIndex]?.day
        if (nextDay) setHoveredDay(nextDay)
        return
      }

      // Enter: open drawer
      if (e.key === "Enter" && hoveredDay && !selectedDay) {
        e.preventDefault()
        setSelectedDay(hoveredDay)
        return
      }

      // Escape: close drawer
      if (e.key === "Escape" && selectedDay) {
        e.preventDefault()
        setSelectedDay(null)
        return
      }

      if (!hoveredDay) return

      if ((e.ctrlKey || e.metaKey) && e.key === "c") {
        e.preventDefault()
        handleCopy(hoveredDay)
      } else if ((e.ctrlKey || e.metaKey) && e.key === "v") {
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
  }, [
    hoveredDay,
    selectedDay,
    entries,
    visibleEntries,
    handleCopy,
    handlePaste,
    handleDelete,
  ])

  return (
    <>
      <div
        className="overflow-x-auto rounded-xl border border-border"
        aria-label="Monthly calendar"
        aria-busy={isPending}
      >
        <Table
          role="grid"
          aria-label="Calendar entries for the month"
          className="table-fixed"
        >
          <TableHeader>
            <TableRow className="border-b border-border hover:bg-transparent">
              <TableHead className="w-[15%] text-[10px] font-medium tracking-wider text-muted-foreground uppercase">
                Date
              </TableHead>
              <TableHead className="w-[12%] text-[10px] font-medium tracking-wider text-muted-foreground uppercase">
                Type
              </TableHead>
              <TableHead className="hidden w-[10%] text-[10px] font-medium tracking-wider text-muted-foreground uppercase lg:table-cell">
                Location
              </TableHead>
              <TableHead className="w-[12%] text-[10px] font-medium tracking-wider text-muted-foreground uppercase">
                Duration
              </TableHead>
              <TableHead className="w-[27%] text-[10px] font-medium tracking-wider text-muted-foreground uppercase">
                Flextime
              </TableHead>
              <TableHead className="hidden w-[24%] text-[10px] font-medium tracking-wider text-muted-foreground uppercase sm:table-cell">
                Note
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visibleEntries.map((entry) => (
              <CalendarRow
                key={entry.day}
                entry={entry}
                isToday={entry.day === today}
                flextime={flextimeMap[entry.day] ?? null}
                isHovered={hoveredDay === entry.day}
                hasViolation={violationSet.has(entry.day)}
                onMouseEnter={() => setHoveredDay(entry.day)}
                onMouseLeave={() => setHoveredDay(null)}
                onSelect={setSelectedDay}
              />
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Keyboard shortcut hint */}
      <p className="mt-1 text-right text-[10px] text-muted-foreground/50">
        Hover row: Ctrl+C copy · Ctrl+V paste · Del remove · ↑↓ navigate · Enter
        open · ? help
      </p>

      {/* Entry drawer */}
      <EntryDrawer
        open={selectedDay !== null}
        day={selectedDay}
        onOpenChange={(open) => {
          if (!open) setSelectedDay(null)
        }}
        defaultPauseMinutes={defaultPauseMinutes}
      />

      {/* Delete confirmation dialog */}
      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
      >
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete entry?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove the entry for{" "}
              <strong>{deleteTarget}</strong> and all its time logs. This cannot
              be undone.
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
