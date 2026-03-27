---
name: Clocker architecture
description: Key facts about the Clocker time-tracking app's structure and conventions
type: project
---

Clocker is a Next.js 15 (App Router) time-tracking app backed by SQLite via Drizzle ORM, running server-only via `CalendarRepository`. All config lives in a `settings` DB table; no `.env` overrides for app settings.

**Why:** The user explicitly prefers all config exposed via a settings UI, not env vars or files.

**How to apply:** Never suggest env-var-based configuration for app behaviour; always route settings through `getSettings()`/`updateSettings()` from `lib/actions/settings.ts`.

Key conventions:
- Entry types: `work | vacation | holiday | sick | flextime`
- Only `work` entries can have time logs; only `work` logs can be open-ended (null end)
- `countsAsWork` toggle is travel-log-only
- Server actions are in `lib/actions/` and use the `ActionResult<T>` pattern
- `CalendarRepository` is instantiated directly (no DI container)
- `StatisticsService` takes `StatisticsConfig` in constructor; use `getSettings()` to hydrate it
- Toast notifications use Sonner (`import { toast } from "sonner"`)
- Design system: Roboto body, Figtree headings, Geist Mono for code; Tailwind v4 with OKLCH CSS vars
- `useTransition` is the preferred async pattern for server actions (avoids useState loading flags)
- Vacation batch creation goes through `createVacationBatch` server action; other types iterate via `createEntry`
- Batch preview API: `GET /api/entries/batch/vacation/preview?start_date=&end_date=`
- Statistics page at `/statistics/[year]` uses `CalendarRepository.getByYear()` + `StatisticsService.calculateStatistics()`; month mini-calendar data built server-side as `MonthDayData[]` (day, type, isWeekend) passed to `MonthMiniCalendar` component
- `lib/holidays.ts` has `"server-only"` so `GERMAN_STATES` cannot be imported in client components — inline the array instead
- Settings page at `/settings` renders `SettingsForm` (client component) with `initialSettings` from `getSettings()`; backup at `GET/POST /api/backup`
