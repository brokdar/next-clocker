"use client"

import {
  useState,
  useEffect,
  useRef,
  useTransition,
  useCallback,
  useMemo,
} from "react"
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

/** Elements that own their own keyboard behaviour; global shortcuts must not hijack them. */
const INTERACTIVE_SELECTOR = [
  "input",
  "textarea",
  "select",
  "button",
  "a[href]",
  "[contenteditable='true']",
  "[role='combobox']",
  "[role='listbox']",
  "[role='option']",
  "[role='checkbox']",
  "[role='switch']",
  "[role='menuitem']",
  "[role='slider']",
  "[role='tab']",
].join(",")

function isInteractiveTarget(target: EventTarget | null): boolean {
  return (
    target instanceof Element && target.closest(INTERACTIVE_SELECTOR) !== null
  )
}

/** The calendar row (data-day) the event originated from, if any. */
function rowDayFromTarget(target: EventTarget | null): string | null {
  if (!(target instanceof Element)) return null
  const row = target.closest<HTMLElement>("tr[data-day]")
  return row?.dataset.day ?? null
}

function focusRow(day: string) {
  document.querySelector<HTMLElement>(`tr[data-day="${day}"]`)?.focus()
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
      // Sticky header height varies (two rows on mobile) + breathing room
      const headerHeight =
        document.querySelector("header")?.getBoundingClientRect().height ?? 56
      const headerOffset = headerHeight + 16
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

  // The row shortcuts act on: set by keyboard focus or mouse hover
  const [hoveredDay, setHoveredDay] = useState<string | null>(null)
  // Roving tabindex: the single row reachable with Tab
  const [focusDay, setFocusDay] = useState<string | null>(null)
  const [selectedDay, setSelectedDay] = useState<string | null>(null)
  const drawerDirtyRef = useRef(false)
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

  // Global keyboard handler. Shortcuts only fire when focus is on a calendar
  // row or on the page itself, never inside a control that owns its keys.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.defaultPrevented) return

      const isArrow =
        e.key === "ArrowLeft" ||
        e.key === "ArrowRight" ||
        e.key === "ArrowUp" ||
        e.key === "ArrowDown"

      // Drawer open: arrows step between days, unless focus is in a control
      // or the entry has unsaved edits (switching would discard them).
      if (selectedDay) {
        if (!isArrow || isInteractiveTarget(e.target)) return
        e.preventDefault()
        if (drawerDirtyRef.current) {
          toast.info("Save or discard your changes before switching days", {
            id: "drawer-dirty",
          })
          return
        }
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
          setFocusDay(nextDay)
        }
        return
      }

      const rowDay = rowDayFromTarget(e.target)
      const onPage =
        e.target === document.body || e.target === document.documentElement
      // Focus inside some other control (header links, dialogs, …): hands off
      if (!rowDay && (!onPage || isInteractiveTarget(e.target))) return

      // A focused row wins over the mouse position
      const activeDay = rowDay ?? hoveredDay

      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault()
        const currentIndex = activeDay
          ? visibleEntries.findIndex((entry) => entry.day === activeDay)
          : -1
        const nextIndex =
          e.key === "ArrowDown"
            ? Math.min(currentIndex + 1, visibleEntries.length - 1)
            : Math.max(currentIndex - 1, 0)
        const nextDay = visibleEntries[nextIndex]?.day
        if (nextDay) {
          setHoveredDay(nextDay)
          setFocusDay(nextDay)
          focusRow(nextDay)
        }
        return
      }

      if (!activeDay) return

      // Enter on a focused row is handled by the row itself
      if (e.key === "Enter" && !rowDay) {
        e.preventDefault()
        setSelectedDay(activeDay)
        return
      }

      if ((e.ctrlKey || e.metaKey) && e.key === "c") {
        e.preventDefault()
        handleCopy(activeDay)
      } else if ((e.ctrlKey || e.metaKey) && e.key === "v") {
        e.preventDefault()
        handlePaste(activeDay)
      } else if (e.key === "Delete" || e.key === "Backspace") {
        if (e.key === "Backspace" && !e.metaKey) return
        e.preventDefault()
        handleDelete(activeDay)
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

  // Roving tabindex target: last focused row, else today, else the first day
  const tabbableDay =
    focusDay ??
    (visibleEntries.some((e) => e.day === today)
      ? today
      : (visibleEntries[0]?.day ?? null))

  return (
    <>
      <div
        className="overflow-x-auto rounded-xl border border-border"
        aria-label="Monthly calendar"
        aria-busy={isPending}
      >
        <Table
          aria-label="Calendar entries for the month"
          className="table-fixed"
        >
          <TableHeader>
            <TableRow className="border-b border-border hover:bg-transparent">
              <TableHead className="w-[15%] text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                Date
              </TableHead>
              <TableHead className="w-[12%] text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                Type
              </TableHead>
              <TableHead className="hidden w-[10%] text-[11px] font-medium tracking-wider text-muted-foreground uppercase lg:table-cell">
                Location
              </TableHead>
              <TableHead className="w-[12%] text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                Duration
              </TableHead>
              <TableHead className="w-[27%] text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                Flextime
              </TableHead>
              <TableHead className="hidden w-[24%] text-[11px] font-medium tracking-wider text-muted-foreground uppercase sm:table-cell">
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
                isTabbable={tabbableDay === entry.day}
                hasViolation={violationSet.has(entry.day)}
                onMouseEnter={() => setHoveredDay(entry.day)}
                onMouseLeave={(e) => {
                  // Keep the keyboard-focused row active when the mouse leaves
                  if (document.activeElement !== e.currentTarget) {
                    setHoveredDay(null)
                  }
                }}
                onFocus={() => {
                  setHoveredDay(entry.day)
                  setFocusDay(entry.day)
                }}
                onSelect={setSelectedDay}
              />
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Keyboard shortcut hint */}
      <p className="mt-1.5 hidden text-right text-xs text-muted-foreground sm:block">
        On a row: Ctrl+C copy · Ctrl+V paste · Del remove · ↑↓ move · Enter open
        · ? all shortcuts
      </p>

      {/* Entry drawer */}
      <EntryDrawer
        open={selectedDay !== null}
        day={selectedDay}
        onOpenChange={(open) => {
          if (!open) {
            const day = selectedDay
            setSelectedDay(null)
            drawerDirtyRef.current = false
            // Return focus to the row that was being edited
            if (day) requestAnimationFrame(() => focusRow(day))
          }
        }}
        onDirtyChange={(dirty) => {
          drawerDirtyRef.current = dirty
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
