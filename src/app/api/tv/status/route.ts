import { NextResponse } from "next/server";
import { getClient } from "@/server/tv/client";
import { handleError, noStore } from "@/server/tv/http";

export async function GET() {
  try {
    const status = await getClient().getStatus();
    return NextResponse.json(status, { headers: noStore });
  } catch (err) {
    return handleError(err);
  }
}
