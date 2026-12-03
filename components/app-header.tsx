"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  BarChart3,
  CalendarCheck,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Download,
  Settings,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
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
    <div className="flex items-center sm:gap-1">
      <Button
        variant="ghost"
        size="icon-sm"
        className="max-sm:size-11"
        asChild
        aria-label="Previous month"
      >
        <Link href={prev}>
          <ChevronLeft className="size-4" />
        </Link>
      </Button>
      <h1 className="px-2 text-center font-heading text-lg font-semibold tracking-tight tabular-nums sm:min-w-[180px] sm:text-xl">
        {MONTH_NAMES[month - 1]} {year}
      </h1>
      <Button
        variant="ghost"
        size="icon-sm"
        className="max-sm:size-11"
        asChild
        aria-label="Next month"
      >
        <Link href={next}>
          <ChevronRight className="size-4" />
        </Link>
      </Button>
    </div>
  )
}

function StatisticsNav({ year }: { year: number }) {
  return (
    <div className="flex items-center sm:gap-1">
      <Button
        variant="ghost"
        size="icon-sm"
        className="max-sm:size-11"
        asChild
        aria-label="Previous year"
      >
        <Link href={`/statistics/${year - 1}`}>
          <ChevronLeft className="size-4" />
        </Link>
      </Button>
      <h1 className="px-2 text-center font-heading text-lg font-semibold tracking-tight tabular-nums sm:min-w-[80px] sm:text-xl">
        {year}
      </h1>
      <Button
        variant="ghost"
        size="icon-sm"
        className="max-sm:size-11"
        asChild
        aria-label="Next year"
      >
        <Link href={`/statistics/${year + 1}`}>
          <ChevronRight className="size-4" />
        </Link>
      </Button>
    </div>
  )
}

function PageTitle({ title }: { title: string }) {
  return (
    <h1 className="font-heading text-lg font-semibold tracking-tight sm:text-xl">
      {title}
    </h1>
  )
}

/** A top-level section; the one you're in stays visible, marked current. */
function SectionLink({
  href,
  label,
  current,
  children,
}: {
  href: string
  label: string
  current: boolean
  children: React.ReactNode
}) {
  const pathname = usePathname()
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      className={cn("max-sm:size-11", current && "bg-muted hover:bg-muted")}
      asChild
    >
      <Link
        // The current section links to the page you're on, so the
        // "you are here" button never navigates away (e.g. to another year)
        href={current ? pathname : href}
        aria-label={label}
        aria-current={current ? "page" : undefined}
      >
        {children}
      </Link>
    </Button>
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

  const todayDate = new Date()
  const todayStr = `${todayDate.getFullYear()}-${String(todayDate.getMonth() + 1).padStart(2, "0")}-${String(todayDate.getDate()).padStart(2, "0")}`
  const todayLink = `/calendar/${todayDate.getFullYear()}/${todayDate.getMonth() + 1}?day=${todayStr}`

  return (
    <header className="sticky top-0 z-30 border-b border-border/50 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
      {/* Mobile: logo + actions on row 1, contextual nav on row 2.
          sm+: logo | contextual nav | actions on a single row. */}
      <div className="mx-auto grid max-w-6xl grid-cols-[1fr_auto] items-center gap-x-2 px-4 sm:h-14 sm:grid-cols-[1fr_auto_1fr]">
        {/* Left: Logo */}
        <div className="col-start-1 row-start-1 flex h-12 items-center gap-2 sm:h-auto">
          <Link
            href="/calendar"
            className="font-heading text-base font-semibold tracking-tight text-foreground transition-colors hover:text-link"
          >
            Clocker
          </Link>
        </div>

        {/* Center: Contextual navigation */}
        <div className="col-span-2 col-start-1 row-start-2 flex items-center justify-center pb-2 sm:col-span-1 sm:col-start-2 sm:row-start-1 sm:pb-0">
          {center}
        </div>

        {/* Right: page actions, then the fixed app sections. The sections
            always render in the same order and pin to the right edge, so
            they never shift when the page changes. */}
        <div className="col-start-2 row-start-1 flex items-center justify-end sm:col-start-3 sm:gap-1">
          {calendarParams && (
            <Button
              variant="ghost"
              size="icon-sm"
              className="max-sm:size-11"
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
              className="max-sm:size-11"
              asChild
              aria-label="Download yearly report"
            >
              <a href={`/api/reports/yearly/${statisticsParams.year}`} download>
                <Download className="size-4" />
              </a>
            </Button>
          )}
          {isCalendar && (
            <Button
              variant="ghost"
              size="sm"
              asChild
              className="px-2 text-xs max-sm:size-11"
              aria-label="Go to today"
            >
              <Link href={todayLink}>
                <CalendarCheck className="size-4 sm:size-3.5" />
                <span className="hidden sm:inline">Today</span>
              </Link>
            </Button>
          )}

          <nav aria-label="Sections" className="flex items-center sm:gap-1">
            <SectionLink href="/calendar" label="Calendar" current={isCalendar}>
              <CalendarDays className="size-4" />
            </SectionLink>
            <SectionLink
              href={
                calendarParams
                  ? `/statistics/${calendarParams.year}`
                  : `/statistics/${todayDate.getFullYear()}`
              }
              label="Statistics"
              current={isStatistics}
            >
              <BarChart3 className="size-4" />
            </SectionLink>
            <SectionLink href="/settings" label="Settings" current={isSettings}>
              <Settings className="size-4" />
            </SectionLink>
          </nav>

          <ThemeToggle />
          <KeyboardShortcutHelp />
        </div>
      </div>
    </header>
  )
}
