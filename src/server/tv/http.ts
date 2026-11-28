import { NextResponse } from "next/server";
import { ValidationError } from "./config";
import { TVError } from "./client";

/**
 * Parses a JSON body. Requiring `application/json` means a cross-site form or
 * `fetch(..., {mode: "no-cors"})` cannot drive the TV (those can't send that header
 * without a CORS preflight, which this server never approves).
 */
export async function readJson<T = Record<string, unknown>>(request: Request): Promise<T> {
  const type = request.headers.get("content-type") ?? "";
  if (!type.toLowerCase().startsWith("application/json")) {
    throw new ValidationError("Content-Type must be application/json");
  }
  try {
    const body = await request.json();
    if (body === null || typeof body !== "object") throw new Error();
    return body as T;
  } catch {
    throw new ValidationError("Request body must be a JSON object");
  }
}

export function handleError(err: unknown) {
  if (err instanceof ValidationError) {
    return NextResponse.json({ error: err.message, code: "invalid" }, { status: 400 });
  }
  if (err instanceof TVError) {
    const status =
      err.code === "not_connected" ? 409 : err.code === "busy" ? 409 : err.code === "invalid" ? 400 : 500;
    return NextResponse.json({ error: err.message, code: err.code }, { status });
  }
  console.error("[tv]", err);
  return NextResponse.json({ error: (err as Error).message ?? "Unexpected error" }, { status: 500 });
}

export const noStore = { "Cache-Control": "no-store" };
