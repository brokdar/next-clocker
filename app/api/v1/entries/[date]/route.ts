import { NextRequest, NextResponse } from "next/server"
import { CalendarRepository } from "@/lib/db/repository"
import { dateParamSchema, entryCreateSchema } from "@/lib/schemas"
import { validateTimeLogs } from "@/lib/services/time-logger"
import { readJsonObject } from "@/lib/http"

type RouteParams = { params: Promise<{ date: string }> }

function validateDate(date: string) {
  return dateParamSchema.safeParse({ date })
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const { date } = await params
    const parsed = validateDate(date)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0].message },
        { status: 400 }
      )
    }

    const repo = new CalendarRepository()
    const entry = repo.getByDate(parsed.data.date)

    if (!entry) {
      return NextResponse.json({ error: "Entry not found" }, { status: 404 })
    }

    return NextResponse.json(entry)
  } catch {
    return NextResponse.json(
      { error: "Failed to fetch entry" },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const { date } = await params
    const dateResult = validateDate(date)
    if (!dateResult.success) {
      return NextResponse.json(
        { error: dateResult.error.issues[0].message },
        { status: 400 }
      )
    }

    const json = await readJsonObject(request)
    if (!json.ok) return json.response
    const { body } = json
    const parsed = entryCreateSchema.safeParse({
      day: date,
      type: body.type,
      logs: body.logs ?? [],
      note: body.note ?? null,
      acknowledgedViolations: body.acknowledgedViolations ?? null,
    })

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0].message },
        { status: 400 }
      )
    }

    const logError = validateTimeLogs(parsed.data.logs)
    if (logError) {
      return NextResponse.json({ error: logError }, { status: 400 })
    }

    const repo = new CalendarRepository()
    const saved = repo.save(parsed.data)
    return NextResponse.json(saved, { status: 201 })
  } catch {
    return NextResponse.json(
      { error: "Failed to create entry" },
      { status: 500 }
    )
  }
}

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const { date } = await params
    const dateResult = validateDate(date)
    if (!dateResult.success) {
      return NextResponse.json(
        { error: dateResult.error.issues[0].message },
        { status: 400 }
      )
    }

    const json = await readJsonObject(request)
    if (!json.ok) return json.response
    const { body } = json
    const parsed = entryCreateSchema.safeParse({
      day: date,
      type: body.type,
      logs: body.logs ?? [],
      note: body.note ?? null,
      acknowledgedViolations: body.acknowledgedViolations ?? null,
    })

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0].message },
        { status: 400 }
      )
    }

    const logError = validateTimeLogs(parsed.data.logs)
    if (logError) {
      return NextResponse.json({ error: logError }, { status: 400 })
    }

    const repo = new CalendarRepository()
    const saved = repo.save(parsed.data)
    return NextResponse.json(saved)
  } catch {
    return NextResponse.json(
      { error: "Failed to update entry" },
      { status: 500 }
    )
  }
}

export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const { date } = await params
    const parsed = validateDate(date)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0].message },
        { status: 400 }
      )
    }

    const repo = new CalendarRepository()
    const deleted = repo.deleteEntry(parsed.data.date)

    if (!deleted) {
      return NextResponse.json({ error: "Entry not found" }, { status: 404 })
    }

    return new NextResponse(null, { status: 204 })
  } catch {
    return NextResponse.json(
      { error: "Failed to delete entry" },
      { status: 500 }
    )
  }
}
