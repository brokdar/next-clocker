import { expect, test } from "@playwright/test"

// Also runs against the Docker image (BASE_URL), so it must not assume the
// seeded fixture data: only structure, status codes and titles.

test.describe("routes render", () => {
  test("health endpoint reports ok", async ({ request }) => {
    const res = await request.get("/api/health")
    expect(res.status()).toBe(200)
    expect(await res.json()).toEqual({ status: "ok" })
  })

  test("root redirects to the current month calendar", async ({ page }) => {
    await page.goto("/")
    await expect(page).toHaveURL(/\/calendar\/\d{4}\/\d{1,2}$/)
    await expect(page.getByRole("table")).toBeVisible()
  })

  test("/calendar redirects to the current month", async ({ page }) => {
    await page.goto("/calendar")
    await expect(page).toHaveURL(/\/calendar\/\d{4}\/\d{1,2}$/)
  })

  test("month calendar renders", async ({ page }) => {
    await page.goto("/calendar/2025/1")
    await expect(page).toHaveTitle("January 2025 — Clocker")
    await expect(page.getByRole("table")).toBeVisible()
    await expect(
      page.getByRole("navigation", { name: "Sections" })
    ).toBeVisible()
  })

  test("/statistics redirects to the current year", async ({ page }) => {
    await page.goto("/statistics")
    await expect(page).toHaveURL(/\/statistics\/\d{4}$/)
  })

  test("yearly statistics renders", async ({ page }) => {
    await page.goto("/statistics/2025")
    await expect(page).toHaveTitle("Statistics 2025 — Clocker")
    await expect(page.getByRole("main")).toBeVisible()
  })

  test("settings renders", async ({ page }) => {
    await page.goto("/settings")
    await expect(page).toHaveTitle("Settings — Clocker")
    await expect(page.getByRole("main")).toBeVisible()
  })

  test("unknown route shows the not-found page", async ({ page }) => {
    const res = await page.goto("/does-not-exist")
    expect(res?.status()).toBe(404)
  })

  test("pages render without console errors", async ({ page }) => {
    const errors: string[] = []
    page.on(
      "console",
      (msg) => msg.type() === "error" && errors.push(msg.text())
    )
    page.on("pageerror", (err) => errors.push(err.message))
    for (const path of ["/calendar/2025/1", "/statistics/2025", "/settings"]) {
      await page.goto(path)
      await page.waitForLoadState("networkidle")
    }
    expect(errors).toEqual([])
  })
})
