# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
bun run dev              # Dev server with Turbopack
bun run dev:mock         # Dev with mock data (MOCK_DATA=true, uses data/clocker-mock.db)
bun run build            # Production build
bun run lint             # ESLint
bun run format           # Prettier
bun run typecheck        # TypeScript check (tsc --noEmit)
bun run test             # Vitest (single run)
bun run test:watch       # Vitest watch mode
bun run db:generate      # Generate Drizzle migration from schema changes
bun run db:migrate       # Apply migrations
bun run db:studio        # Drizzle Studio browser UI
```

## Architecture

**Stack**: Next.js 16 (App Router) + React 19 + TypeScript + Tailwind CSS 4 + shadcn/ui (radix-maia style) + Drizzle ORM + SQLite (better-sqlite3)

**Package manager**: Bun

### Data flow

1. **Server Components** (pages) fetch data via `CalendarRepository` (`lib/db/repository.ts`)
2. Data passed as props to **Client Components** (forms, drawers, modals)
3. Mutations go through **Server Actions** (`lib/actions/`) which validate with Zod, write via repository, and call `revalidatePath`
4. REST API routes exist under `app/api/v1/` but the UI uses server actions

### Key layers

- `lib/db/schema.ts` — Drizzle schema: `calendarEntry` (PK: day as "YYYY-MM-DD"), `timeLog` (FK to entry, cascade delete), `settings` (key-value)
- `lib/db/repository.ts` — `CalendarRepository` with sync queries (better-sqlite3)
- `lib/actions/` — Server actions returning `ActionResult<T>` (entries, settings, holidays)
- `lib/services/` — Pure business logic: `time-logger.ts` (duration/pause calc), `statistics.ts` (flextime, compliance checks), `display.ts` (formatting)
- `lib/schemas.ts` — Zod validation schemas with refinements (time ordering, pause limits, open-ended rules)
- `components/calendar/` — Month view, entry drawer, compliance banner, flextime status
- `components/entries/` — Entry form, time log table/rows, range section
- `components/ui/` — shadcn/ui primitives

### Entry types and domain model

- **EntryType**: `work`, `vacation`, `holiday`, `sick`, `flextime`
- **LogType**: `work`, `travel` (travel only counts if `countsAsWork: true`)
- **LocationType**: `home`, `office`, `customer`
- Times stored as `"HH:MM"` strings, dates as `"YYYY-MM-DD"` strings, no timezone handling
- Compliance checks: max work hours (10h), mandatory breaks (30min after 6h), rest period (11h between days)

## Conventions

### Formatting (Prettier)

- No semicolons, double quotes, 2-space indent, trailing commas (es5), 80 char width
- Tailwind class sorting enabled via `prettier-plugin-tailwindcss` (functions: `cn`, `cva`)

### Styling

- OKLch color space for all theme colors via CSS custom properties in `app/globals.css`
- Semantic entry-type tokens: `--entry-work-bg`, `--entry-vacation-bg`, etc.
- Dark mode via `next-themes` (class-based `.dark` selector)
- Use `cn()` from `lib/utils.ts` (clsx + tailwind-merge) for conditional classes
- Use CVA for component variants

### Components

- Server components by default; add `"use client"` only for interactive components
- shadcn/ui components in `components/ui/` — don't modify these directly
- `Sheet` (drawer) pattern for entry creation/editing from calendar view

### Database

- Migrations auto-run on app startup
- `bun run db:generate` after schema changes, then `bun run db:migrate`

### Logging

- Pino with module-scoped loggers: `dbLogger`, `calendarLogger`, `statisticsLogger`, `actionsLogger`
