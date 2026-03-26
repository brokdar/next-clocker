import { NextRequest, NextResponse } from "next/server"
import { CalendarRepository } from "@/lib/db/repository"
import { dateParamSchema } from "@/lib/schemas"

type RouteParams = { params: Promise<{ date: string }> }

export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const { date: targetDate } = await params
    const targetParsed = dateParamSchema.safeParse({ date: targetDate })
    if (!targetParsed.success) {
      return NextResponse.json(
        { error: "Invalid target date" },
        { status: 400 }
      )
    }

    const sourceDate = request.nextUrl.searchParams.get("source_date")
    if (!sourceDate) {
      return NextResponse.json(
        { error: "source_date query parameter required" },
        { status: 400 }
      )
    }

    const sourceParsed = dateParamSchema.safeParse({ date: sourceDate })
    if (!sourceParsed.success) {
      return NextResponse.json(
        { error: "Invalid source date format" },
        { status: 400 }
      )
    }

    const repo = new CalendarRepository()
    const sourceEntry = repo.getByDate(sourceParsed.data.date)

    if (!sourceEntry) {
      return NextResponse.json(
        { error: "Source entry not found" },
        { status: 404 }
      )
    }

    const saved = repo.save({
      day: targetParsed.data.date,
      type: sourceEntry.type,
      logs: sourceEntry.logs.map((log) => ({
        type: log.type,
        start: log.start,
        end: log.end,
        pause: log.pause,
        countsAsWork: log.countsAsWork,
      })),
    })

    return NextResponse.json(saved, { status: 201 })
  } catch {
    return NextResponse.json(
      { error: "Failed to copy entry" },
      { status: 500 }
    )
  }
}
