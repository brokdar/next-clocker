import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card"
import { MinutesInput } from "@/components/settings/minutes-input"
import type { AppSettings } from "@/lib/types"

interface BreakRulesSectionProps {
  settings: AppSettings
  onChange: (
    key: keyof Omit<AppSettings, "holidayState">,
    value: number
  ) => void
}

export function BreakRulesSection({
  settings,
  onChange,
}: BreakRulesSectionProps) {
  return (
    <Card className="border-t-2 border-t-[var(--warning-muted)]">
      <CardHeader>
        <CardTitle>Break Rules</CardTitle>
        <CardDescription>
          Mandatory breaks based on work duration
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {/* Rule 1: min break */}
        <div className="space-y-1.5">
          <p className="text-[10px] font-medium tracking-wider text-muted-foreground uppercase">
            Short Day Rule
          </p>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
            <span className="text-sm text-muted-foreground">After</span>
            <MinutesInput
              id="minBreakThreshold"
              mode="hm"
              value={settings.minBreakThreshold}
              onChange={(v) => onChange("minBreakThreshold", v)}
            />
            <span className="text-sm text-muted-foreground">
              of work, take at least
            </span>
            <MinutesInput
              id="minBreakDuration"
              mode="m"
              value={settings.minBreakDuration}
              onChange={(v) => onChange("minBreakDuration", v)}
            />
            <span className="text-sm text-muted-foreground">break</span>
          </div>
        </div>

        <div className="border-t border-border/50" />

        {/* Rule 2: max break */}
        <div className="space-y-1.5">
          <p className="text-[10px] font-medium tracking-wider text-muted-foreground uppercase">
            Long Day Rule
          </p>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
            <span className="text-sm text-muted-foreground">After</span>
            <MinutesInput
              id="maxBreakThreshold"
              mode="hm"
              value={settings.maxBreakThreshold}
              onChange={(v) => onChange("maxBreakThreshold", v)}
            />
            <span className="text-sm text-muted-foreground">
              of work, take at least
            </span>
            <MinutesInput
              id="maxBreakDuration"
              mode="m"
              value={settings.maxBreakDuration}
              onChange={(v) => onChange("maxBreakDuration", v)}
            />
            <span className="text-sm text-muted-foreground">break</span>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
