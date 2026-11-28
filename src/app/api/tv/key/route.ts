import { NextResponse } from "next/server";
import { KEY_PATTERN, normalizeKey } from "@/lib/tv/keys";
import { getClient } from "@/server/tv/client";
import { ValidationError } from "@/server/tv/config";
import { handleError, noStore, readJson } from "@/server/tv/http";

export async function POST(request: Request) {
  try {
    const body = await readJson<{ key?: string; count?: number; delay?: number }>(request);
    const key = normalizeKey(String(body.key ?? ""));
    if (!KEY_PATTERN.test(key)) throw new ValidationError(`Invalid key "${body.key}"`);

    const count = Math.min(Math.max(Math.trunc(Number(body.count ?? 1)) || 1, 1), 50);
    const delay = Math.min(Math.max(Number(body.delay ?? 150) || 150, 30), 2000);

    const client = getClient();
    await client.sendKeyRepeated(key, count, delay);
    return NextResponse.json({ ok: true, key, count }, { headers: noStore });
  } catch (err) {
    return handleError(err);
  }
}
