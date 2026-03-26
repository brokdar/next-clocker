import { NextRequest, NextResponse } from "next/server"
import { CalendarRepository } from "@/lib/db/repository"
import { StatisticsService } from "@/lib/services/statistics"
import { yearSchema } from "@/lib/schemas"
import { DEFAULT_SETTINGS } from "@/lib/types"
import type { AppSettings, StatisticsConfig } from "@/lib/types"

const NUMERIC_SETTING_KEYS: (keyof StatisticsConfig)[] = [
  "standardWorkMinutes",
  "maxWorkMinutes",
  "minBreakThreshold",
  "minBreakDuration",
  "maxBreakThreshold",
  "maxBreakDuration",
  "minRestPeriod",
]

function loadConfig(repo: CalendarRepository): StatisticsConfig {
  const raw = repo.getSettings()
  const config: AppSettings = { ...DEFAULT_SETTINGS }

  for (const key of NUMERIC_SETTING_KEYS) {
    if (key in raw) {
      config[key] = parseInt(raw[key], 10) as never
    }
  }

  return config
}

export async function GET(request: NextRequest) {
  try {
    const parsed = yearSchema.safeParse({
      year: request.nextUrl.searchParams.get("year"),
    })

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0].message },
        { status: 400 }
      )
    }

    const repo = new CalendarRepository()
    const entries = repo.getByYear(parsed.data.year)
    const config = loadConfig(repo)
    const service = new StatisticsService(config)
    const statistics = service.calculateStatistics(entries)

    return NextResponse.json(statistics)
  } catch {
    return NextResponse.json(
      { error: "Failed to calculate statistics" },
      { status: 500 }
    )
  }
}
