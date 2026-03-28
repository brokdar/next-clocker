import Link from "next/link"
import { BarChart3, CalendarDays, ChevronLeft, ChevronRight, Settings } from "lucide-react"
import { monthName } from "@/lib/services/display"
import { Button } from "@/components/ui/button"

interface CalendarHeaderProps {
  year: number
  month: number
  today: string
}

function prevMonthLink(year: number, month: number): string {
  if (month === 1) return `/calendar/${year - 1}/12`
  return `/calendar/${year}/${month - 1}`
}

function nextMonthLink(year: number, month: number): string {
  if (month === 12) return `/calendar/${year + 1}/1`
  return `/calendar/${year}/${month + 1}`
}

function todayLink(): string {
  const now = new Date()
  return `/calendar/${now.getFullYear()}/${now.getMonth() + 1}`
}

export function CalendarHeader({ year, month }: CalendarHeaderProps) {
  return (
    <header className="sticky top-0 z-30 -mx-4 px-4 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80 border-b border-border/50">
      <div className="flex items-center justify-between h-14">
        {/* Left: Logo */}
        <div className="flex items-center gap-2 min-w-[120px]">
          <Link
            href="/calendar"
            className="font-heading text-base font-semibold tracking-tight text-foreground hover:text-primary transition-colors"
          >
            Clocker
          </Link>
        </div>

        {/* Center: Month navigation */}
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon-sm" asChild aria-label="Previous month">
            <Link href={prevMonthLink(year, month)}>
              <ChevronLeft className="size-4" />
            </Link>
          </Button>
          <h1 className="font-heading text-xl font-semibold tracking-tight px-2 min-w-[180px] text-center">
            {monthName(year, month)}
          </h1>
          <Button variant="ghost" size="icon-sm" asChild aria-label="Next month">
            <Link href={nextMonthLink(year, month)}>
              <ChevronRight className="size-4" />
            </Link>
          </Button>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-1 min-w-[120px] justify-end">
          <Button variant="ghost" size="sm" asChild className="text-xs">
            <Link href={todayLink()}>
              <CalendarDays className="size-3.5 mr-1" />
              Today
            </Link>
          </Button>
          <Button variant="ghost" size="icon-sm" asChild aria-label="Statistics">
            <Link href={`/statistics/${year}`}>
              <BarChart3 className="size-4" />
            </Link>
          </Button>
          <Button variant="ghost" size="icon-sm" asChild aria-label="Settings">
            <Link href="/settings">
              <Settings className="size-4" />
            </Link>
          </Button>
        </div>
      </div>
    </header>
  )
}
