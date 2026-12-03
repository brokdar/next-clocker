"use client"

import {
  useState,
  useEffect,
  useRef,
  useTransition,
  useCallback,
  useMemo,
  useSyncExternalStore,
} from "react"
import { useRouter, useSearchParams } from "next/navigation"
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
import {
  CalendarRow,
  ENTRY_TYPE_CLASSES,
  ENTRY_TYPE_LABELS,
} from "@/components/calendar/calendar-row"
import { EntryDrawer } from "@/components/calendar/entry-drawer"
import {
  copyEntry,
  deleteEntry,
  moveEntry,
  restoreEntries,
} from "@/lib/actions/entries"
import { formatDayShort, formatMinutes } from "@/lib/services/display"
import { calculateDuration } from "@/lib/services/time-logger"
import { cn } from "@/lib/utils"
import type { CalendarEntryData, DaySnapshot, TransferMode } from "@/lib/types"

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

const CLIPBOARD_DAY_KEY = "clocker-copied-date"
const CLIPBOARD_MODE_KEY = "clocker-clipboard-mode"
const DRAG_MIME = "application/x-clocker-day"
/** Distance from the viewport edge (px) at which a drag starts scrolling */
const AUTOSCROLL_ZONE = 64

interface DragState {
  source: string
  target: string | null
  mode: TransferMode
}

const subscribeNoop = () => () => {}
function isMacPlatform(): boolean {
  return /Mac|iPhone|iPad/.test(navigator.platform)
}

/** Ctrl (Windows/Linux) or Option (macOS) held while dragging means copy. */
function isCopyGesture(e: React.DragEvent): boolean {
  return e.ctrlKey || e.altKey
}

/**
 * Public holidays are calendar facts: they can be copied (Ctrl+C) but never
 * moved, so they are not draggable. Empty days have nothing to carry.
 */
function canMove(entry: CalendarEntryData | undefined): boolean {
  return !!entry && hasActualEntry(entry) && entry.type !== "holiday"
}

/** Paint the chip that follows the cursor: "Tue 14 Mar  [Work]  8:05". */
function setDragPreview(e: React.DragEvent, entry: CalendarEntryData) {
  const chip = document.createElement("div")
  chip.className =
    "fixed -top-96 left-0 flex items-center gap-2 rounded-md border border-border bg-popover px-2.5 py-1.5 text-xs font-medium text-popover-foreground shadow-md"

  const date = document.createElement("span")
  date.textContent = formatDayShort(entry.day)
  chip.append(date)

  const badge = document.createElement("span")
  badge.className = cn(
    "rounded px-1.5 py-0.5 text-[11px] leading-tight",
    ENTRY_TYPE_CLASSES[entry.type]
  )
  badge.textContent = ENTRY_TYPE_LABELS[entry.type]
  chip.append(badge)

  if (entry.type === "work" && entry.logs.length > 0) {
    const duration = document.createElement("span")
    duration.className = "font-mono tabular-nums text-muted-foreground"
    duration.textContent = formatMinutes(
      calculateDuration(entry.logs, entry.type)
    )
    chip.append(duration)
  }

  document.body.append(chip)
  e.dataTransfer.setDragImage(chip, 16, chip.offsetHeight / 2)
  // The browser snapshots the element during dragstart; it can go right after
  setTimeout(() => chip.remove(), 0)
}

/** Focus a row's date control, the element that holds keyboard focus */
function focusRow(day: string) {
  document
    .querySelector<HTMLElement>(`tr[data-day="${day}"] [data-row-focus]`)
    ?.focus()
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
  const entryByDay = useMemo(
    () => new Map(entries.map((e) => [e.day, e])),
    [entries]
  )
  const router = useRouter()
  const searchParams = useSearchParams()
  const isMac = useSyncExternalStore(subscribeNoop, isMacPlatform, () => false)
  const copyKey = isMac ? "Option" : "Ctrl"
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
  // Read by the global key handler, so hovering doesn't re-bind it
  const hoveredDayRef = useRef<string | null>(null)
  useEffect(() => {
    hoveredDayRef.current = hoveredDay
  }, [hoveredDay])
  // Roving tabindex: the single row reachable with Tab
  const [focusDay, setFocusDay] = useState<string | null>(null)
  const [selectedDay, setSelectedDay] = useState<string | null>(null)
  const drawerDirtyRef = useRef(false)
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  // Drag-and-drop: the day being dragged, the day under the cursor, and
  // whether letting go would move or copy
  const [drag, setDrag] = useState<DragState | null>(null)
  // Days touched by the transfer currently being saved
  const [pendingDays, setPendingDays] = useState<string[]>([])
  const [flashDay, setFlashDay] = useState<string | null>(null)
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const monthPrefix = `${year}-${String(month).padStart(2, "0")}-`

  const undoTransfer = useCallback((undo: DaySnapshot[]) => {
    startTransition(async () => {
      const result = await restoreEntries(undo)
      if (result.success) {
        toast.success("Undone")
      } else {
        toast.error(result.error ?? "Failed to undo")
      }
    })
  }, [])

  /**
   * Move or copy `source` onto `target`, replacing what was there, then offer
   * Undo. Shared by drag-and-drop, Ctrl+X/C/V and the drawer.
   */
  const runTransfer = useCallback(
    (
      source: string,
      target: string,
      mode: TransferMode,
      onSuccess?: () => void
    ) => {
      if (source === target) return
      setPendingDays([source, target])
      startTransition(async () => {
        const action = mode === "move" ? moveEntry : copyEntry
        const result = await action(target, source)
        if (!result.success || !result.data) {
          toast.error(result.error ?? `Failed to ${mode} entry`)
          return
        }
        onSuccess?.()
        const { undo } = result.data
        toast.success(
          `${mode === "move" ? "Moved" : "Copied"} ${formatDayShort(source)} → ${formatDayShort(target)}`,
          {
            action: { label: "Undo", onClick: () => undoTransfer(undo) },
            duration: 8000,
          }
        )
        if (target.startsWith(monthPrefix)) {
          if (flashTimerRef.current) clearTimeout(flashTimerRef.current)
          setFlashDay(target)
          flashTimerRef.current = setTimeout(() => setFlashDay(null), 900)
        } else {
          const [ty, tm] = target.split("-").map(Number)
          router.push(`/calendar/${ty}/${tm}?day=${target}`)
        }
      })
    },
    [monthPrefix, router, undoTransfer]
  )

  useEffect(
    () => () => {
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current)
    },
    []
  )

  const putOnClipboard = useCallback(
    (day: string, mode: "copy" | "cut") => {
      const entry = entryByDay.get(day)
      if (!entry || !hasActualEntry(entry)) {
        toast.error(`Nothing to ${mode} on ${formatDayShort(day)}`)
        return
      }
      if (mode === "cut" && entry.type === "holiday") {
        toast.error("Public holidays stay on their date. Copy it instead.")
        return
      }
      localStorage.setItem(CLIPBOARD_DAY_KEY, day)
      localStorage.setItem(CLIPBOARD_MODE_KEY, mode)
      toast.info(
        mode === "cut"
          ? `Cut ${formatDayShort(day)}: paste on another day to move it`
          : `Copied ${formatDayShort(day)}`,
        { duration: 2500 }
      )
    },
    [entryByDay]
  )

  const handlePaste = useCallback(
    (targetDay: string) => {
      const sourceDay = localStorage.getItem(CLIPBOARD_DAY_KEY)
      const isCut = localStorage.getItem(CLIPBOARD_MODE_KEY) === "cut"
      if (!sourceDay) {
        toast.error(
          "Nothing to paste. Copy (Ctrl+C) or cut (Ctrl+X) a day first"
        )
        return
      }
      if (sourceDay === targetDay) {
        toast.error("Pick a different day to paste onto")
        return
      }
      runTransfer(sourceDay, targetDay, isCut ? "move" : "copy", () => {
        // A cut entry has left its day: it can only be pasted once
        if (isCut) {
          localStorage.removeItem(CLIPBOARD_DAY_KEY)
          localStorage.removeItem(CLIPBOARD_MODE_KEY)
        }
      })
    },
    [runTransfer]
  )

  // Native drag doesn't reliably scroll the window past the sticky header,
  // so nudge it while the cursor sits near the top or bottom edge.
  const isDragging = drag !== null
  useEffect(() => {
    if (!isDragging) return
    let velocity = 0
    let frame = 0
    const headerBottom =
      document.querySelector("header")?.getBoundingClientRect().bottom ?? 0

    function onDragOver(e: DragEvent) {
      const fromTop = e.clientY - headerBottom
      const fromBottom = window.innerHeight - e.clientY
      if (fromTop < AUTOSCROLL_ZONE) {
        velocity = -Math.ceil((1 - Math.max(fromTop, 0) / AUTOSCROLL_ZONE) * 14)
      } else if (fromBottom < AUTOSCROLL_ZONE) {
        velocity = Math.ceil(
          (1 - Math.max(fromBottom, 0) / AUTOSCROLL_ZONE) * 14
        )
      } else {
        velocity = 0
      }
    }
    function tick() {
      if (velocity !== 0) window.scrollBy(0, velocity)
      frame = requestAnimationFrame(tick)
    }
    window.addEventListener("dragover", onDragOver)
    frame = requestAnimationFrame(tick)
    return () => {
      window.removeEventListener("dragover", onDragOver)
      cancelAnimationFrame(frame)
    }
  }, [isDragging])

  const handleDragStart = useCallback(
    (e: React.DragEvent<HTMLTableRowElement>, day: string) => {
      const entry = entryByDay.get(day)
      if (!entry || !canMove(entry) || isPending) {
        e.preventDefault()
        return
      }
      e.dataTransfer.effectAllowed = "copyMove"
      e.dataTransfer.setData(DRAG_MIME, day)
      e.dataTransfer.setData("text/plain", day)
      setDragPreview(e, entry)
      setDrag({ source: day, target: null, mode: "move" })
    },
    [entryByDay, isPending]
  )

  const handleDragOver = useCallback(
    (e: React.DragEvent<HTMLTableRowElement>, day: string) => {
      // Only our own rows are droppable; files or text dragged in are ignored
      if (!drag) return
      if (day === drag.source) {
        if (drag.target !== null) setDrag({ ...drag, target: null })
        return
      }
      e.preventDefault()
      const mode: TransferMode = isCopyGesture(e) ? "copy" : "move"
      e.dataTransfer.dropEffect = mode
      if (drag.target !== day || drag.mode !== mode) {
        setDrag({ ...drag, target: day, mode })
      }
    },
    [drag]
  )

  const handleDrop = useCallback(
    (e: React.DragEvent<HTMLTableRowElement>, day: string) => {
      e.preventDefault()
      const source = drag?.source ?? e.dataTransfer.getData(DRAG_MIME)
      setDrag(null)
      if (!source || source === day) return
      runTransfer(source, day, isCopyGesture(e) ? "copy" : "move")
    },
    [drag, runTransfer]
  )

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
        toast.success(`Deleted ${formatDayShort(day)}`)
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
      const activeDay = rowDay ?? hoveredDayRef.current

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
        putOnClipboard(activeDay, "copy")
      } else if ((e.ctrlKey || e.metaKey) && e.key === "x") {
        e.preventDefault()
        putOnClipboard(activeDay, "cut")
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
    selectedDay,
    entries,
    visibleEntries,
    putOnClipboard,
    handlePaste,
    handleDelete,
  ])

  // Stable row handlers: each takes the day, so memoized rows skip re-rendering
  const handleRowLeave = useCallback(
    (_day: string, row: HTMLTableRowElement) => {
      // Keep the keyboard-focused row active when the mouse leaves
      if (!row.contains(document.activeElement)) setHoveredDay(null)
    },
    []
  )
  const handleRowFocus = useCallback((day: string) => {
    setHoveredDay(day)
    setFocusDay(day)
  }, [])
  const handleDragEnd = useCallback(() => setDrag(null), [])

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
        onDragLeave={(e) => {
          // Left the table entirely: nothing would happen on release
          if (
            drag?.target &&
            !e.currentTarget.contains(e.relatedTarget as Node | null)
          ) {
            setDrag({ ...drag, target: null })
          }
        }}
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
                onHover={setHoveredDay}
                onLeave={handleRowLeave}
                onFocusDay={handleRowFocus}
                onSelect={setSelectedDay}
                isDraggable={!isPending && canMove(entry)}
                isDragSource={drag?.source === entry.day}
                dropMode={drag?.target === entry.day ? drag.mode : null}
                dropReplaces={
                  drag?.target === entry.day && hasActualEntry(entry)
                    ? entry.type
                    : null
                }
                isBusy={isPending && pendingDays.includes(entry.day)}
                isFlashing={flashDay === entry.day}
                onDragStart={handleDragStart}
                onDragOver={handleDragOver}
                onDrop={handleDrop}
                onDragEnd={handleDragEnd}
              />
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Interaction hint: switches to drag guidance while a day is held */}
      <p className="mt-1.5 hidden text-right text-xs text-pretty text-muted-foreground sm:block">
        {drag
          ? `Drop on a day to move it · hold ${copyKey} to copy · Esc cancels`
          : `Drag a day to move it, ${copyKey}-drag to copy · ${isMac ? "⌘X/C/V" : "Ctrl+X/C/V"} cut, copy, paste · Del remove · Enter open · ? all shortcuts`}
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
        onTransfer={(source, target, mode) => {
          setSelectedDay(null)
          drawerDirtyRef.current = false
          runTransfer(source, target, mode)
        }}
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
              <strong className="whitespace-nowrap">
                {deleteTarget && formatDayShort(deleteTarget)}
              </strong>{" "}
              and all its time logs. This cannot be undone.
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
