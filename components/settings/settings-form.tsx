"use client"

import { useState, useRef, useEffect, useCallback, useTransition } from "react"
import { Check } from "lucide-react"
import { toast } from "sonner"
import { updateSettings, reloadHolidays } from "@/lib/actions/settings"
import type { AppSettings } from "@/lib/types"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { WorkHoursSection } from "@/components/settings/work-hours-section"
import { BreakRulesSection } from "@/components/settings/break-rules-section"
import { RestDefaultsSection } from "@/components/settings/rest-defaults-section"
import { HolidaysSection } from "@/components/settings/holidays-section"
import { BackupSection } from "@/components/settings/backup-section"
import { cn } from "@/lib/utils"

type SaveStatus = "idle" | "saving" | "saved" | "error"

interface SettingsFormProps {
  initialSettings: AppSettings
}

export function SettingsForm({ initialSettings }: SettingsFormProps) {
  const [settings, setSettings] = useState<AppSettings>(initialSettings)
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle")
  const [isPendingHolidays, startHolidaysTransition] = useTransition()
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(null)
  const settingsRef = useRef(settings)
  settingsRef.current = settings

  const save = useCallback(async () => {
    setSaveStatus("saving")
    const result = await updateSettings(settingsRef.current)
    if (result.success) {
      setSaveStatus("saved")
      setTimeout(() => setSaveStatus("idle"), 2000)
    } else {
      setSaveStatus("error")
      toast.error(result.error ?? "Failed to save settings")
      setTimeout(() => setSaveStatus("idle"), 3000)
    }
  }, [])

  const isFirstRender = useRef(true)
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false
      return
    }
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(save, 500)
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [settings, save])

  function handleNumberChange(
    key: keyof Omit<AppSettings, "holidayState">,
    value: number
  ) {
    setSettings((prev) => ({ ...prev, [key]: value }))
  }

  function handleStateChange(value: string) {
    setSettings((prev) => ({ ...prev, holidayState: value }))
  }

  function handleReloadHolidays(year: number) {
    startHolidaysTransition(async () => {
      // Flush any pending debounce before reload
      if (debounceRef.current) clearTimeout(debounceRef.current)
      await updateSettings(settingsRef.current)
      const result = await reloadHolidays(year)
      if (result.success) {
        toast.success(`Loaded ${result.data ?? 0} holiday(s) for ${year}`)
      } else {
        toast.error(result.error ?? "Failed to reload holidays")
      }
    })
  }

  return (
    <div className="space-y-6">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="font-heading text-base font-semibold tracking-tight">
            Compliance rules
          </h2>
          <SaveIndicator status={saveStatus} />
        </div>
        <WorkHoursSection settings={settings} onChange={handleNumberChange} />
        <BreakRulesSection settings={settings} onChange={handleNumberChange} />
        <RestDefaultsSection
          settings={settings}
          onChange={handleNumberChange}
        />
      </div>

      <Tabs defaultValue="holidays" className="space-y-2">
        <h2 className="sr-only">Holidays and data</h2>
        <TabsList>
          <TabsTrigger value="holidays">Holidays</TabsTrigger>
          <TabsTrigger value="data">Data</TabsTrigger>
        </TabsList>

        <TabsContent value="holidays">
          <HolidaysSection
            holidayState={settings.holidayState}
            onStateChange={handleStateChange}
            onReloadHolidays={handleReloadHolidays}
            isPending={isPendingHolidays}
          />
        </TabsContent>

        <TabsContent value="data">
          <BackupSection />
        </TabsContent>
      </Tabs>
    </div>
  )
}

function SaveIndicator({ status }: { status: SaveStatus }) {
  // The live region stays mounted so screen readers announce status changes
  return (
    <span role="status" aria-live="polite" className="min-h-4">
      {status !== "idle" && <SaveStatusText status={status} />}
    </span>
  )
}

function SaveStatusText({ status }: { status: Exclude<SaveStatus, "idle"> }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-xs font-medium transition-opacity",
        status === "saving" && "text-muted-foreground",
        status === "saved" && "text-success",
        status === "error" && "text-error"
      )}
    >
      {status === "saving" && "Saving..."}
      {status === "saved" && (
        <>
          <Check className="size-3" aria-hidden="true" />
          Saved
        </>
      )}
      {status === "error" && "Failed to save"}
    </span>
  )
}
