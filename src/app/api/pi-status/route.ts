import { NextResponse } from "next/server";

import { getPiStatus } from "@/lib/piHealth";

export const runtime = "nodejs";

export async function GET() {
  const status = await getPiStatus();

  return NextResponse.json(status, {
    headers: {
      "Cache-Control": "no-store",
    },
  });
}