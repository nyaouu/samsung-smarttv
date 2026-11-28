import { NextResponse } from "next/server";
import type { TVConfig } from "@/lib/tv/types";
import { getClient } from "@/server/tv/client";
import { getConfig, updateConfig } from "@/server/tv/config";
import { handleError, noStore, readJson } from "@/server/tv/http";

export async function GET() {
  try {
    return NextResponse.json(await getConfig(), { headers: noStore });
  } catch (err) {
    return handleError(err);
  }
}

/**
 * Saves (part of) the config. If the connection settings changed, the server
 * reconnects with them. A changed or cleared token is how you swap tokens: the TV shows
 * "Allow" if the new token does not work.
 */
export async function PUT(request: Request) {
  try {
    const patch = await readJson<Partial<TVConfig>>(request);
    const before = await getConfig();
    const after = await updateConfig(patch);

    const connectionChanged =
      before.ip !== after.ip || before.token !== after.token || before.appName !== after.appName;
    if (connectionChanged) getClient().connectInBackground();

    return NextResponse.json(after, { headers: noStore });
  } catch (err) {
    return handleError(err);
  }
}
