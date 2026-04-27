import { NextResponse } from "next/server";

import { getCountersSnapshot } from "@/lib/riceStore";

export const runtime = "nodejs";

export async function GET() {
  const snapshot = await getCountersSnapshot();

  return NextResponse.json(snapshot, {
    headers: {
      "Cache-Control": "no-store",
    },
  });
}