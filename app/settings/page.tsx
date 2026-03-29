import type { Metadata } from "next"
import { getSettings } from "@/lib/actions/settings"
import { DEFAULT_SETTINGS } from "@/lib/types"
import { SettingsForm } from "@/components/settings/settings-form"

export const metadata: Metadata = { title: "Settings — Clocker" }

export const dynamic = "force-dynamic"

export default async function SettingsPage() {
  const result = await getSettings()
  const settings = result.data ?? DEFAULT_SETTINGS

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <header className="space-y-1">
        <p className="text-sm text-muted-foreground">
          Configure work-time compliance rules, public holidays, and manage your
          data.
        </p>
      </header>

      <SettingsForm initialSettings={settings} />
    </div>
  )
}
