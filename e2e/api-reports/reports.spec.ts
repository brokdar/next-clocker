import { expect, test, type APIResponse } from "@playwright/test"

async function expectPdf(res: APIResponse, filename: string) {
  expect(res.status()).toBe(200)
  expect(res.headers()["content-type"]).toBe("application/pdf")
  expect(res.headers()["content-disposition"]).toBe(
    `attachment; filename="${filename}"`
  )
  const body = await res.body()
  expect(body.subarray(0, 5).toString("latin1")).toBe("%PDF-")
  expect(body.subarray(-1024).toString("latin1")).toContain("%%EOF")
  // A real report with text and tables, not an empty shell
  expect(body.length).toBeGreaterThan(2_000)
  expect(body.length).toBeLessThan(5_000_000)
  return body
}

test.describe("PDF reports", () => {
  test("monthly report for January 2025", async ({ request }) => {
    await expectPdf(
      await request.get("/api/reports/monthly/2025/1"),
      "January-2025.pdf"
    )
  })

  test("monthly report for a month without entries", async ({ request }) => {
    await expectPdf(
      await request.get("/api/reports/monthly/2025/11"),
      "November-2025.pdf"
    )
  })

  test("yearly report for 2025", async ({ request }) => {
    await expectPdf(
      await request.get("/api/reports/yearly/2025"),
      "2025-Report.pdf"
    )
  })

  test("yearly report for an empty year", async ({ request }) => {
    await expectPdf(
      await request.get("/api/reports/yearly/2024"),
      "2024-Report.pdf"
    )
  })

  test("download links point at the reports", async ({ page }) => {
    await page.goto("/calendar/2025/1")
    await expect(
      page.getByRole("link", { name: "Download monthly report" })
    ).toHaveAttribute("href", "/api/reports/monthly/2025/1")
    await page.goto("/statistics/2025")
    await expect(
      page.getByRole("link", { name: "Download yearly report" })
    ).toHaveAttribute("href", "/api/reports/yearly/2025")
  })

  test("rejects an invalid month", async ({ request }) => {
    for (const path of [
      "2025/0",
      "2025/13",
      "2025/jan",
      "abcd/1",
      "1999/1",
      "2101/1",
    ]) {
      const res = await request.get(`/api/reports/monthly/${path}`)
      expect(res.status(), path).toBe(400)
      expect(res.headers()["content-type"], path).toContain("application/json")
      expect(await res.json(), path).toEqual({ error: "Invalid year or month" })
    }
  })

  test("rejects an invalid year", async ({ request }) => {
    for (const year of ["abcd", "1999", "2101"]) {
      const res = await request.get(`/api/reports/yearly/${year}`)
      expect(res.status(), year).toBe(400)
      expect(await res.json(), year).toEqual({ error: "Invalid year" })
    }
  })
})
