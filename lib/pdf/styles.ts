import { StyleSheet } from "@react-pdf/renderer"
import type { EntryType } from "@/lib/types"

// Light-mode hex tokens from globals.css (PDF is always "light")
export const ENTRY_COLORS: Record<EntryType, { bg: string; text: string }> = {
  work: { bg: "#cee8ff", text: "#3D5A80" },
  vacation: { bg: "#c9e8e7", text: "#1a6e6a" },
  holiday: { bg: "#d7c8e9", text: "#6f42a4" },
  sick: { bg: "#f3d1be", text: "#97461c" },
  flextime: { bg: "#d4d4f7", text: "#4338ca" },
}

export const WEEKEND_BG = "#e9edf0"
export const SUCCESS = "#16a34a"
export const ERROR = "#dc2626"
export const PRIMARY = "#007595" // oklch(0.52 0.105 223.128)
export const MUTED = "#71717a"
export const BORDER = "#e4e4e7"

export const ENTRY_TYPE_LABELS: Record<EntryType, string> = {
  work: "Work",
  vacation: "Vacation",
  holiday: "Holiday",
  sick: "Sick",
  flextime: "Flex",
}

export const s = StyleSheet.create({
  page: {
    padding: 40,
    fontFamily: "Helvetica",
    fontSize: 9,
  },
  header: {
    fontSize: 18,
    fontFamily: "Helvetica-Bold",
    marginBottom: 16,
    color: "#18181b",
  },
  subheader: {
    fontSize: 11,
    fontFamily: "Helvetica-Bold",
    marginBottom: 8,
    marginTop: 16,
    color: "#18181b",
  },
  // Table
  tableHeader: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#18181b",
    paddingBottom: 4,
    marginBottom: 2,
  },
  tableRow: {
    flexDirection: "row",
    paddingVertical: 3,
    borderBottomWidth: 0.5,
    borderBottomColor: BORDER,
  },
  cell: {
    fontFamily: "Courier",
  },
  cellRight: {
    fontFamily: "Courier",
    textAlign: "right",
  },
  headerCell: {
    fontFamily: "Helvetica-Bold",
    fontSize: 8,
    color: MUTED,
    textTransform: "uppercase",
  },
  headerCellRight: {
    fontFamily: "Helvetica-Bold",
    fontSize: 8,
    color: MUTED,
    textTransform: "uppercase",
    textAlign: "right",
  },
  // Badge
  badge: {
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 3,
    fontSize: 8,
    textAlign: "center",
  },
  // Summary
  summaryRow: {
    flexDirection: "row",
    paddingVertical: 3,
  },
  summaryLabel: {
    fontFamily: "Helvetica-Bold",
    fontSize: 9,
    color: MUTED,
    width: 100,
  },
  summaryValue: {
    fontFamily: "Courier",
    fontSize: 9,
  },
  // Footer
  footerRow: {
    flexDirection: "row",
    paddingVertical: 4,
    borderTopWidth: 1,
    borderTopColor: "#18181b",
    marginTop: 2,
  },
})
