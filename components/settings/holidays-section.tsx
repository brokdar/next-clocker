import { useState } from "react"
import { MapPin } from "lucide-react"
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select"

const GERMAN_STATES = [
  { code: "BW", name: "Baden-Württemberg" },
  { code: "BY", name: "Bayern" },
  { code: "BE", name: "Berlin" },
  { code: "BB", name: "Brandenburg" },
  { code: "HB", name: "Bremen" },
  { code: "HH", name: "Hamburg" },
  { code: "HE", name: "Hessen" },
  { code: "MV", name: "Mecklenburg-Vorpommern" },
  { code: "NI", name: "Niedersachsen" },
  { code: "NW", name: "Nordrhein-Westfalen" },
  { code: "RP", name: "Rheinland-Pfalz" },
  { code: "SL", name: "Saarland" },
  { code: "SN", name: "Sachsen" },
  { code: "ST", name: "Sachsen-Anhalt" },
  { code: "SH", name: "Schleswig-Holstein" },
  { code: "TH", name: "Thüringen" },
] as const

const currentYear = new Date().getFullYear()
const YEARS = Array.from({ length: 5 }, (_, i) => currentYear - 1 + i)

interface HolidaysSectionProps {
  holidayState: string
  onStateChange: (value: string) => void
  onReloadHolidays: (year: number) => void
  isPending: boolean
}

export function HolidaysSection({
  holidayState,
  onStateChange,
  onReloadHolidays,
  isPending,
}: HolidaysSectionProps) {
  const [year, setYear] = useState(String(currentYear))

  return (
    <Card>
      <CardHeader>
        <CardTitle
          className="inline-flex items-center gap-1.5"
          role="heading"
          aria-level={3}
        >
          <MapPin className="size-4" aria-hidden="true" />
          Holidays
        </CardTitle>
        <CardDescription>
          Public holidays for your German federal state
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="space-y-2">
          <Label
            htmlFor="holidayState"
            className="text-xs font-medium text-muted-foreground"
          >
            Federal state
          </Label>
          <Select value={holidayState} onValueChange={onStateChange}>
            <SelectTrigger id="holidayState" className="w-full sm:w-72">
              <SelectValue placeholder="Select state" />
            </SelectTrigger>
            <SelectContent>
              {GERMAN_STATES.map(({ code, name }) => (
                <SelectItem key={code} value={code}>
                  {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="border-t border-border/50" />

        <div className="space-y-3">
          <p className="text-xs text-muted-foreground">
            Reload holidays from the selected state. Existing holiday entries
            for the chosen year will be replaced.
          </p>
          <div className="flex items-center gap-2">
            <Select value={year} onValueChange={setYear}>
              <SelectTrigger className="w-28" aria-label="Year to reload">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {YEARS.map((y) => (
                  <SelectItem key={y} value={String(y)}>
                    {y}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              onClick={() => onReloadHolidays(parseInt(year, 10))}
              disabled={isPending}
            >
              {isPending ? "Loading..." : "Reload Holidays"}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
