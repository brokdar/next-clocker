"use client"

import { useState } from "react"
import { AlertTriangle, ChevronDown } from "lucide-react"
import type { ComplianceViolation } from "@/lib/types"
import { cn } from "@/lib/utils"

const VIOLATION_LABELS: Record<string, string> = {
  max_work_hours_exceeded: "Max work hours exceeded",
  break_time_violation: "Insufficient break time",
  insufficient_rest_period: "Insufficient rest period",
}

interface ComplianceBannerProps {
  violations: ComplianceViolation[]
  onDaySelect?: (day: string) => void
}

export function ComplianceBanner({
  violations,
  onDaySelect,
}: ComplianceBannerProps) {
  const [expanded, setExpanded] = useState(false)

  if (violations.length === 0) return null

  const count = violations.length
  const label =
    count === 1 ? "1 compliance issue" : `${count} compliance issues`

  return (
    <div
      className="rounded-xl border border-warning-muted bg-warning-bg"
      role="alert"
    >
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center gap-2.5 rounded-xl px-4 py-2.5 text-left transition-colors hover:opacity-80"
      >
        <AlertTriangle className="size-4 shrink-0 text-warning" />
        <span className="flex-1 text-sm font-medium text-warning-text">
          {label}
        </span>
        <ChevronDown
          className={cn(
            "size-4 text-warning/60 transition-transform duration-200",
            expanded && "rotate-180"
          )}
        />
      </button>

      {expanded && (
        <div className="px-4 pt-0 pb-3">
          <ul className="space-y-1.5">
            {violations.map((v, i) => (
              <li key={i} className="flex items-baseline gap-2 text-sm">
                <span className="mt-1.5 size-1 shrink-0 rounded-full bg-warning" />
                <span>
                  {onDaySelect ? (
                    <button
                      type="button"
                      onClick={() => onDaySelect(v.day)}
                      className="font-mono text-xs text-warning-text tabular-nums underline decoration-warning/40 underline-offset-3 transition-colors hover:decoration-warning hover:opacity-80"
                    >
                      {v.day}
                    </button>
                  ) : (
                    <span className="font-mono text-xs text-warning-text tabular-nums">
                      {v.day}
                    </span>
                  )}
                  <span className="text-warning-text/70"> — </span>
                  <span className="text-warning-text">
                    {VIOLATION_LABELS[v.type] ?? v.type}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
