import { expect, test } from "@playwright/test"
import { REFERENCE_ENTRIES } from "../fixtures/data"
import {
  clearOwnMonth,
  entryUrl,
  listMonth,
  travelLog,
  withoutIds,
  workLog,
} from "./helpers"

test.beforeEach(async ({ request }) => {
  await clearOwnMonth(request)
})

test.afterEach(async ({ request }) => {
  await clearOwnMonth(request)
})

test.describe("entries CRUD", () => {
  test("creates, reads, updates and deletes a day", async ({ request }) => {
    const day = "2025-08-04"
    const created = await request.post(entryUrl(day), {
      data: { type: "work", logs: [workLog("08:00", "16:30", 30, "office")] },
    })
    expect(created.status()).toBe(201)
    const body = await created.json()
    expect(body.logs[0].id).toEqual(expect.any(Number))
    expect(withoutIds(body)).toEqual({
      day,
      type: "work",
      logs: [workLog("08:00", "16:30", 30, "office")],
      note: null,
      acknowledgedViolations: null,
    })

    const read = await request.get(entryUrl(day))
    expect(read.status()).toBe(200)
    expect(await read.json()).toEqual(body)

    const updated = await request.patch(entryUrl(day), {
      data: {
        type: "work",
        logs: [
          workLog("09:00", "12:00", 0, "home"),
          workLog("12:30", "18:00", 15, "home"),
        ],
      },
    })
    expect(updated.status()).toBe(200)
    const after = withoutIds(await (await request.get(entryUrl(day))).json())
    expect(after.logs).toEqual([
      workLog("09:00", "12:00", 0, "home"),
      workLog("12:30", "18:00", 15, "home"),
    ])

    const deleted = await request.delete(entryUrl(day))
    expect(deleted.status()).toBe(204)
    expect((await request.get(entryUrl(day))).status()).toBe(404)
  })

  test("changing the type to vacation replaces the logs", async ({
    request,
  }) => {
    const day = "2025-08-05"
    await request.post(entryUrl(day), {
      data: { type: "work", logs: [workLog("08:00", "16:30", 30, "home")] },
    })
    const res = await request.patch(entryUrl(day), {
      data: { type: "vacation" },
    })
    expect(res.status()).toBe(200)
    const entry = await (await request.get(entryUrl(day))).json()
    expect(entry.type).toBe("vacation")
    expect(entry.logs).toEqual([])
  })

  test("keeps travel logs and their countsAsWork flag", async ({ request }) => {
    const day = "2025-08-06"
    const logs = [
      workLog("08:00", "15:30", 30, "customer"),
      travelLog("16:00", "17:30", true),
    ]
    expect(
      (
        await request.post(entryUrl(day), { data: { type: "work", logs } })
      ).status()
    ).toBe(201)
    const entry = await (await request.get(entryUrl(day))).json()
    expect(withoutIds(entry).logs).toEqual(logs)
  })

  test("unknown and empty days are 404", async ({ request }) => {
    const get = await request.get(entryUrl("2025-08-20"))
    expect(get.status()).toBe(404)
    expect(await get.json()).toEqual({ error: "Entry not found" })

    const del = await request.delete(entryUrl("2025-08-20"))
    expect(del.status()).toBe(404)
    expect(await del.json()).toEqual({ error: "Entry not found" })
  })

  // POST/PATCH build the entry from body.type and body.logs only
  // (app/api/v1/entries/[date]/route.ts:50-56 and :91-97): a note sent by the
  // client is dropped, and PATCH on a day that has a note wipes it, because
  // the repository saves `note ?? null`.
  test.fixme("stores the note sent with an entry", async ({ request }) => {
    const day = "2025-08-07"
    await request.post(entryUrl(day), {
      data: { type: "vacation", note: "Summer break" },
    })
    const entry = await (await request.get(entryUrl(day))).json()
    expect(entry.note).toBe("Summer break")
  })
})

test.describe("listing a month", () => {
  test("returns the reference month with holidays, sorted", async ({
    request,
  }) => {
    const entries = await listMonth(request, 2025, 1)
    const reference = REFERENCE_ENTRIES.filter((e) =>
      e.day.startsWith("2025-01")
    )
    const expectedDays = [
      ...reference.map((e) => e.day),
      "2025-01-01",
      "2025-01-06",
    ].sort()

    expect(entries.map((e) => e.day)).toEqual(expectedDays)
    expect(entries.find((e) => e.day === "2025-01-01")?.type).toBe("holiday")

    // Spot-check one day in full against the fixture
    const travelDay = entries.find((e) => e.day === "2025-01-08")!
    const fixture = reference.find((e) => e.day === "2025-01-08")!
    expect(withoutIds(travelDay)).toEqual({
      ...fixture,
      acknowledgedViolations: null,
    })
  })

  test("returns only the requested month", async ({ request }) => {
    await request.post(entryUrl("2025-08-11"), { data: { type: "sick" } })
    await request.post(entryUrl("2025-08-12"), {
      data: { type: "work", logs: [workLog("08:00", "16:30", 30, "office")] },
    })
    const entries = await listMonth(request, 2025, 8)
    expect(entries.map((e) => [e.day, e.type])).toEqual([
      ["2025-08-11", "sick"],
      ["2025-08-12", "work"],
    ])
    expect(await listMonth(request, 2025, 9)).toEqual([])
  })
})

test.describe("copying a day", () => {
  const source = "2025-08-18"
  const target = "2025-08-19"
  const logs = [
    workLog("08:00", "12:00", 0, "customer"),
    workLog("12:30", "16:30", 0, "customer"),
    travelLog("17:00", "18:00", false),
  ]

  test("copies type and time logs onto another day", async ({ request }) => {
    await request.post(entryUrl(source), { data: { type: "work", logs } })
    const res = await request.post(
      `${entryUrl(target)}/copy?source_date=${source}`
    )
    expect(res.status()).toBe(201)
    const copy = await (await request.get(entryUrl(target))).json()
    expect(copy.type).toBe("work")
    expect(
      copy.logs.map((l: { start: string; end: string; type: string }) => [
        l.type,
        l.start,
        l.end,
      ])
    ).toEqual(logs.map((l) => [l.type, l.start, l.end]))
    // Source stays untouched
    expect(
      withoutIds(await (await request.get(entryUrl(source))).json()).logs
    ).toEqual(logs)
  })

  // The copy route maps logs without `location`
  // (app/api/v1/entries/[date]/copy/route.ts:47-53), so the copied work logs
  // lose their location; the UI's copy (repository.transfer) keeps it.
  test.fixme("keeps the work locations of the copied logs", async ({
    request,
  }) => {
    await request.post(entryUrl(source), { data: { type: "work", logs } })
    await request.post(`${entryUrl(target)}/copy?source_date=${source}`)
    const copy = await (await request.get(entryUrl(target))).json()
    expect(withoutIds(copy).logs).toEqual(logs)
  })

  test("copying a non-work day", async ({ request }) => {
    await request.post(entryUrl(source), { data: { type: "vacation" } })
    const res = await request.post(
      `${entryUrl(target)}/copy?source_date=${source}`
    )
    expect(res.status()).toBe(201)
    expect((await res.json()).type).toBe("vacation")
  })

  test("rejects a missing or invalid source", async ({ request }) => {
    const missing = await request.post(`${entryUrl(target)}/copy`)
    expect(missing.status()).toBe(400)
    expect(await missing.json()).toEqual({
      error: "source_date query parameter required",
    })

    const invalid = await request.post(
      `${entryUrl(target)}/copy?source_date=18.08.2025`
    )
    expect(invalid.status()).toBe(400)
    expect(await invalid.json()).toEqual({
      error: "Invalid source date format",
    })

    const badTarget = await request.post(
      `/api/v1/entries/tomorrow/copy?source_date=${source}`
    )
    expect(badTarget.status()).toBe(400)
    expect(await badTarget.json()).toEqual({ error: "Invalid target date" })

    const empty = await request.post(
      `${entryUrl(target)}/copy?source_date=2025-08-20`
    )
    expect(empty.status()).toBe(404)
    expect(await empty.json()).toEqual({ error: "Source entry not found" })
    expect((await request.get(entryUrl(target))).status()).toBe(404)
  })
})

test.describe("batch vacation", () => {
  // 2025-08-11 (Mon) … 2025-08-17 (Sun); 08-13 already has a sick day
  const range = { startDate: "2025-08-11", endDate: "2025-08-17" }
  const preview = (start: string, end: string) =>
    `/api/entries/batch/vacation/preview?start_date=${start}&end_date=${end}`

  test("preview lists free workdays, batch books them", async ({ request }) => {
    await request.post(entryUrl("2025-08-13"), { data: { type: "sick" } })
    const free = ["2025-08-11", "2025-08-12", "2025-08-14", "2025-08-15"]

    const before = await request.get(preview(range.startDate, range.endDate))
    expect(before.status()).toBe(200)
    expect(await before.json()).toEqual({
      availableDates: free,
      availableCount: 4,
    })

    const res = await request.post("/api/v1/entries/batch/vacation", {
      data: range,
    })
    expect(res.status()).toBe(201)
    expect(await res.json()).toEqual({ created: 4, dates: free })

    const entries = await listMonth(request, 2025, 8)
    expect(entries.map((e) => [e.day, e.type])).toEqual([
      ["2025-08-11", "vacation"],
      ["2025-08-12", "vacation"],
      ["2025-08-13", "sick"],
      ["2025-08-14", "vacation"],
      ["2025-08-15", "vacation"],
    ])

    const afterwards = await request.get(
      preview(range.startDate, range.endDate)
    )
    expect(await afterwards.json()).toEqual({
      availableDates: [],
      availableCount: 0,
    })
  })

  test("a weekend-only range books nothing", async ({ request }) => {
    const res = await request.post("/api/v1/entries/batch/vacation", {
      data: { startDate: "2025-08-16", endDate: "2025-08-17" },
    })
    expect(res.status()).toBe(201)
    expect(await res.json()).toEqual({ created: 0, dates: [] })
  })

  test("rejects invalid ranges", async ({ request }) => {
    const reversed = await request.post("/api/v1/entries/batch/vacation", {
      data: { startDate: "2025-08-15", endDate: "2025-08-11" },
    })
    expect(reversed.status()).toBe(400)
    expect(await reversed.json()).toEqual({
      error: "Start date must be before or equal to end date",
    })

    const badFormat = await request.post("/api/v1/entries/batch/vacation", {
      data: { startDate: "2025-8-11", endDate: "2025-08-15" },
    })
    expect(badFormat.status()).toBe(400)
    expect(await badFormat.json()).toEqual({
      error: "Must be YYYY-MM-DD format",
    })

    const missing = await request.post("/api/v1/entries/batch/vacation", {
      data: { startDate: "2025-08-11" },
    })
    expect(missing.status()).toBe(400)

    expect(await listMonth(request, 2025, 8)).toEqual([])
  })

  test("preview rejects invalid ranges", async ({ request }) => {
    const missing = await request.get(
      "/api/entries/batch/vacation/preview?start_date=2025-08-11"
    )
    expect(missing.status()).toBe(400)
    expect(await missing.json()).toEqual({
      error: "start_date and end_date required",
    })

    const badFormat = await request.get(preview("2025-08-11", "15.08.2025"))
    expect(badFormat.status()).toBe(400)
    expect(await badFormat.json()).toEqual({ error: "Invalid date format" })

    const reversed = await request.get(preview("2025-08-15", "2025-08-11"))
    expect(reversed.status()).toBe(400)
    expect(await reversed.json()).toEqual({
      error: "start_date must be <= end_date",
    })
  })
})

test.describe("validation", () => {
  const day = "2025-08-21"

  const invalidPayloads: [string, unknown, string][] = [
    ["unknown entry type", { type: "party" }, "Invalid option"],
    [
      "time logs on a vacation day",
      { type: "vacation", logs: [workLog("08:00", "12:00", 0)] },
      "Only work entries can have time logs",
    ],
    [
      "end before start",
      { type: "work", logs: [workLog("16:00", "08:00", 0)] },
      "Start time must be before end time",
    ],
    [
      "time not in HH:MM",
      { type: "work", logs: [workLog("8:00", "16:00", 0)] },
      "Must be HH:MM format",
    ],
    [
      "pause longer than the log",
      { type: "work", logs: [workLog("08:00", "09:00", 90)] },
      "Pause cannot exceed the log duration",
    ],
    [
      "negative pause",
      { type: "work", logs: [workLog("08:00", "16:00", -5)] },
      "Pause cannot be negative",
    ],
    [
      "unknown location",
      {
        type: "work",
        logs: [{ ...workLog("08:00", "16:00", 0), location: "beach" }],
      },
      "Invalid option",
    ],
    [
      "open-ended travel",
      {
        type: "work",
        logs: [{ ...travelLog("08:00", "09:00", true), end: null }],
      },
      "Only work logs can be open-ended (no end time)",
    ],
    [
      "overlapping logs",
      {
        type: "work",
        logs: [workLog("08:00", "12:00", 0), workLog("11:00", "15:00", 0)],
      },
      "Time logs must not overlap",
    ],
  ]

  for (const [name, payload, message] of invalidPayloads) {
    test(`rejects ${name}`, async ({ request }) => {
      for (const res of [
        await request.post(entryUrl(day), { data: payload }),
        await request.patch(entryUrl(day), { data: payload }),
      ]) {
        expect(res.status()).toBe(400)
        expect((await res.json()).error).toContain(message)
      }
      expect((await request.get(entryUrl(day))).status()).toBe(404)
    })
  }

  test("rejects a malformed date in the path", async ({ request }) => {
    for (const res of [
      await request.get(entryUrl("2025-8-21")),
      await request.post(entryUrl("21.08.2025"), { data: { type: "sick" } }),
      await request.patch(entryUrl("today"), { data: { type: "sick" } }),
      await request.delete(entryUrl("2025-08")),
    ]) {
      expect(res.status()).toBe(400)
      expect(await res.json()).toEqual({ error: "Must be YYYY-MM-DD format" })
    }
  })

  test("rejects an invalid month listing", async ({ request }) => {
    for (const query of [
      "",
      "?year=2025",
      "?year=2025&month=13",
      "?year=1999&month=1",
      "?year=abc&month=1",
    ]) {
      const res = await request.get(`/api/v1/entries${query}`)
      expect(res.status(), query).toBe(400)
      expect((await res.json()).error, query).toEqual(expect.any(String))
    }
  })

  // request.json() throws on a non-JSON body and the catch-all answers 500
  // "Failed to create entry" (app/api/v1/entries/[date]/route.ts:50,72-76);
  // a malformed request body is a client error.
  test.fixme("rejects a body that is not JSON with 400", async ({
    request,
  }) => {
    const res = await request.post(entryUrl(day), {
      headers: { "content-type": "application/json" },
      // A Buffer is sent verbatim; a string would be JSON-encoded
      data: Buffer.from("{not json"),
    })
    expect(res.status()).toBe(400)
  })
})
