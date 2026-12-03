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
    <Card>
      <CardHeader>
        <CardTitle role="heading" aria-level={3}>
          Break Rules
        </CardTitle>
        <CardDescription>
          Mandatory breaks based on work duration
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {/* Rule 1: min break */}
        <div
          className="space-y-1.5"
          role="group"
          aria-labelledby="rule-minBreakThreshold"
        >
          <p
            id="rule-minBreakThreshold"
            className="text-xs font-medium text-muted-foreground"
          >
            Short day rule
          </p>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
            <span className="text-sm text-muted-foreground">After</span>
            <MinutesInput
              id="minBreakThreshold"
              label="Short day rule: after work of"
              mode="hm"
              value={settings.minBreakThreshold}
              onChange={(v) => onChange("minBreakThreshold", v)}
            />
            <span className="text-sm text-muted-foreground">
              of work, take at least
            </span>
            <MinutesInput
              id="minBreakDuration"
              label="Short day rule: minimum break"
              mode="m"
              value={settings.minBreakDuration}
              onChange={(v) => onChange("minBreakDuration", v)}
            />
            <span className="text-sm text-muted-foreground">break</span>
          </div>
        </div>

        <div className="border-t border-border/50" />

        {/* Rule 2: max break */}
        <div
          className="space-y-1.5"
          role="group"
          aria-labelledby="rule-maxBreakThreshold"
        >
          <p
            id="rule-maxBreakThreshold"
            className="text-xs font-medium text-muted-foreground"
          >
            Long day rule
          </p>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
            <span className="text-sm text-muted-foreground">After</span>
            <MinutesInput
              id="maxBreakThreshold"
              label="Long day rule: after work of"
              mode="hm"
              value={settings.maxBreakThreshold}
              onChange={(v) => onChange("maxBreakThreshold", v)}
            />
            <span className="text-sm text-muted-foreground">
              of work, take at least
            </span>
            <MinutesInput
              id="maxBreakDuration"
              label="Long day rule: minimum break"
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
