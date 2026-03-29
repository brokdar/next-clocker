"use client"

import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

interface MinutesInputProps {
  id: string
  value: number
  onChange: (minutes: number) => void
  mode: "hm" | "m"
  className?: string
}

export function MinutesInput({
  id,
  value,
  onChange,
  mode,
  className,
}: MinutesInputProps) {
  if (mode === "hm") {
    const hours = Math.floor(value / 60)
    const minutes = value % 60

    return (
      <div className={cn("flex items-center gap-1.5", className)}>
        <Input
          id={id}
          type="number"
          min={0}
          max={23}
          value={hours}
          onChange={(e) => {
            const h = parseInt(e.target.value, 10)
            if (!isNaN(h)) onChange(h * 60 + minutes)
          }}
          onBlur={(e) => {
            const h = parseInt(e.target.value, 10)
            if (isNaN(h) || h < 0) onChange(minutes)
            else if (h > 23) onChange(23 * 60 + minutes)
          }}
          className="w-16 px-2 text-right font-mono tabular-nums"
        />
        <span className="text-xs font-medium text-muted-foreground">h</span>
        <Input
          id={`${id}-min`}
          type="number"
          min={0}
          max={59}
          value={minutes}
          onChange={(e) => {
            const m = parseInt(e.target.value, 10)
            if (!isNaN(m)) onChange(hours * 60 + m)
          }}
          onBlur={(e) => {
            const m = parseInt(e.target.value, 10)
            if (isNaN(m) || m < 0) onChange(hours * 60)
            else if (m > 59) onChange(hours * 60 + 59)
          }}
          className="w-16 px-2 text-right font-mono tabular-nums"
        />
        <span className="text-xs font-medium text-muted-foreground">m</span>
      </div>
    )
  }

  return (
    <div className={cn("flex items-center gap-1.5", className)}>
      <Input
        id={id}
        type="number"
        min={0}
        max={1440}
        value={value}
        onChange={(e) => {
          const m = parseInt(e.target.value, 10)
          if (!isNaN(m)) onChange(m)
        }}
        className="w-20 px-2 text-right font-mono tabular-nums"
      />
      <span className="text-xs font-medium text-muted-foreground">min</span>
    </div>
  )
}
