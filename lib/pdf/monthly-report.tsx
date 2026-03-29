import { Document, Page, View, Text, StyleSheet } from "@react-pdf/renderer"
import type { CalendarEntryData, Statistics } from "@/lib/types"
import {
  formatMinutes,
  isWeekend,
  getWeekdayName,
} from "@/lib/services/display"
import { calculateDuration } from "@/lib/services/time-logger"
import {
  ENTRY_COLORS,
  ENTRY_TYPE_LABELS,
  WEEKEND_BG,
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

// Compact styles sized for 31 rows on A4 portrait
const m = StyleSheet.create({
  page: {
    padding: 30,
    paddingBottom: 24,
    fontFamily: "Helvetica",
    fontSize: 8,
  },
  header: {
    fontSize: 16,
    fontFamily: "Helvetica-Bold",
    marginBottom: 8,
    color: "#18181b",
  },
  tableHeader: {
    flexDirection: "row",
    borderBottomWidth: 0.75,
    borderBottomColor: "#18181b",
    paddingBottom: 3,
    marginBottom: 1,
  },
  tableRow: {
    flexDirection: "row",
    paddingVertical: 2.5,
    borderBottomWidth: 0.5,
    borderBottomColor: BORDER,
  },
  footerRow: {
    flexDirection: "row",
    paddingVertical: 3,
    borderTopWidth: 0.75,
    borderTopColor: "#18181b",
    marginTop: 1,
  },
  cell: { fontFamily: "Courier", fontSize: 8 },
  cellRight: {
    fontFamily: "Courier",
    fontSize: 8,
    textAlign: "right",
  },
  headerCell: {
    fontFamily: "Helvetica-Bold",
    fontSize: 7,
    color: MUTED,
    textTransform: "uppercase",
  },
  headerCellRight: {
    fontFamily: "Helvetica-Bold",
    fontSize: 7,
    color: MUTED,
    textTransform: "uppercase",
    textAlign: "right",
  },
  badge: {
    paddingHorizontal: 3,
    paddingVertical: 1,
    borderRadius: 2,
    fontSize: 7,
    textAlign: "center",
  },
})

// Column widths
const COL = {
  day: "8%",
  weekday: "12%",
  type: "14%",
  duration: "14%",
  flextime: "14%",
  spacer: "38%",
}

interface MonthlyReportProps {
  year: number
  month: number
  allDays: CalendarEntryData[]
  entryMap: Map<string, CalendarEntryData>
  statistics: Statistics
  flextimeMap: Record<string, number | null>
}

function TypeBadge({ type }: { type: string }) {
  const colors = ENTRY_COLORS[type as keyof typeof ENTRY_COLORS]
  const label =
    ENTRY_TYPE_LABELS[type as keyof typeof ENTRY_TYPE_LABELS] ?? type

  return (
    <Text
      style={[
        m.badge,
        {
          backgroundColor: colors?.bg ?? "#f4f4f5",
          color: colors?.text ?? "#71717a",
        },
      ]}
    >
      {label}
    </Text>
  )
}

function FlexValue({ value }: { value: number | null }) {
  if (value === null || value === 0) {
    return <Text style={[m.cellRight, { color: MUTED }]}>{"\u2013"}</Text>
  }
  const color = value > 0 ? SUCCESS : ERROR
  const prefix = value > 0 ? "+" : ""
  return (
    <Text style={[m.cellRight, { color }]}>
      {prefix}
      {formatMinutes(value)}
    </Text>
  )
}

export function MonthlyReportDocument({
  year,
  month,
  allDays,
  entryMap,
  statistics,
  flextimeMap,
}: MonthlyReportProps) {
  const monthName = MONTH_NAMES[month - 1]

  return (
    <Document>
      <Page size="A4" style={m.page}>
        {/* Header */}
        <Text style={m.header}>
          {monthName} {year}
        </Text>

        {/* Column headers */}
        <View style={m.tableHeader}>
          <Text style={[m.headerCell, { width: COL.day }]}>Day</Text>
          <Text style={[m.headerCell, { width: COL.weekday }]}>Weekday</Text>
          <Text style={[m.headerCell, { width: COL.type }]}>Type</Text>
          <Text style={[m.headerCellRight, { width: COL.duration }]}>
            Duration
          </Text>
          <Text style={[m.headerCellRight, { width: COL.flextime }]}>
            Flextime
          </Text>
          <Text style={{ width: COL.spacer }} />
        </View>

        {/* Day rows */}
        {allDays.map((entry) => {
          const dayNum = parseInt(entry.day.slice(8, 10), 10)
          const weekend = isWeekend(entry.day)
          const hasEntry = entryMap.has(entry.day)
          const weekday = getWeekdayName(entry.day).slice(0, 3)
          const duration = hasEntry
            ? calculateDuration(entry.logs, entry.type)
            : null
          const flex = flextimeMap[entry.day] ?? null

          return (
            <View
              key={entry.day}
              style={[
                m.tableRow,
                weekend && !hasEntry ? { backgroundColor: WEEKEND_BG } : {},
              ]}
            >
              <Text style={[m.cell, { width: COL.day }]}>{dayNum}</Text>
              <Text
                style={[
                  m.cell,
                  { width: COL.weekday },
                  weekend ? { color: MUTED } : {},
                ]}
              >
                {weekday}
              </Text>
              <View style={{ width: COL.type }}>
                {hasEntry ? (
                  <TypeBadge type={entry.type} />
                ) : (
                  <Text style={[m.cell, { color: MUTED }]}>{"\u2013"}</Text>
                )}
              </View>
              <Text style={[m.cellRight, { width: COL.duration }]}>
                {duration !== null ? formatMinutes(duration) : ""}
              </Text>
              <View style={{ width: COL.flextime }}>
                <FlexValue value={flex} />
              </View>
              <Text style={{ width: COL.spacer }} />
            </View>
          )
        })}

        {/* Summary footer row */}
        <View style={m.footerRow}>
          <Text style={[m.headerCell, { width: COL.day }]} />
          <Text style={[m.headerCell, { width: COL.weekday }]} />
          <Text
            style={{
              width: COL.type,
              fontFamily: "Helvetica-Bold",
              fontSize: 7,
            }}
          >
            Total
          </Text>
          <Text
            style={[
              m.cellRight,
              {
                width: COL.duration,
                fontFamily: "Helvetica-Bold",
              },
            ]}
          >
            {formatMinutes(statistics.totalWorkMinutes)}
          </Text>
          <View style={{ width: COL.flextime }}>
            <FlexValue value={statistics.flextimeBalance} />
          </View>
          <Text style={{ width: COL.spacer }} />
        </View>

        {/* Compact summary — single row of key stats */}
        <View
          style={{
            flexDirection: "row",
            marginTop: 10,
            gap: 20,
          }}
        >
          {[
            { label: "Work", value: String(statistics.entryCounts.work) },
            {
              label: "Vacation",
              value: String(statistics.entryCounts.vacation),
            },
            { label: "Sick", value: String(statistics.entryCounts.sick) },
            {
              label: "Holiday",
              value: String(statistics.entryCounts.holiday),
            },
            {
              label: "Flex days",
              value: String(statistics.entryCounts.flexDays),
            },
            {
              label: "Hours",
              value: formatMinutes(statistics.totalWorkMinutes),
            },
          ].map(({ label, value }) => (
            <View key={label}>
              <Text
                style={{
                  fontFamily: "Helvetica-Bold",
                  fontSize: 6,
                  color: MUTED,
                  textTransform: "uppercase",
                  marginBottom: 1,
                }}
              >
                {label}
              </Text>
              <Text style={{ fontFamily: "Courier", fontSize: 9 }}>
                {value}
              </Text>
            </View>
          ))}
          <View>
            <Text
              style={{
                fontFamily: "Helvetica-Bold",
                fontSize: 6,
                color: MUTED,
                textTransform: "uppercase",
                marginBottom: 1,
              }}
            >
              Flextime
            </Text>
            <Text
              style={{
                fontFamily: "Courier",
                fontSize: 9,
                color:
                  statistics.flextimeBalance > 0
                    ? SUCCESS
                    : statistics.flextimeBalance < 0
                      ? ERROR
                      : undefined,
              }}
            >
              {statistics.flextimeBalance > 0 ? "+" : ""}
              {formatMinutes(statistics.flextimeBalance)}
            </Text>
          </View>
        </View>
      </Page>
    </Document>
  )
}
