import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card"
import { MinutesInput } from "@/components/settings/minutes-input"
import type { AppSettings } from "@/lib/types"

interface RestDefaultsSectionProps {
  settings: AppSettings
  onChange: (
    key: keyof Omit<AppSettings, "holidayState">,
    value: number
  ) => void
}

export function RestDefaultsSection({
  settings,
  onChange,
}: RestDefaultsSectionProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle role="heading" aria-level={3}>
          Rest & Defaults
        </CardTitle>
        <CardDescription>Recovery periods and default values</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="space-y-2">
          <label
            htmlFor="minRestPeriod"
            className="text-xs font-medium text-muted-foreground"
          >
            Minimum rest period
          </label>
          <MinutesInput
            id="minRestPeriod"
            label="Minimum rest period"
            mode="hm"
            value={settings.minRestPeriod}
            onChange={(v) => onChange("minRestPeriod", v)}
          />
          <p className="text-xs text-muted-foreground">
            Required time between end of work and start of next day
          </p>
        </div>

        <div className="border-t border-border/50" />

        <div className="space-y-2">
          <label
            htmlFor="defaultPauseMinutes"
            className="text-xs font-medium text-muted-foreground"
          >
            Default pause
          </label>
          <MinutesInput
            id="defaultPauseMinutes"
            label="Default pause"
            mode="m"
            value={settings.defaultPauseMinutes}
            onChange={(v) => onChange("defaultPauseMinutes", v)}
          />
          <p className="text-xs text-muted-foreground">
            Pre-filled pause value when creating new time logs
          </p>
        </div>
      </CardContent>
    </Card>
  )
}
