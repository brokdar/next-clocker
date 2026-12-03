interface LegendItem {
  label: string
  colorClass: string
}

const LEGEND_ITEMS: LegendItem[] = [
  { label: "Work", colorClass: "bg-entry-work-bg" },
  { label: "Vacation", colorClass: "bg-entry-vacation-bg" },
  { label: "Holiday", colorClass: "bg-entry-holiday-bg" },
  { label: "Sick Leave", colorClass: "bg-entry-sick-bg" },
  { label: "Flex Time", colorClass: "bg-entry-flextime-bg" },
  { label: "Weekend", colorClass: "bg-entry-weekend-bg" },
]

export function Legend() {
  return (
    <div
      className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2"
      role="group"
      aria-label="Calendar legend"
    >
      {LEGEND_ITEMS.map(({ label, colorClass }) => (
        <div key={label} className="flex items-center gap-1.5">
          <span
            className={`inline-block h-4 w-4 rounded ${colorClass}`}
            aria-hidden="true"
          />
          <span className="text-sm text-muted-foreground">{label}</span>
        </div>
      ))}
    </div>
  )
}
