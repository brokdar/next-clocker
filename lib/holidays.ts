import "server-only"
import HolidaysModule from "date-holidays"

// date-holidays may export differently depending on environment
const Holidays =
  typeof HolidaysModule === "function"
    ? HolidaysModule
    : ((HolidaysModule as Record<string, unknown>)
        .default as typeof HolidaysModule) || HolidaysModule

export const GERMAN_STATES = [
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

export function getGermanHolidays(
  year: number,
  stateCode: string
): Map<string, string> {
  const hd = new Holidays("DE", stateCode)
  const allHolidays = hd.getHolidays(year)

  const result = new Map<string, string>()

  for (const holiday of allHolidays) {
    if (holiday.type === "public") {
      const dateKey = holiday.date.split(" ")[0]
      result.set(dateKey, holiday.name)
    }
  }

  return result
}
