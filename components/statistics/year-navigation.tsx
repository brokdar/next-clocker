import Link from "next/link"
import { ChevronLeft, ChevronRight, CalendarRange } from "lucide-react"
import { Button } from "@/components/ui/button"

interface YearNavigationProps {
  year: number
}

export function YearNavigation({ year }: YearNavigationProps) {
  return (
    <header className="flex items-center justify-between py-1">
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="icon" asChild aria-label="Previous year">
          <Link href={`/statistics/${year - 1}`}>
            <ChevronLeft className="size-4" />
          </Link>
        </Button>
        <Button variant="ghost" size="icon" asChild aria-label="View calendar">
          <Link href={`/calendar/${year}/1`} aria-label="Go to calendar">
            <CalendarRange className="size-4" />
          </Link>
        </Button>
      </div>

      <h1 className="font-heading text-xl font-medium tracking-tight">
        {year}
      </h1>

      <div className="flex items-center gap-1">
        <Button variant="ghost" size="icon" asChild aria-label="Next year">
          <Link href={`/statistics/${year + 1}`}>
            <ChevronRight className="size-4" />
          </Link>
        </Button>
      </div>
    </header>
  )
}
