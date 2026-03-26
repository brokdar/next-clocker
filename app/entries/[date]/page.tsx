import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { CalendarRepository } from "@/lib/db/repository"
import { StatisticsService } from "@/lib/services/statistics"
import { getSettings } from "@/lib/actions/settings"
import { EntryForm } from "@/components/entries/entry-form"
import type { ComplianceViolation, CalendarEntryData } from "@/lib/types"

export async function generateMetadata({ params }: { params: Promise<{ date: string }> }): Promise<Metadata> {
  const { date } = await params
  return { title: `Entry ${date} — Clocker` }
}

interface Props {
  params: Promise<{ date: string }>
  searchParams: Promise<{ return_to?: string }>
}

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/

function getPreviousDay(date: string): string {
  const d = new Date(date + "T00:00:00")
  d.setDate(d.getDate() - 1)
  return d.toISOString().split("T")[0]
}

export default async function EntryPage({ params, searchParams }: Props) {
  const { date } = await params
  const { return_to } = await searchParams

  if (!DATE_REGEX.test(date)) {
    notFound()
  }

  const repo = new CalendarRepository()
  const entry = repo.getByDate(date)
  const returnTo = return_to ?? "/calendar"

  let complianceViolations: ComplianceViolation[] = []

  if (entry) {
    const settingsResult = await getSettings()
    if (settingsResult.success && settingsResult.data) {
      const statsService = new StatisticsService(settingsResult.data)
      const previousDate = getPreviousDay(date)
      const previousEntry: CalendarEntryData | null = repo.getByDate(previousDate)
      complianceViolations = statsService.complianceCheck(entry, previousEntry)
    }
  }

  return (
    <EntryForm
      date={date}
      initialEntry={entry}
      complianceViolations={complianceViolations}
      returnTo={returnTo}
    />
  )
}
