"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  BarChart3,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Download,
  Settings,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { ThemeToggle } from "@/components/theme-toggle"
import { KeyboardShortcutHelp } from "@/components/keyboard-shortcut-help"

const MONTH_NAMES = [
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

function CalendarNav({ year, month }: { year: number; month: number }) {
  const prev =
    month === 1 ? `/calendar/${year - 1}/12` : `/calendar/${year}/${month - 1}`
  const next =
    month === 12 ? `/calendar/${year + 1}/1` : `/calendar/${year}/${month + 1}`

  return (
    <div className="flex items-center gap-1">
      <Button
        variant="ghost"
        size="icon-sm"
        asChild
        aria-label="Previous month"
      >
        <Link href={prev}>
          <ChevronLeft className="size-4" />
        </Link>
      </Button>
      <h1 className="min-w-[180px] px-2 text-center font-heading text-xl font-semibold tracking-tight">
        {MONTH_NAMES[month - 1]} {year}
      </h1>
      <Button variant="ghost" size="icon-sm" asChild aria-label="Next month">
        <Link href={next}>
          <ChevronRight className="size-4" />
        </Link>
      </Button>
    </div>
  )
}

function StatisticsNav({ year }: { year: number }) {
  return (
    <div className="flex items-center gap-1">
      <Button variant="ghost" size="icon-sm" asChild aria-label="Previous year">
        <Link href={`/statistics/${year - 1}`}>
          <ChevronLeft className="size-4" />
        </Link>
      </Button>
      <h1 className="min-w-[80px] px-2 text-center font-heading text-xl font-semibold tracking-tight">
        {year}
      </h1>
      <Button variant="ghost" size="icon-sm" asChild aria-label="Next year">
        <Link href={`/statistics/${year + 1}`}>
          <ChevronRight className="size-4" />
        </Link>
      </Button>
    </div>
  )
}

function PageTitle({ title }: { title: string }) {
  return (
    <h1 className="font-heading text-xl font-semibold tracking-tight">
      {title}
    </h1>
  )
}

function parseCalendarPath(pathname: string) {
  const match = pathname.match(/^\/calendar\/(\d+)\/(\d+)/)
  if (!match) return null
  return { year: parseInt(match[1], 10), month: parseInt(match[2], 10) }
}

function parseStatisticsPath(pathname: string) {
  const match = pathname.match(/^\/statistics\/(\d+)/)
  if (!match) return null
  return { year: parseInt(match[1], 10) }
}

export function AppHeader() {
  const pathname = usePathname()

  const calendarParams = parseCalendarPath(pathname)
  const statisticsParams = parseStatisticsPath(pathname)
  const isSettings = pathname === "/settings"
  const isCalendar = pathname.startsWith("/calendar")
  const isStatistics = pathname.startsWith("/statistics")

  // Determine center content
  let center: React.ReactNode
  if (calendarParams) {
    center = (
      <CalendarNav year={calendarParams.year} month={calendarParams.month} />
    )
  } else if (statisticsParams) {
    center = <StatisticsNav year={statisticsParams.year} />
  } else if (isSettings) {
    center = <PageTitle title="Settings" />
  } else {
    center = <PageTitle title="Clocker" />
  }

  // Right-side nav: show icons for pages you're NOT on
  const todayDate = new Date()
  const todayStr = `${todayDate.getFullYear()}-${String(todayDate.getMonth() + 1).padStart(2, "0")}-${String(todayDate.getDate()).padStart(2, "0")}`
  const todayLink = `/calendar/${todayDate.getFullYear()}/${todayDate.getMonth() + 1}?day=${todayStr}`

  return (
    <header className="sticky top-0 z-30 border-b border-border/50 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
        {/* Left: Logo */}
        <div className="flex min-w-[120px] items-center gap-2">
          <Link
            href="/calendar"
            className="font-heading text-base font-semibold tracking-tight text-foreground transition-colors hover:text-primary"
          >
            Clocker
          </Link>
        </div>

        {/* Center: Contextual navigation */}
        <div className="flex items-center">{center}</div>

        {/* Right: Global actions */}
        <div className="flex min-w-[120px] items-center justify-end gap-1">
          {calendarParams && (
            <Button
              variant="ghost"
              size="icon-sm"
              asChild
              aria-label="Download monthly report"
            >
              <a
                href={`/api/reports/monthly/${calendarParams.year}/${calendarParams.month}`}
                download
              >
                <Download className="size-4" />
              </a>
            </Button>
          )}
          {statisticsParams && (
            <Button
              variant="ghost"
              size="icon-sm"
              asChild
              aria-label="Download yearly report"
            >
              <a href={`/api/reports/yearly/${statisticsParams.year}`} download>
                <Download className="size-4" />
              </a>
            </Button>
          )}
          {isCalendar && (
            <Button variant="ghost" size="sm" asChild className="text-xs">
              <Link href={todayLink}>
                <CalendarDays className="mr-1 size-3.5" />
                Today
              </Link>
            </Button>
          )}
          {!isCalendar && (
            <Button
              variant="ghost"
              size="icon-sm"
              asChild
              aria-label="Calendar"
            >
              <Link href="/calendar">
                <CalendarDays className="size-4" />
              </Link>
            </Button>
          )}
          {!isStatistics && (
            <Button
              variant="ghost"
              size="icon-sm"
              asChild
              aria-label="Statistics"
            >
              <Link
                href={
                  calendarParams
                    ? `/statistics/${calendarParams.year}`
                    : `/statistics/${new Date().getFullYear()}`
                }
              >
                <BarChart3 className="size-4" />
              </Link>
            </Button>
          )}
          {!isSettings && (
            <Button
              variant="ghost"
              size="icon-sm"
              asChild
              aria-label="Settings"
            >
              <Link href="/settings">
                <Settings className="size-4" />
              </Link>
            </Button>
          )}
          <ThemeToggle />
          <KeyboardShortcutHelp />
        </div>
      </div>
    </header>
  )
}
