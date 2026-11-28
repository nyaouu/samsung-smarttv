import { NextResponse } from "next/server";
import { getClient } from "@/server/tv/client";
import { ValidationError } from "@/server/tv/config";
import { handleError, noStore, readJson } from "@/server/tv/http";

const ACTIONS = ["connect", "pair", "disconnect", "wake", "power"] as const;
type Action = (typeof ACTIONS)[number];

/**
 * connect    – connect with the saved token (falls back to the Allow popup if rejected)
 * pair       – ignore the saved token and ask the TV to show the Allow popup
 * disconnect – close the socket
 * wake       – Wake-on-LAN, then connect automatically
 * power      – send KEY_POWER
 */
export async function POST(request: Request) {
  try {
    const { action } = await readJson<{ action?: string }>(request);
    if (!ACTIONS.includes(action as Action)) {
      throw new ValidationError(`action must be one of: ${ACTIONS.join(", ")}`);
    }

    const client = getClient();
    switch (action as Action) {
      case "connect":
        client.connectInBackground();
        break;
      case "pair":
        client.connectInBackground({ pair: true, fallback: false });
        break;
      case "disconnect":
        client.disconnect();
        break;
      case "wake":
        client.wakeInBackground();
        break;
      case "power":
        await client.power();
        break;
    }

    // Give the background work a moment to flip the status to "connecting"/"waking".
    await new Promise((r) => setTimeout(r, 60));
    return NextResponse.json(await client.getStatus(), { headers: noStore });
  } catch (err) {
    return handleError(err);
  }
}
