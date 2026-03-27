---
name: Calendar view implementation
description: Status and structure of the calendar feature for the Clocker time-tracking app
type: project
---

The calendar view (the primary feature) has been fully built as of 2026-03-26.

**Why:** Converting a Python FastAPI + Jinja2 app to Next.js. The calendar is the main landing screen users see daily.

**How to apply:** When touching calendar files, be aware of the component split between server (page, header, compliance-banner, monthly-summary) and client (calendar-table, calendar-row, flextime-bar). The page server component handles all data fetching including auto-loading of holidays.

Files created:
- `app/page.tsx` — redirects to /calendar
- `app/calendar/page.tsx` — redirects to current year/month
- `app/calendar/[year]/[month]/page.tsx` — main RSC, fetches data, orchestrates layout
- `app/calendar/[year]/[month]/loading.tsx` — skeleton shimmer
- `components/calendar/calendar-header.tsx` — month nav + statistics/settings links (server)
- `components/calendar/compliance-banner.tsx` — violation list with links (server)
- `components/calendar/calendar-table.tsx` — table shell with keyboard shortcuts Ctrl+C/V/Delete (client)
- `components/calendar/calendar-row.tsx` — single day row, click → /entries/[day] (client)
- `components/calendar/flextime-bar.tsx` — 120px bidirectional bar, ±2h cap (pure component)
- `components/calendar/monthly-summary.tsx` — 8-card stats grid (server)

Key data flow: page.tsx builds `allDays` (all calendar days, empty entries for days without data), `flextimeMap` (Record<day, minutes|null>), and `violationDays` string[]. These are passed as serialized props to the client CalendarTable.
