import { tmpdir } from "os"
import { join } from "path"

/** Port of the e2e server; override to run several suites side by side. */
export const E2E_PORT = Number(process.env.E2E_PORT ?? 3100)

/** Throwaway database directory, wiped and re-seeded on every server start. */
export const E2E_DATA_DIR =
  process.env.E2E_DATA_DIR ?? join(tmpdir(), `clocker-e2e-${E2E_PORT}`)
