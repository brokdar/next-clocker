import { NextRequest, NextResponse } from "next/server"
import { CalendarRepository } from "@/lib/db/repository"
import { isWorkDay } from "@/lib/services/display"

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const startDate = searchParams.get("start_date")
  const endDate = searchParams.get("end_date")

  if (!startDate || !endDate) {
    return NextResponse.json(
      { error: "start_date and end_date required" },
      { status: 400 }
    )
  }

  // Validate date format
  const dateRegex = /^\d{4}-\d{2}-\d{2}$/
  if (!dateRegex.test(startDate) || !dateRegex.test(endDate)) {
    return NextResponse.json(
      { error: "Invalid date format" },
      { status: 400 }
    )
  }

  if (startDate > endDate) {
    return NextResponse.json(
      { error: "start_date must be <= end_date" },
      { status: 400 }
    )
  }

  const repo = new CalendarRepository()

  const existingEntries = new Set<string>()
  // Get entries for each month in the range
  const start = new Date(startDate + "T00:00:00")
  const end = new Date(endDate + "T00:00:00")

  const startYear = start.getFullYear()
  const startMonth = start.getMonth() + 1
  const endYear = end.getFullYear()
  const endMonth = end.getMonth() + 1

  for (let y = startYear; y <= endYear; y++) {
    const mStart = y === startYear ? startMonth : 1
    const mEnd = y === endYear ? endMonth : 12
    for (let m = mStart; m <= mEnd; m++) {
      const entries = repo.getByMonth(y, m)
      for (const e of entries) {
        existingEntries.add(e.day)
      }
    }
  }

  // Iterate dates in range and collect available workdays
  const availableDates: string[] = []
  const current = new Date(startDate + "T00:00:00")
  const endD = new Date(endDate + "T00:00:00")

  while (current <= endD) {
    const iso = current.toISOString().split("T")[0]
    if (isWorkDay(iso) && !existingEntries.has(iso)) {
      availableDates.push(iso)
    }
    current.setDate(current.getDate() + 1)
  }

  return NextResponse.json({
    availableDates,
    availableCount: availableDates.length,
  })
}
