import { Document, Page, View, Text, StyleSheet } from "@react-pdf/renderer"
import type { EntryType, YearlyStatisticsData } from "@/lib/types"
import { formatMinutes } from "@/lib/services/display"
import {
  ENTRY_COLORS,
  ENTRY_TYPE_LABELS,
  WEEKEND_BG,
  PRIMARY,
  SUCCESS,
  ERROR,
  MUTED,
  BORDER,
} from "./styles"

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
]

const DAY_HEADERS = ["M", "T", "W", "T", "F", "S", "S"]

export interface MonthDayData {
  day: number
  type: EntryType | null
  isWeekend: boolean
}

interface YearlyReportProps {
  year: number
  monthsData: MonthDayData[][]
  yearlyData: YearlyStatisticsData
}

function getISODayOfWeek(year: number, month: number, day: number): number {
  const d = new Date(year, month - 1, day)
  return (d.getDay() + 6) % 7
}

// Compact page-level styles for single-page fit
const p = StyleSheet.create({
  page: {
    padding: 24,
    paddingBottom: 20,
    fontFamily: "Helvetica",
    fontSize: 7,
  },
  header: {
    fontSize: 14,
    fontFamily: "Helvetica-Bold",
    color: "#18181b",
  },
  subheader: {
    fontSize: 9,
    fontFamily: "Helvetica-Bold",
    marginBottom: 3,
    marginTop: 6,
    color: "#18181b",
  },
  tableHeader: {
    flexDirection: "row",
    borderBottomWidth: 0.75,
    borderBottomColor: "#18181b",
    paddingBottom: 2,
    marginBottom: 1,
  },
  tableRow: {
    flexDirection: "row",
    paddingVertical: 1.5,
    borderBottomWidth: 0.5,
    borderBottomColor: BORDER,
  },
  footerRow: {
    flexDirection: "row",
    paddingVertical: 2,
    borderTopWidth: 0.75,
    borderTopColor: "#18181b",
    marginTop: 1,
  },
  cell: { fontFamily: "Courier", fontSize: 7 },
  cellRight: { fontFamily: "Courier", fontSize: 7, textAlign: "right" },
  headerCell: {
    fontFamily: "Helvetica-Bold",
    fontSize: 6,
    color: MUTED,
    textTransform: "uppercase",
  },
  headerCellRight: {
    fontFamily: "Helvetica-Bold",
    fontSize: 6,
    color: MUTED,
    textTransform: "uppercase",
    textAlign: "right",
  },
})

// Mini calendar sizing — fixed dimensions, no stretching
const CELL = 13
const GAP = 1.5
// Exact width: 7 cells + 6 gaps + 2×3pt inner padding + 2×0.5pt border
const CAL_INNER = 7 * CELL + 6 * GAP // = 100
const CAL_WIDTH = CAL_INNER + 2 * 3 + 1 // padding + border = 107

function MiniCalendar({
  year,
  month,
  days,
}: {
  year: number
  month: number
  days: MonthDayData[]
}) {
  const offset = getISODayOfWeek(year, month, 1)

  // Build cell grid (always 6 rows so all calendars have equal height)
  const cells: (MonthDayData | null)[] = [
    ...Array.from({ length: offset }, () => null),
    ...days,
  ]
  while (cells.length < 42) {
    cells.push(null)
  }

  const rows: (MonthDayData | null)[][] = []
  for (let i = 0; i < cells.length; i += 7) {
    rows.push(cells.slice(i, i + 7))
  }

  return (
    <View style={{ width: CAL_WIDTH }}>
      {/* Month name bar */}
      <View
        style={{
          backgroundColor: PRIMARY,
          borderTopLeftRadius: 2,
          borderTopRightRadius: 2,
          paddingVertical: 2,
        }}
      >
        <Text
          style={{
            color: "#ffffff",
            fontSize: 6,
            fontFamily: "Helvetica-Bold",
            textAlign: "center",
          }}
        >
          {MONTH_NAMES[month - 1]}
        </Text>
      </View>

      <View
        style={{
          borderWidth: 0.5,
          borderColor: BORDER,
          borderTopWidth: 0,
          borderBottomLeftRadius: 2,
          borderBottomRightRadius: 2,
          padding: 3,
        }}
      >
        {/* Weekday headers */}
        <View
          style={{
            flexDirection: "row",
            borderBottomWidth: 0.5,
            borderBottomColor: BORDER,
            paddingBottom: 1.5,
            marginBottom: 1,
          }}
        >
          {DAY_HEADERS.map((d, i) => (
            <Text
              key={i}
              style={{
                width: CELL,
                marginRight: i < 6 ? GAP : 0,
                fontSize: 5,
                textAlign: "center",
                fontFamily: "Helvetica-Bold",
                color: i >= 5 ? "#a1a1aa" : MUTED,
              }}
            >
              {d}
            </Text>
          ))}
        </View>

        {/* Day rows */}
        {rows.map((row, ri) => (
          <View key={ri} style={{ flexDirection: "row", marginTop: GAP }}>
            {row.map((cell, ci) => {
              if (!cell) {
                return (
                  <View
                    key={ci}
                    style={{
                      width: CELL,
                      height: CELL,
                      marginRight: ci < 6 ? GAP : 0,
                    }}
                  />
                )
              }

              const colors = cell.type ? ENTRY_COLORS[cell.type] : null
              const bg = colors
                ? colors.bg
                : cell.isWeekend
                  ? WEEKEND_BG
                  : undefined
              const textColor = colors
                ? colors.text
                : cell.isWeekend
                  ? "#a1a1aa"
                  : "#52525b"

              return (
                <View
                  key={ci}
                  style={{
                    width: CELL,
                    height: CELL,
                    marginRight: ci < 6 ? GAP : 0,
                    borderRadius: 1.5,
                    backgroundColor: bg,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Text
                    style={{
                      fontSize: 5.5,
                      fontFamily: "Helvetica-Bold",
                      color: textColor,
                    }}
                  >
                    {cell.day}
                  </Text>
                </View>
              )
            })}
          </View>
        ))}
      </View>
    </View>
  )
}

function FlexValue({ value }: { value: number }) {
  if (value === 0) {
    return (
      <Text style={{ color: MUTED, textAlign: "right", fontSize: 7 }}>
        {"\u2013"}
      </Text>
    )
  }
  const color = value > 0 ? SUCCESS : ERROR
  const prefix = value > 0 ? "+" : ""
  return (
    <Text style={{ color, textAlign: "right", fontSize: 7 }}>
      {prefix}
      {formatMinutes(value)}
    </Text>
  )
}

// Summary table column widths
const SC = {
  month: "14%",
  work: "10%",
  vacation: "10%",
  sick: "10%",
  holiday: "10%",
  flex: "10%",
  hours: "14%",
  flextime: "14%",
}

export function YearlyReportDocument({
  year,
  monthsData,
  yearlyData,
}: YearlyReportProps) {
  return (
    <Document>
      <Page size="A4" orientation="landscape" style={p.page}>
        {/* Header row: title + legend inline */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            marginBottom: 6,
          }}
        >
          <Text style={p.header}>{year}</Text>
          <View
            style={{
              flexDirection: "row",
              marginLeft: 16,
              gap: 8,
            }}
          >
            {(Object.keys(ENTRY_COLORS) as EntryType[]).map((type) => (
              <View
                key={type}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                }}
              >
                <View
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: 1,
                    backgroundColor: ENTRY_COLORS[type].bg,
                    marginRight: 2,
                  }}
                />
                <Text style={{ fontSize: 6, color: MUTED }}>
                  {ENTRY_TYPE_LABELS[type]}
                </Text>
              </View>
            ))}
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
              }}
            >
              <View
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: 1,
                  backgroundColor: WEEKEND_BG,
                  marginRight: 2,
                }}
              />
              <Text style={{ fontSize: 6, color: MUTED }}>Weekend</Text>
            </View>
          </View>
        </View>

        {/* 12 mini calendars: 2 rows × 6 columns */}
        {[0, 6].map((startIdx) => (
          <View
            key={startIdx}
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              marginBottom: startIdx === 0 ? 6 : 4,
            }}
          >
            {monthsData.slice(startIdx, startIdx + 6).map((days, i) => (
              <MiniCalendar
                key={startIdx + i}
                year={year}
                month={startIdx + i + 1}
                days={days}
              />
            ))}
          </View>
        ))}

        {/* HR Summary Table */}
        <Text style={p.subheader}>Summary</Text>

        <View style={p.tableHeader}>
          <Text style={[p.headerCell, { width: SC.month }]}>Month</Text>
          <Text style={[p.headerCellRight, { width: SC.work }]}>Work</Text>
          <Text style={[p.headerCellRight, { width: SC.vacation }]}>
            Vacation
          </Text>
          <Text style={[p.headerCellRight, { width: SC.sick }]}>Sick</Text>
          <Text style={[p.headerCellRight, { width: SC.holiday }]}>
            Holiday
          </Text>
          <Text style={[p.headerCellRight, { width: SC.flex }]}>Flex</Text>
          <Text style={[p.headerCellRight, { width: SC.hours }]}>Hours</Text>
          <Text style={[p.headerCellRight, { width: SC.flextime }]}>
            Flextime
          </Text>
        </View>

        {yearlyData.months.map((m, i) => {
          const hasEntries =
            m.entryCounts.work > 0 ||
            m.entryCounts.vacation > 0 ||
            m.entryCounts.holiday > 0 ||
            m.entryCounts.sick > 0 ||
            m.entryCounts.flexDays > 0

          return (
            <View
              key={m.month}
              style={[p.tableRow, !hasEntries ? { opacity: 0.4 } : {}]}
            >
              <Text style={[p.cell, { width: SC.month }]}>
                {MONTH_NAMES[i].slice(0, 3)}
              </Text>
              <Text style={[p.cellRight, { width: SC.work }]}>
                {m.entryCounts.work || "\u2013"}
              </Text>
              <Text style={[p.cellRight, { width: SC.vacation }]}>
                {m.entryCounts.vacation || "\u2013"}
              </Text>
              <Text style={[p.cellRight, { width: SC.sick }]}>
                {m.entryCounts.sick || "\u2013"}
              </Text>
              <Text style={[p.cellRight, { width: SC.holiday }]}>
                {m.entryCounts.holiday || "\u2013"}
              </Text>
              <Text style={[p.cellRight, { width: SC.flex }]}>
                {m.entryCounts.flexDays || "\u2013"}
              </Text>
              <Text style={[p.cellRight, { width: SC.hours }]}>
                {m.totalWorkMinutes > 0
                  ? formatMinutes(m.totalWorkMinutes)
                  : "\u2013"}
              </Text>
              <View style={{ width: SC.flextime }}>
                <FlexValue value={m.flextimeBalance} />
              </View>
            </View>
          )
        })}

        {/* Totals footer */}
        <View style={p.footerRow}>
          <Text
            style={[p.cell, { width: SC.month, fontFamily: "Helvetica-Bold" }]}
          >
            Total
          </Text>
          <Text
            style={[
              p.cellRight,
              { width: SC.work, fontFamily: "Helvetica-Bold" },
            ]}
          >
            {yearlyData.totals.entryCounts.work}
          </Text>
          <Text
            style={[
              p.cellRight,
              { width: SC.vacation, fontFamily: "Helvetica-Bold" },
            ]}
          >
            {yearlyData.totals.entryCounts.vacation}
          </Text>
          <Text
            style={[
              p.cellRight,
              { width: SC.sick, fontFamily: "Helvetica-Bold" },
            ]}
          >
            {yearlyData.totals.entryCounts.sick}
          </Text>
          <Text
            style={[
              p.cellRight,
              { width: SC.holiday, fontFamily: "Helvetica-Bold" },
            ]}
          >
            {yearlyData.totals.entryCounts.holiday}
          </Text>
          <Text
            style={[
              p.cellRight,
              { width: SC.flex, fontFamily: "Helvetica-Bold" },
            ]}
          >
            {yearlyData.totals.entryCounts.flexDays}
          </Text>
          <Text
            style={[
              p.cellRight,
              { width: SC.hours, fontFamily: "Helvetica-Bold" },
            ]}
          >
            {formatMinutes(yearlyData.totals.totalWorkMinutes)}
          </Text>
          <View style={{ width: SC.flextime }}>
            <Text
              style={{
                textAlign: "right",
                fontFamily: "Helvetica-Bold",
                fontSize: 7,
                color:
                  yearlyData.totals.flextimeBalance > 0
                    ? SUCCESS
                    : yearlyData.totals.flextimeBalance < 0
                      ? ERROR
                      : undefined,
              }}
            >
              {yearlyData.totals.flextimeBalance > 0 ? "+" : ""}
              {formatMinutes(yearlyData.totals.flextimeBalance)}
            </Text>
          </View>
        </View>
      </Page>
    </Document>
  )
}
