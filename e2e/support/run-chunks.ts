/**
 * Run e2e chunks the way CI does: one Playwright invocation per chunk, each
 * with its own freshly seeded server, so chunks never see each other's writes.
 *
 *   bun run test:e2e                     # every chunk
 *   bun run test:e2e compliance flextime # selected chunks
 *   bun run test:e2e -- --headed         # extra args go to Playwright
 */
import { spawnSync } from "child_process"
import { CHUNKS } from "../../playwright.config"

const args = process.argv.slice(2)
const separator = args.indexOf("--")
const names = separator === -1 ? args : args.slice(0, separator)
const extra = separator === -1 ? [] : args.slice(separator + 1)

const unknown = names.filter((n) => !(CHUNKS as readonly string[]).includes(n))
if (unknown.length > 0) {
  console.error(`Unknown chunk(s): ${unknown.join(", ")}`)
  console.error(`Available: ${CHUNKS.join(", ")}`)
  process.exit(1)
}

const selected = names.length > 0 ? names : [...CHUNKS]
const failed: string[] = []

for (const chunk of selected) {
  console.log(`\n▶ ${chunk}`)
  const result = spawnSync(
    "bunx",
    ["playwright", "test", `--project=${chunk}`, ...extra],
    { stdio: "inherit" }
  )
  if (result.status !== 0) failed.push(chunk)
}

console.log(
  failed.length === 0
    ? `\n✔ ${selected.length} chunk(s) passed`
    : `\n✘ Failed: ${failed.join(", ")}`
)
process.exit(failed.length === 0 ? 0 : 1)
