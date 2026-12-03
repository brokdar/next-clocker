import { NextRequest, NextResponse } from "next/server"
import { CalendarRepository } from "@/lib/db/repository"
import { vacationRangeSchema } from "@/lib/schemas"
import { daysInRange, isWorkDay } from "@/lib/services/display"
import { readJsonObject } from "@/lib/http"

export async function POST(request: NextRequest) {
  try {
    const json = await readJsonObject(request)
    if (!json.ok) return json.response
    const parsed = vacationRangeSchema.safeParse(json.body)

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0].message },
        { status: 400 }
      )
    }

    const repo = new CalendarRepository()
    // Collect all workdays in range
    const datesToCheck = daysInRange(
      parsed.data.startDate,
      parsed.data.endDate
    ).filter(isWorkDay)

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
