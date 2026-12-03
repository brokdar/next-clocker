import AxeBuilder from "@axe-core/playwright"
import {
  expect,
  type Locator,
  type Page,
  type TestInfo,
} from "@playwright/test"
import type { Result } from "axe-core"

export const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]
const GATING_IMPACTS = new Set(["serious", "critical"])

export const THEMES = ["light", "dark"] as const
export type Theme = (typeof THEMES)[number]

/** Readable one-block-per-rule summary of axe violations. */
export function formatViolations(violations: Result[]): string {
  return violations
    .map((v) => {
      const nodes = v.nodes
        .slice(0, 5)
        .map((n) => {
          const why = n.failureSummary?.split("\n").slice(1).join(" ").trim()
          return `    - ${n.target.join(" ")}${why ? `\n      ${why}` : ""}`
        })
        .join("\n")
      const more =
        v.nodes.length > 5 ? `\n    … ${v.nodes.length - 5} more` : ""
      return `[${v.impact}] ${v.id}: ${v.help}\n  ${v.helpUrl}\n${nodes}${more}`
    })
    .join("\n\n")
}

/** Wait until every CSS animation/transition inside `root` has settled. */
export async function settle(root: Locator) {
  await root.evaluate((el) =>
    Promise.all(
      el.getAnimations({ subtree: true }).map((a) => a.finished.catch(() => {}))
    )
  )
}

/** The page really renders in the requested theme (next-themes class). */
export async function expectTheme(page: Page, theme: Theme) {
  if (theme === "dark")
    await expect(page.locator("html")).toHaveClass(/\bdark\b/)
  else await expect(page.locator("html")).not.toHaveClass(/\bdark\b/)
}

/**
 * Scan the page (WCAG 2.1 A/AA) and fail on serious/critical violations.
 * The full result is attached to the report either way.
 */
export async function expectNoSeriousViolations(
  page: Page,
  testInfo: TestInfo,
  label: string
) {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze()
  await testInfo.attach(`axe-${label}.json`, {
    body: JSON.stringify(results.violations, null, 2),
    contentType: "application/json",
  })
  const gating = results.violations.filter((v) =>
    GATING_IMPACTS.has(v.impact ?? "")
  )
  // Compare the readable summary, so a failure prints it instead of raw JSON
  expect(
    formatViolations(gating),
    `${label}: ${gating.length} serious/critical axe violation(s)`
  ).toBe("")
}
