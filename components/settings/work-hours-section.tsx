import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card"
import { MinutesInput } from "@/components/settings/minutes-input"
import type { AppSettings } from "@/lib/types"

interface WorkHoursSectionProps {
  settings: AppSettings
  onChange: (
    key: keyof Omit<AppSettings, "holidayState">,
    value: number
  ) => void
}

export function WorkHoursSection({
  settings,
  onChange,
}: WorkHoursSectionProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle role="heading" aria-level={3}>
          Work Hours
        </CardTitle>
        <CardDescription>Daily work duration limits</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <div className="space-y-2">
            <label
              htmlFor="standardWorkMinutes"
              className="text-xs font-medium text-muted-foreground"
            >
              Standard work day
            </label>
            <MinutesInput
              id="standardWorkMinutes"
              label="Standard work day"
              mode="hm"
              value={settings.standardWorkMinutes}
              onChange={(v) => onChange("standardWorkMinutes", v)}
            />
            <p className="text-xs text-muted-foreground">
              Expected daily work duration target
            </p>
          </div>
          <div className="space-y-2">
            <label
              htmlFor="maxWorkMinutes"
              className="text-xs font-medium text-muted-foreground"
            >
              Maximum work day
            </label>
            <MinutesInput
              id="maxWorkMinutes"
              label="Maximum work day"
              mode="hm"
              value={settings.maxWorkMinutes}
              onChange={(v) => onChange("maxWorkMinutes", v)}
            />
            <p className="text-xs text-muted-foreground">
              Legal maximum daily work duration
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
