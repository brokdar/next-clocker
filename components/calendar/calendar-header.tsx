import Link from "next/link"
import { BarChart3, ChevronLeft, ChevronRight, Settings } from "lucide-react"
import { monthName } from "@/lib/services/display"
import { Button } from "@/components/ui/button"

interface CalendarHeaderProps {
  year: number
  month: number
}

function prevMonthLink(year: number, month: number): string {
  if (month === 1) return `/calendar/${year - 1}/12`
  return `/calendar/${year}/${month - 1}`
}

function nextMonthLink(year: number, month: number): string {
  if (month === 12) return `/calendar/${year + 1}/1`
  return `/calendar/${year}/${month + 1}`
}

export function CalendarHeader({ year, month }: CalendarHeaderProps) {
  return (
    <header className="flex items-center justify-between py-1">
      {/* Left nav */}
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="icon" asChild aria-label="Previous month">
          <Link href={prevMonthLink(year, month)}>
            <ChevronLeft className="size-4" />
          </Link>
        </Button>
        <Button variant="ghost" size="icon" asChild aria-label="Next month">
          <Link href={nextMonthLink(year, month)}>
            <ChevronRight className="size-4" />
          </Link>
        </Button>
      </div>

      {/* Month title */}
      <h1 className="font-heading text-xl font-medium tracking-tight">
        {monthName(year, month)}
      </h1>

      {/* Right actions */}
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="icon" asChild aria-label="Statistics">
          <Link href={`/statistics/${year}`}>
            <BarChart3 className="size-4" />
          </Link>
        </Button>
        <Button variant="ghost" size="icon" asChild aria-label="Settings">
          <Link href="/settings">
            <Settings className="size-4" />
          </Link>
        </Button>
      </div>
    </header>
  )
}
