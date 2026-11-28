import { NextResponse } from "next/server";
import { MAX_TEXT_LENGTH, parseSteps } from "@/lib/tv/keys";
import type { MacroStep } from "@/lib/tv/types";
import { getClient, TVError } from "@/server/tv/client";
import { getConfig, ValidationError } from "@/server/tv/config";
import { handleError, noStore, readJson } from "@/server/tv/http";

/**
 * Opens YouTube (direct key, or the Home-screen macro) and optionally searches.
 * Same sequence as the original CLI: open → wait → UP, ENTER (focus search) → type → ENTER.
 */
export async function POST(request: Request) {
  try {
    const body = await readJson<{ query?: string; mode?: "direct" | "home" }>(request);
    const query = String(body.query ?? "").trim();
    const mode = body.mode === "home" ? "home" : "direct";
    if (query.length > MAX_TEXT_LENGTH) throw new ValidationError("Search text is too long");

    const client = getClient();
    client.requireConnected();

    let launch: MacroStep[];
    let delay = 400;
    if (mode === "direct") {
      launch = [{ type: "key", key: "KEY_YOUTUBE" }];
    } else {
      const macro = (await getConfig()).macros.find((m) => m.id === "youtube-home");
      if (!macro) throw new TVError('Macro "youtube-home" is missing. Add it in Macros or use direct mode.', "invalid");
      const parsed = parseSteps(macro.steps);
      if (parsed.error) throw new ValidationError(parsed.error);
      launch = parsed.steps;
      delay = macro.delay;
    }

    const steps: MacroStep[] = [...launch];
    if (query) {
      steps.push(
        { type: "wait", ms: 3500 },
        { type: "key", key: "KEY_UP" },
        { type: "key", key: "KEY_ENTER" },
        { type: "wait", ms: 500 },
        { type: "text", text: query },
        { type: "wait", ms: 500 },
        { type: "key", key: "KEY_ENTER" },
      );
    }

    const name = query ? `YouTube: ${query.slice(0, 24)}` : "YouTube";
    void client.runSteps(name, steps, delay).catch((err) => client.log("error", (err as Error).message));
    await new Promise((r) => setTimeout(r, 40));
    return NextResponse.json(await client.getStatus(), { headers: noStore });
  } catch (err) {
    return handleError(err);
  }
}
