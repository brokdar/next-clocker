import { NextRequest, NextResponse } from "next/server"
import { CalendarRepository } from "@/lib/db/repository"
import { vacationRangeSchema } from "@/lib/schemas"
import { isWorkDay } from "@/lib/services/display"

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const parsed = vacationRangeSchema.safeParse(body)

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0].message },
        { status: 400 }
      )
    }

    const repo = new CalendarRepository()
    const start = new Date(parsed.data.startDate + "T00:00:00")
    const end = new Date(parsed.data.endDate + "T00:00:00")

    // Collect all workdays in range
    const datesToCheck: string[] = []
    const current = new Date(start)
    while (current <= end) {
      const dayStr = current.toISOString().split("T")[0]
      if (isWorkDay(dayStr)) {
        datesToCheck.push(dayStr)
      }
      current.setDate(current.getDate() + 1)
    }

    // Filter out dates that already have entries
    const existingDates = new Set<string>()
    for (const day of datesToCheck) {
      const entry = repo.getByDate(day)
      if (entry) {
        existingDates.add(day)
      }
    }

    const availableDates = datesToCheck.filter((d) => !existingDates.has(d))

    // Create vacation entries
    for (const day of availableDates) {
      repo.save({ day, type: "vacation", logs: [] })
    }

    return NextResponse.json(
      { created: availableDates.length, dates: availableDates },
      { status: 201 }
    )
  } catch {
    return NextResponse.json(
      { error: "Failed to create vacation entries" },
      { status: 500 }
    )
  }
}
