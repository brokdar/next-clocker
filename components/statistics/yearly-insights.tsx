import type { YearlyStatisticsData } from "@/lib/types"
import { FlextimeChart } from "./flextime-chart"
import { LocationDistribution } from "./location-distribution"
import { MonthlyBreakdownTable } from "./monthly-breakdown-table"
import { TravelSummary } from "./travel-summary"

interface YearlyInsightsProps {
  year: number
  data: YearlyStatisticsData
}

export function YearlyInsights({ year, data }: YearlyInsightsProps) {
  return (
    <div className="space-y-6">
      {/* Flextime trend + Location distribution */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <FlextimeChart
            months={data.months}
            cumulativeFlextime={data.cumulativeFlextime}
          />
        </div>
        <div className="lg:col-span-2">
          <LocationDistribution totals={data.totals} />
        </div>
      </div>

      {/* Monthly breakdown table */}
      <MonthlyBreakdownTable
        year={year}
        months={data.months}
        totals={data.totals}
      />

      {/* Travel summary */}
      <TravelSummary months={data.months} totals={data.totals} />
    </div>
  )
}
