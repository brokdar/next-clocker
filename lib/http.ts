import { NextResponse } from "next/server"

type JsonBody =
  | { ok: true; body: Record<string, unknown> }
  | { ok: false; response: NextResponse }

/**
 * Parse a request body that must be a JSON object. Malformed JSON, or JSON
 * that isn't an object (null, arrays, strings), is a client error (400),
 * not a server failure.
 */
export async function readJsonObject(request: Request): Promise<JsonBody> {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Request body must be valid JSON" },
        { status: 400 }
      ),
    }
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Request body must be a JSON object" },
        { status: 400 }
      ),
    }
  }
  return { ok: true, body: body as Record<string, unknown> }
}
