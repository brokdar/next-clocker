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
    <Card className="border-t-2 border-t-[var(--entry-flextime-bg)]">
      <CardHeader>
        <CardTitle>Rest & Defaults</CardTitle>
        <CardDescription>Recovery periods and default values</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="space-y-2">
          <label
            htmlFor="minRestPeriod"
            className="text-[10px] font-medium tracking-wider text-muted-foreground uppercase"
          >
            Minimum Rest Period
          </label>
          <MinutesInput
            id="minRestPeriod"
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
            className="text-[10px] font-medium tracking-wider text-muted-foreground uppercase"
          >
            Default Pause
          </label>
          <MinutesInput
            id="defaultPauseMinutes"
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
