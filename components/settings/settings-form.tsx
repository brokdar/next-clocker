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
  // Latest settings for the debounced save and unmount flush. Kept in sync
  // after render (refs must not be written during render).
  const settingsRef = useRef(settings)
  useEffect(() => {
    settingsRef.current = settings
  }, [settings])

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

  // True while an edit waits out the debounce and hasn't been sent yet
  const pendingRef = useRef(false)
  // Set by the change handlers: only a user edit schedules a save. (Every
  // save revalidates the page and hands down a fresh initialSettings object,
  // so comparing against the prop would save in an endless loop.)
  const editedRef = useRef(false)

  useEffect(() => {
    if (!editedRef.current) return
    editedRef.current = false
    pendingRef.current = true
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      pendingRef.current = false
      save()
    }, 500)
  }, [settings, save])

  // Don't drop the last edit: send it right away when the form unmounts
  // (navigating within the app), and ask before the tab closes or reloads.
  // A tab closed straight through the prompt can still cancel the request.
  useEffect(() => {
    function flush() {
      if (!pendingRef.current) return
      pendingRef.current = false
      if (debounceRef.current) clearTimeout(debounceRef.current)
      updateSettings(settingsRef.current).then(
        (result) => {
          if (!result.success) {
            toast.error(
              result.error ?? "Your last settings change wasn't saved"
            )
          }
        },
        () => toast.error("Your last settings change wasn't saved")
      )
    }
    function onBeforeUnload(e: BeforeUnloadEvent) {
      if (!pendingRef.current) return
      flush()
      // The browser's "Leave site?" prompt gives the save time to land
      e.preventDefault()
    }
    window.addEventListener("beforeunload", onBeforeUnload)
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload)
      flush()
    }
  }, [])

  function handleNumberChange(
    key: keyof Omit<AppSettings, "holidayState">,
    value: number
  ) {
    editedRef.current = true
    setSettings((prev) => ({ ...prev, [key]: value }))
  }

  function handleStateChange(value: string) {
    editedRef.current = true
    setSettings((prev) => ({ ...prev, holidayState: value }))
  }

  function handleReloadHolidays(year: number) {
    startHolidaysTransition(async () => {
      // Flush any pending debounce before reload
      if (debounceRef.current) clearTimeout(debounceRef.current)
      pendingRef.current = false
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
