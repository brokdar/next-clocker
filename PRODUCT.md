# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

A single person: the owner, a salaried employee in Germany working flextime (Gleitzeit). Clocker is a personal tool, not built for other users. There are no accounts, roles or multi-user cases.

They log time at a desktop computer in two ways:
- **Daily:** at the start or end of a workday, entering that day's time.
- **Catch-up:** filling in several days or a whole week at once.

Phones are not a primary usage scene. The layout should still work there, but no workflow is designed around one.

## Product Purpose

Keep an accurate personal record of working time, so the owner always knows their flextime balance and whether their working days meet German working-time rules. Success means:
- logging a day takes seconds;
- the flextime balance can be trusted;
- compliance problems are visible the moment they happen, not discovered later.

## Positioning

A self-hosted, single-user tracker built around how a German flextime employee actually counts time:
- daily flextime against a standard day, adding up to a year balance;
- compliance checks for the Arbeitszeitgesetz (ArbZG);
- public holidays for the user's federal state;
- work location and travel that may or may not count as work.

It is not a team timesheet, a billing tool, or a SaaS product.

## Operating Context

- Runs self-hosted with Docker. Data lives in a local SQLite file (`/app/data` volume). There is no login and no network service besides the app itself.
- Main workflow: the month calendar (`/calendar/[year]/[month]`). Open a day in the side drawer, add time logs (start, end, pause, work or travel, location), and save. Days can be moved or copied by drag-and-drop, Ctrl+X/C/V, or the drawer, and each change can be undone.
- Catch-up workflow: arrow-key stepping between days in the drawer, keyboard shortcuts, and applying vacation, sick or flextime days to a whole date range.
- Review: the yearly statistics page (`/statistics/[year]`) shows the year calendar, flextime trend, location split, monthly breakdown and travel.
- Monthly and yearly PDF reports are a **personal record**: the owner's own archive and backup if a balance is ever disputed. They are not formally submitted to an employer.
- JSON backup export and import live in Settings.

## Capabilities and Constraints

- Entry types: `work`, `vacation`, `holiday`, `sick`, `flextime`. Log types: `work`, `travel` (travel counts as work only when marked). Locations: `home`, `office`, `customer`.
- Configurable rules, with these defaults:
  - standard day 8h, maximum day 10h;
  - breaks of 30min after 6h and 45min after 9h;
  - 11h minimum rest between days;
  - 45min default pause.
- Compliance violations must be acknowledged before a day with violations can be saved.
- Public holidays are loaded per German federal state and stay on their date: they can be copied but not moved.
- Times are `HH:MM` strings and dates are `YYYY-MM-DD` strings, with no timezone handling.
- The UI is in English, while the domain follows German law and German calendars.
- Mock-data mode (`bun run dev:mock`) exists for development and review.

## Evidence on Hand

- Mock seed data (`lib/db/mock-seed.ts`) gives a realistic year to review.
- There are no testimonials, users or external proof. As a personal tool it needs none, and none should be invented.

## Product Principles

1. **The record must be trustworthy.** Never save the wrong data to a day, never lose an edit silently, and keep every balance exactly derivable from the logs.
2. **Logging must be fast at a desk.** Keyboard-first, few steps, and catch-up across many days without friction.
3. **Compliance is visible, not policed.** Show rule breaks clearly and ask for acknowledgement, but don't block the user from recording what really happened.
4. **Built for one person.** No team, sharing or account features. Complexity has to earn its place in a single person's day.
