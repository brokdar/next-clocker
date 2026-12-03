import {
  expect,
  test as base,
  type APIRequestContext,
  type Locator,
  type Page,
} from "@playwright/test"

export { expect }

export type Location = "home" | "office" | "customer"

export interface LogSpec {
  type?: "work" | "travel"
  start: string
  end: string | null
  pause: number
  countsAsWork?: boolean
  location?: Location | null
}

/** Delete the entries of the given days through the REST API (missing is fine). */
export async function clearDays(request: APIRequestContext, days: string[]) {
  for (const day of days) {
    const res = await request.delete(`/api/v1/entries/${day}`)
    expect([204, 404], `DELETE ${day}`).toContain(res.status())
  }
}

/**
 * `claimDays(...days)` wipes the given days before the test touches them and
 * again after it finishes, so tests are independent of order and of repeats
 * against the same database (`--repeat-each`).
 */
export const test = base.extend<{
  claimDays: (...days: string[]) => Promise<void>
}>({
  claimDays: async ({ request }, provide) => {
    const claimed: string[] = []
    await provide(async (...days) => {
      claimed.push(...days)
      await clearDays(request, days)
    })
    await clearDays(request, claimed)
  },
})

/** Store an entry directly through the REST API (test setup only). */
export async function seedEntry(
  request: APIRequestContext,
  day: string,
  type: "work" | "vacation" | "sick" | "flextime",
  logs: LogSpec[] = []
) {
  const res = await request.post(`/api/v1/entries/${day}`, {
    data: {
      type,
      logs: logs.map((l) => ({
        type: l.type ?? "work",
        start: l.start,
        end: l.end,
        pause: l.pause,
        countsAsWork: l.countsAsWork ?? false,
        location: l.location ?? null,
      })),
    },
  })
  expect(res.status(), `seed ${day}`).toBe(201)
}

function date(day: string) {
  return new Date(`${day}T00:00:00`)
}

/** "Mon 3", as used in the row's accessible name */
/** "Mon 3": the visible date text the row control's name starts with */
function rowLabel(day: string) {
  const weekday = date(day).toLocaleDateString("en-US", { weekday: "short" })
  return `${weekday} ${Number(day.slice(8))}`
}

/** "Monday, March 3, 2025", the drawer's title */
export function drawerTitle(day: string) {
  return date(day).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  })
}

/** The row's date control: "Mon 3: Work[, compliance issue]" */
export function dayButton(page: Page, day: string) {
  return page.getByRole("button", {
    name: new RegExp(`^${rowLabel(day)}:`),
  })
}

export function dayRow(page: Page, day: string) {
  return page.getByRole("row").filter({ has: dayButton(page, day) })
}

/** Cells of a calendar row, by column */
export function rowCells(page: Page, day: string) {
  const cells = dayRow(page, day).getByRole("cell")
  return {
    type: cells.nth(1),
    location: cells.nth(2),
    duration: cells.nth(3),
    flextime: cells.nth(4),
    note: cells.nth(5),
  }
}

export function drawerFor(page: Page, day: string) {
  return page.getByRole("dialog", { name: drawerTitle(day), exact: true })
}

/** Click a day's row and wait until its entry has loaded into the drawer. */
export async function openDay(page: Page, day: string) {
  await dayButton(page, day).click()
  const drawer = drawerFor(page, day)
  await expect(
    drawer.getByRole("combobox", { name: "Entry type" })
  ).toBeVisible()
  return drawer
}

export async function selectOption(
  scope: Locator,
  combobox: string,
  option: string
) {
  await scope.getByRole("combobox", { name: combobox, exact: true }).click()
  await scope.page().getByRole("option", { name: option, exact: true }).click()
}

/** Collapsed log rows in the drawer; their names start with the start time. */
export function logRows(drawer: Locator) {
  return drawer.getByRole("button", { name: /^\d{2}:\d{2}/ })
}

/** Fill the (single) expanded log editor. */
export async function fillExpandedLog(drawer: Locator, log: Partial<LogSpec>) {
  if (log.start !== undefined) {
    await drawer.getByLabel("Start", { exact: true }).fill(log.start)
  }
  if (log.end !== undefined) {
    await drawer.getByLabel("End", { exact: true }).fill(log.end ?? "")
  }
  if (log.pause !== undefined) {
    await drawer.getByLabel("Pause (min)").fill(String(log.pause))
  }
}

/** Add a log via the "Add time log" / "Add from HH:MM" button and fill it. */
export async function addLog(drawer: Locator, log: LogSpec) {
  const index = await logRows(drawer).count()
  await drawer.getByRole("button", { name: /^Add (time log|from )/ }).click()
  await expect(logRows(drawer)).toHaveCount(index + 1)
  const n = index + 1
  if (log.type === "travel") {
    await selectOption(drawer, `Log ${n} type`, "Travel")
  }
  await fillExpandedLog(drawer, log)
  if (log.location) {
    const label = log.location[0].toUpperCase() + log.location.slice(1)
    await selectOption(drawer, `Log ${n} location`, label)
  }
  if (log.countsAsWork) {
    await drawer.getByRole("switch", { name: "Counts as work time" }).check()
  }
}

/** Click Save and wait for the success toast and the drawer to close. */
export async function saveDrawer(
  page: Page,
  drawer: Locator,
  toast: string
): Promise<void> {
  await drawer.getByRole("button", { name: "Save", exact: true }).click()
  await expect(page.getByText(toast, { exact: true })).toBeVisible()
  await expect(drawer).toBeHidden()
}

/** Whether the day has a stored entry, read through the REST API. */
export async function hasEntry(request: APIRequestContext, day: string) {
  const res = await request.get(`/api/v1/entries/${day}`)
  expect([200, 404], `GET ${day}`).toContain(res.status())
  return res.status() === 200
}

/** The drawer's violation panel heading */
export function violationsPanel(drawer: Locator) {
  return drawer.getByText("Compliance violations: confirm each to save", {
    exact: true,
  })
}

/** One acknowledgement checkbox per violation, named by its details text */
export function violationBoxes(drawer: Locator) {
  return drawer.getByRole("checkbox")
}

export const BLOCKED_TOAST =
  "Please acknowledge all compliance violations before saving"
