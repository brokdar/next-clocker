import { cn } from "@/lib/utils"
import { formatMinutes } from "@/lib/services/display"

interface FlextimeBarProps {
  minutes: number | null
}

const MAX_MINUTES = 120 // ±2h for full width

export function FlextimeBar({ minutes }: FlextimeBarProps) {
  if (minutes === null) {
    return null
  }

  const isPositive = minutes > 0
  const isNegative = minutes < 0
  const isCritical = Math.abs(minutes) > MAX_MINUTES

  const clamped = Math.max(-MAX_MINUTES, Math.min(MAX_MINUTES, minutes))
  const widthPct = minutes === 0 ? 0 : (Math.abs(clamped) / MAX_MINUTES) * 50

  return (
    <div className="flex items-center gap-3" role="status" aria-label={`Flextime: ${formatMinutes(minutes)}`}>
      {/* Bar */}
      <div className="relative h-1.5 w-[120px] shrink-0 rounded-full bg-border/40">
        {/* Center tick */}
        <div className="absolute top-1/2 left-1/2 h-3 w-0.5 -translate-x-1/2 -translate-y-1/2 bg-foreground/30" />

        {/* Fill */}
        {minutes !== 0 && (
          <div
            className={cn(
              "absolute top-0 h-full rounded-full min-w-[2px]",
              isNegative && "bg-red-500 dark:bg-red-400",
              isPositive && !isCritical && "bg-emerald-500 dark:bg-emerald-400",
              isCritical && "bg-red-500 dark:bg-red-400"
            )}
            style={
              isPositive
                ? { left: "50%", width: `${widthPct}%` }
                : { right: "50%", width: `${widthPct}%` }
            }
          />
        )}
      </div>

      {/* Text value — colored to match source */}
      <span
        className={cn(
          "text-xs font-mono tabular-nums whitespace-nowrap",
          minutes === 0 && "text-muted-foreground",
          isPositive && !isCritical && "text-emerald-600 dark:text-emerald-400",
          isNegative && "text-red-600 dark:text-red-400",
          isCritical && "text-red-600 dark:text-red-400 font-semibold"
        )}
      >
        {formatMinutes(minutes)}
      </span>
    </div>
  )
}
