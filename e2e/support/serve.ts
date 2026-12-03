/**
 * Start the production standalone server against a freshly seeded database.
 * Used as Playwright's webServer command: `bun e2e/support/serve.ts`.
 *
 * Expects a build (`bun run build`) or, in CI, the extracted `app` artifact in
 * .next/standalone. Static assets, public/ and migrations are copied into the
 * standalone dir when missing, mirroring the Docker image layout.
 */
import { spawn } from "child_process"
import { cpSync, existsSync } from "fs"
import { join } from "path"
import { seedDatabase } from "../fixtures/seed"
import { E2E_DATA_DIR, E2E_PORT } from "./env"

const root = process.cwd()
const standalone = join(root, ".next", "standalone")

if (!existsSync(join(standalone, "server.js"))) {
  console.error("[e2e] No production build found. Run `bun run build` first.")
  process.exit(1)
}

for (const [from, to] of [
  [join(root, ".next", "static"), join(standalone, ".next", "static")],
  [join(root, "public"), join(standalone, "public")],
  [join(root, "drizzle"), join(standalone, "drizzle")],
]) {
  if (!existsSync(to) && existsSync(from)) cpSync(from, to, { recursive: true })
}

seedDatabase(E2E_DATA_DIR)
console.log(`[e2e] Database seeded in ${E2E_DATA_DIR}`)

const server = spawn("node", ["server.js"], {
  cwd: standalone,
  stdio: "inherit",
  env: {
    ...process.env,
    NODE_ENV: "production",
    PORT: String(E2E_PORT),
    HOSTNAME: "127.0.0.1",
    DATA_DIR: E2E_DATA_DIR,
    LOG_LEVEL: process.env.LOG_LEVEL ?? "warn",
  },
})

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => server.kill(signal))
}
server.on("exit", (code) => process.exit(code ?? 0))
