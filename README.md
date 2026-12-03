# Clocker

[![CI](https://github.com/brokdar/next-clocker/actions/workflows/ci.yml/badge.svg)](https://github.com/brokdar/next-clocker/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/brokdar/next-clocker?sort=semver)](https://github.com/brokdar/next-clocker/releases)
[![Docker](https://img.shields.io/badge/ghcr.io-next--clocker-2496ED?logo=docker&logoColor=white)](https://github.com/brokdar/next-clocker/pkgs/container/next-clocker)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

> Self-hosted time tracking for German flextime (Gleitzeit), with working-time compliance checks (ArbZG) built in.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/calendar-dark.png">
  <img alt="Clocker month calendar with flextime balance, compliance banner and daily entries" src="docs/images/calendar-light.png">
</picture>

Clocker is a personal, single-user tracker. It answers two questions at a glance: _what is my flextime balance?_ and _do my working days follow the rules?_ It is the successor of [brokdar/clocker](https://github.com/brokdar/clocker), rebuilt with Next.js.

## Features

- **Fast daily logging**: open a day in the side drawer and add work or travel logs with start, end, pause and location (home, office, customer). Open-ended logs are supported.
- **Flextime you can trust**: each day is compared with your standard day, and the balance adds up across the month and year, derived exactly from your logs.
- **Compliance checks**: maximum daily hours, mandatory breaks (30 min after 6h, 45 min after 9h) and the 11h rest period between days. Problems show up right away and must be acknowledged before saving.
- **Entry types**: work, vacation, public holiday, sick leave and flextime days. Travel counts as working time only when you mark it.
- **Public holidays**: loaded automatically for your federal state.
- **Keyboard-first catch-up**: step through days with the arrow keys, copy, cut and paste days, drag and drop to move or copy, undo any change, and book vacation, sick or flextime for a whole date range.
- **Yearly statistics**: a year calendar, the flextime trend, how your time splits across locations, a monthly breakdown and a travel summary.
- **PDF reports**: monthly and yearly reports for your own records.
- **Backup and restore**: download the SQLite database from Settings, or restore one.
- **REST API**: entries and statistics are also available over a JSON API.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/drawer-dark.png">
  <img alt="Entry drawer with two time logs, a note and the day's flextime" src="docs/images/drawer-light.png">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/statistics-dark.png">
  <img alt="Yearly statistics with a year calendar and compliance summary" src="docs/images/statistics-light.png">
</picture>

## Quick start

Run the published image and keep your data in a volume:

```bash
docker run -d --name clocker \
  -p 3000:3000 \
  -v clocker-data:/app/data \
  --restart unless-stopped \
  ghcr.io/brokdar/next-clocker:latest
```

Then open [http://localhost:3000](http://localhost:3000).

Or use Docker Compose with the [`docker-compose.yml`](docker-compose.yml) in this repository:

```bash
docker compose up -d            # pull the published image
docker compose up -d --build    # or build from source
```

Images are published for `linux/amd64` and `linux/arm64`. Besides `latest`, each release is tagged by version, for example `0.2.0` and `0.2`.

> [!WARNING]
> Clocker has no login. It is meant for your own machine or home network. Do not expose it to the internet unless a reverse proxy handles authentication in front of it.

> [!TIP]
> All data lives in one SQLite file in the `/app/data` volume. Back up that volume, or use **Settings → Backup** to download a copy.

## Configuration

| Variable    | Default     | Description                                                     |
| ----------- | ----------- | --------------------------------------------------------------- |
| `PORT`      | `3000`      | HTTP port                                                       |
| `HOSTNAME`  | `0.0.0.0`   | Interface to bind to                                            |
| `DATA_DIR`  | `/app/data` | Directory for the SQLite database (`clocker.db`)                |
| `LOG_LEVEL` | `info`      | Pino log level: `trace`, `debug`, `info`, `warn`, `error`       |
| `MOCK_DATA` | `false`     | `true` uses a separate `clocker-mock.db` seeded with demo data  |

Working-time rules are set in the app under **Settings**: standard and maximum day, break thresholds, rest period, default pause and federal state.

Database migrations run automatically on startup.

## Migrating from the legacy Clocker

If you used the Python version, [brokdar/clocker](https://github.com/brokdar/clocker), you can carry your data over:

```bash
bun install
bun run db:migrate                                    # creates data/clocker.db with the new schema
bun scripts/migrate-legacy.ts /path/to/old/clocker.db # copies entries and time logs
```

Then restore `data/clocker.db` through **Settings → Backup**, or copy it into your Docker volume. If the target database already has entries, the script stops; pass `--force` to replace them.

## Development

Prerequisites: [Bun](https://bun.sh) and Node.js 22.

```bash
bun install
bun run dev        # http://localhost:3000, uses data/clocker.db
bun run dev:mock   # same, with a seeded demo database
```

| Command                 | Purpose                                          |
| ----------------------- | ------------------------------------------------ |
| `bun run build`         | Production build (Next.js standalone output)     |
| `bun run lint`          | ESLint                                           |
| `bun run format`        | Format with Prettier                             |
| `bun run format:check`  | Check formatting                                 |
| `bun run typecheck`     | TypeScript, no emit                              |
| `bun run test`          | Unit tests (Vitest)                              |
| `bun run test:coverage` | Unit tests with coverage                         |
| `bun run test:e2e`      | End-to-end tests (Playwright)                    |
| `bun run db:generate`   | Generate a migration after schema changes        |
| `bun run db:migrate`    | Apply migrations to `data/clocker.db`            |
| `bun run db:studio`     | Browse the database in Drizzle Studio            |
| `bun run screenshots`   | Regenerate the README screenshots from demo data |

**Stack:** Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · shadcn/ui · Drizzle ORM · SQLite (better-sqlite3) · Pino

## Testing

Unit tests cover the business logic: duration and pause calculation, flextime and compliance rules, validation schemas, server actions and the repository.

The end-to-end suite runs the production build against a fresh database. That database is seeded with fixed dummy data from [`e2e/fixtures/data.ts`](e2e/fixtures/data.ts), whose expected values are worked out by hand. The suite is split into chunks, one Playwright project per folder in `e2e/`:

```bash
bun run build
bunx playwright install chromium            # first time only
bun run test:e2e                            # every chunk, each on a fresh server (like CI)
bun run test:e2e compliance flextime        # selected chunks
bun run test:e2e:ui                         # interactive mode
```

Chunks: `smoke`, `navigation`, `entry-drawer`, `compliance`, `calendar-ops`, `flextime`, `statistics`, `settings`, `backup`, `api-reports`, `a11y` (axe) and `visual`.

> [!NOTE]
> Visual baselines are generated on the CI runner, because rendering differs between platforms. To update them, run the **Update visual snapshots** workflow on your branch.

On every pull request, CI runs lint, format, type checks, unit tests, the production build and every e2e chunk in parallel. It also builds the Docker image and runs the smoke tests against the container. One aggregate check, `CI success`, gates merging.

## API

| Endpoint                              | Methods                       | Description                                  |
| ------------------------------------- | ----------------------------- | -------------------------------------------- |
| `/api/v1/entries?year=&month=`        | `GET`                         | Entries of a month                           |
| `/api/v1/entries/{date}`              | `GET` `POST` `PATCH` `DELETE` | Read, create, update or delete one day       |
| `/api/v1/entries/{date}/copy`         | `POST`                        | Copy a day to another date                   |
| `/api/v1/entries/batch/vacation`      | `POST`                        | Book a date range as vacation                |
| `/api/v1/statistics?year=`            | `GET`                         | Flextime, counts and compliance for a year   |
| `/api/reports/monthly/{year}/{month}` | `GET`                         | Monthly PDF report                           |
| `/api/reports/yearly/{year}`          | `GET`                         | Yearly PDF report                            |
| `/api/backup`                         | `GET` `POST`                  | Download or restore the SQLite database      |
| `/api/health`                         | `GET`                         | Health check, used by the Docker healthcheck |

Dates use `YYYY-MM-DD` and times use `HH:MM`, with no time zones.

## Releasing

Releases are cut by pushing a version tag:

```bash
# 1. bump "version" in package.json, e.g. to 0.2.0
git commit -am "chore: release v0.2.0"
git tag v0.2.0
git push origin main --tags
```

The [release workflow](.github/workflows/release.yml) first checks that the tag matches `package.json`. It then runs the full CI gate on the tagged commit, builds the image for amd64 and arm64 on native runners, and publishes it to `ghcr.io/brokdar/next-clocker` with provenance and an SBOM. Finally, it creates a GitHub Release with generated notes. Tags with a suffix, such as `v0.2.0-rc.1`, are published as pre-releases and do not move `latest`.
