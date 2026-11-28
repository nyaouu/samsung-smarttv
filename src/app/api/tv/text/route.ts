import { NextResponse } from "next/server";
import { MAX_TEXT_LENGTH } from "@/lib/tv/keys";
import { getClient } from "@/server/tv/client";
import { ValidationError } from "@/server/tv/config";
import { handleError, noStore, readJson } from "@/server/tv/http";

export async function POST(request: Request) {
  try {
    const { text, enter } = await readJson<{ text?: string; enter?: boolean }>(request);
    const value = String(text ?? "");
    if (!value) throw new ValidationError("text is empty");
    if (value.length > MAX_TEXT_LENGTH) throw new ValidationError(`text is limited to ${MAX_TEXT_LENGTH} characters`);

    const client = getClient();
    client.sendText(value);
    if (enter) {
      await new Promise((r) => setTimeout(r, 500));
      client.sendKey("KEY_ENTER");
    }
    return NextResponse.json({ ok: true }, { headers: noStore });
  } catch (err) {
    return handleError(err);
  }
}
