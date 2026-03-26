import Link from "next/link"
import { AlertTriangle } from "lucide-react"
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert"
import type { ComplianceViolation } from "@/lib/types"

const VIOLATION_LABELS: Record<string, string> = {
  max_work_hours_exceeded: "Max work hours exceeded",
  break_time_violation: "Insufficient break time",
  insufficient_rest_period: "Insufficient rest period",
}

interface ComplianceBannerProps {
  violations: ComplianceViolation[]
}

export function ComplianceBanner({ violations }: ComplianceBannerProps) {
  if (violations.length === 0) return null

  return (
    <Alert variant="destructive" className="border-destructive/30" role="alert">
      <AlertTriangle className="size-4" />
      <AlertTitle>
        {violations.length === 1
          ? "1 compliance violation"
          : `${violations.length} compliance violations`}
      </AlertTitle>
      <AlertDescription>
        <ul className="mt-1 space-y-0.5">
          {violations.map((v, i) => (
            <li key={i}>
              <Link
                href={`/entries/${v.day}`}
                className="underline underline-offset-3 hover:text-foreground"
              >
                {v.day}
              </Link>
              {" — "}
              <span>{VIOLATION_LABELS[v.type] ?? v.type}</span>
              {": "}
              <span className="text-destructive/80">{v.details}</span>
            </li>
          ))}
        </ul>
      </AlertDescription>
    </Alert>
  )
}
