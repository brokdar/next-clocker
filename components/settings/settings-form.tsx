"use client"

import { useState, useTransition } from "react"
import { toast } from "sonner"
import { updateSettings, reloadHolidays } from "@/lib/actions/settings"
import type { AppSettings } from "@/lib/types"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { BackupSection } from "@/components/settings/backup-section"

const GERMAN_STATES = [
  { code: "BW", name: "Baden-Württemberg" },
  { code: "BY", name: "Bayern" },
  { code: "BE", name: "Berlin" },
  { code: "BB", name: "Brandenburg" },
  { code: "HB", name: "Bremen" },
  { code: "HH", name: "Hamburg" },
  { code: "HE", name: "Hessen" },
  { code: "MV", name: "Mecklenburg-Vorpommern" },
  { code: "NI", name: "Niedersachsen" },
  { code: "NW", name: "Nordrhein-Westfalen" },
  { code: "RP", name: "Rheinland-Pfalz" },
  { code: "SL", name: "Saarland" },
  { code: "SN", name: "Sachsen" },
  { code: "ST", name: "Sachsen-Anhalt" },
  { code: "SH", name: "Schleswig-Holstein" },
  { code: "TH", name: "Thüringen" },
] as const

interface SettingsFormProps {
  initialSettings: AppSettings
}

interface ComplianceField {
  key: keyof Omit<AppSettings, "holidayState">
  label: string
  description: string
}

const COMPLIANCE_FIELDS: ComplianceField[] = [
  {
    key: "standardWorkMinutes",
    label: "Standard Work Hours (minutes)",
    description: "Expected daily work duration. Default: 480 (8h)",
  },
  {
    key: "maxWorkMinutes",
    label: "Max Work Hours (minutes)",
    description: "Maximum allowed daily work duration. Default: 600 (10h)",
  },
  {
    key: "minBreakThreshold",
    label: "Min Break Threshold (minutes)",
    description: "Work duration after which a minimum break is required. Default: 360 (6h)",
  },
  {
    key: "minBreakDuration",
    label: "Min Break Duration (minutes)",
    description: "Minimum required break duration for short working days. Default: 30",
  },
  {
    key: "maxBreakThreshold",
    label: "Max Break Threshold (minutes)",
    description: "Work duration after which a longer break is required. Default: 540 (9h)",
  },
  {
    key: "maxBreakDuration",
    label: "Max Break Duration (minutes)",
    description: "Minimum required break for longer working days. Default: 45",
  },
  {
    key: "minRestPeriod",
    label: "Min Rest Period (minutes)",
    description: "Minimum rest time required between working days. Default: 660 (11h)",
  },
  {
    key: "defaultPauseMinutes",
    label: "Default Pause (minutes)",
    description: "Pre-filled pause value when creating new time logs. Default: 45",
  },
]

export function SettingsForm({ initialSettings }: SettingsFormProps) {
  const [settings, setSettings] = useState<AppSettings>(initialSettings)
  const [isPendingSave, startSaveTransition] = useTransition()
  const [isPendingHolidays, startHolidaysTransition] = useTransition()

  function handleNumberChange(key: keyof Omit<AppSettings, "holidayState">, value: string) {
    const num = parseInt(value, 10)
    setSettings((prev) => ({ ...prev, [key]: isNaN(num) ? 0 : num }))
  }

  function handleStateChange(value: string) {
    setSettings((prev) => ({ ...prev, holidayState: value }))
  }

  function handleSave() {
    startSaveTransition(async () => {
      const result = await updateSettings(settings)
      if (result.success) {
        toast.success("Settings saved")
      } else {
        toast.error(result.error ?? "Failed to save settings")
      }
    })
  }

  function handleReloadHolidays(year: number) {
    startHolidaysTransition(async () => {
      // Save state first so reload uses the current selection
      await updateSettings(settings)
      const result = await reloadHolidays(year)
      if (result.success) {
        toast.success(`Loaded ${result.data ?? 0} holiday(s) for ${year}`)
      } else {
        toast.error(result.error ?? "Failed to reload holidays")
      }
    })
  }

  const currentYear = new Date().getFullYear()

  return (
    <Tabs defaultValue="compliance">
      <TabsList>
        <TabsTrigger value="compliance">Compliance Rules</TabsTrigger>
        <TabsTrigger value="holidays">Holidays</TabsTrigger>
        <TabsTrigger value="data">Data</TabsTrigger>
      </TabsList>

      {/* Compliance Rules tab */}
      <TabsContent value="compliance">
        <Card>
          <CardHeader>
            <CardTitle>Compliance Rules</CardTitle>
            <CardDescription>
              Configure the work-time compliance thresholds. All values are in minutes.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {COMPLIANCE_FIELDS.map(({ key, label, description }) => (
              <div key={key} className="space-y-1.5">
                <Label htmlFor={key}>{label}</Label>
                <Input
                  id={key}
                  type="number"
                  min={0}
                  value={settings[key]}
                  onChange={(e) => handleNumberChange(key, e.target.value)}
                />
                <p className="text-xs text-muted-foreground">{description}</p>
              </div>
            ))}
          </CardContent>
          <CardFooter>
            <Button onClick={handleSave} disabled={isPendingSave}>
              {isPendingSave ? "Saving..." : "Save Changes"}
            </Button>
          </CardFooter>
        </Card>
      </TabsContent>

      {/* Holidays tab */}
      <TabsContent value="holidays">
        <Card>
          <CardHeader>
            <CardTitle>Holidays</CardTitle>
            <CardDescription>
              Select your German federal state and reload public holidays for the year.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-1.5">
              <Label htmlFor="holidayState">Federal State</Label>
              <Select value={settings.holidayState} onValueChange={handleStateChange}>
                <SelectTrigger id="holidayState" className="w-full sm:w-72">
                  <SelectValue placeholder="Select state" />
                </SelectTrigger>
                <SelectContent>
                  {GERMAN_STATES.map(({ code, name }) => (
                    <SelectItem key={code} value={code}>
                      {name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <Separator />

            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Reload holidays from the selected state. Existing holiday entries for the
                year will be replaced.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  onClick={() => handleReloadHolidays(currentYear)}
                  disabled={isPendingHolidays}
                >
                  {isPendingHolidays ? "Loading..." : `Reload ${currentYear} Holidays`}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => handleReloadHolidays(currentYear + 1)}
                  disabled={isPendingHolidays}
                >
                  {isPendingHolidays ? "Loading..." : `Reload ${currentYear + 1} Holidays`}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </TabsContent>

      {/* Data tab */}
      <TabsContent value="data">
        <BackupSection />
      </TabsContent>
    </Tabs>
  )
}
