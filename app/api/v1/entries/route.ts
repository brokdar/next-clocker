import { NextRequest, NextResponse } from "next/server"
import { CalendarRepository } from "@/lib/db/repository"
import { yearMonthSchema } from "@/lib/schemas"

export async function GET(request: NextRequest) {
  try {
    const parsed = yearMonthSchema.safeParse({
      year: request.nextUrl.searchParams.get("year"),
      month: request.nextUrl.searchParams.get("month"),
    })

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0].message },
        { status: 400 }
      )
    }

    const repo = new CalendarRepository()
    const entries = repo.getByMonth(parsed.data.year, parsed.data.month)
    return NextResponse.json(entries)
  } catch {
    return NextResponse.json(
      { error: "Failed to fetch entries" },
      { status: 500 }
    )
  }
}
