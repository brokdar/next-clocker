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
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-2xl px-4 py-6 space-y-6">
        <header className="space-y-1">
          <h1 className="font-heading text-xl font-medium tracking-tight">Settings</h1>
          <p className="text-sm text-muted-foreground">
            Configure compliance rules, holidays, and manage your data.
          </p>
        </header>

        <SettingsForm initialSettings={settings} />
      </div>
    </div>
  )
}
