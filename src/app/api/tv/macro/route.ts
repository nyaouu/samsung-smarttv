import { NextResponse } from "next/server";
import { parseSteps } from "@/lib/tv/keys";
import { getClient, TVError } from "@/server/tv/client";
import { getConfig, ValidationError } from "@/server/tv/config";
import { handleError, noStore, readJson } from "@/server/tv/http";

/** Run a saved macro (`id`) or an ad-hoc one (`steps` text + optional `delay`). */
export async function POST(request: Request) {
  try {
    const body = await readJson<{ id?: string; name?: string; steps?: string; delay?: number }>(request);
    const client = getClient();

    let name: string;
    let stepsText: string;
    let delay: number;

    if (body.id) {
      const config = await getConfig();
      const macro = config.macros.find((m) => m.id === body.id);
      if (!macro) throw new TVError(`Macro "${body.id}" does not exist`, "invalid");
      ({ name, steps: stepsText, delay } = macro);
    } else {
      stepsText = String(body.steps ?? "");
      name = String(body.name ?? "Custom macro").slice(0, 40);
      delay = Number(body.delay ?? 400);
      if (!Number.isFinite(delay) || delay < 0 || delay > 10_000) {
        throw new ValidationError("delay must be 0-10000 ms");
      }
    }

    const parsed = parseSteps(stepsText);
    if (parsed.error) throw new ValidationError(parsed.error);

    // Runs in the background so every browser sees progress through /api/tv/status.
    client.requireConnected();
    void client.runSteps(name, parsed.steps, delay).catch((err) => client.log("error", (err as Error).message));
    await new Promise((r) => setTimeout(r, 40));
    return NextResponse.json(await client.getStatus(), { headers: noStore });
  } catch (err) {
    return handleError(err);
  }
}

/** Stop the macro that is currently running. */
export async function DELETE() {
  try {
    const client = getClient();
    client.cancelJob();
    return NextResponse.json(await client.getStatus(), { headers: noStore });
  } catch (err) {
    return handleError(err);
  }
}
