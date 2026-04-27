import { NextResponse } from "next/server";

import { getPiStatus } from "@/lib/piHealth";
import { getCountersSnapshot, resetFlow, setFlowRunning } from "@/lib/riceStore";
import type { FlowAction } from "@/lib/rice-types";

export const runtime = "nodejs";

function isFlowAction(value: unknown): value is FlowAction {
  return value === "start" || value === "stop" || value === "reset";
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const action = body?.action;

  if (!isFlowAction(action)) {
    return NextResponse.json(
      { error: "Action must be one of 'start', 'stop', or 'reset'." },
      {
        status: 400,
        headers: {
          "Cache-Control": "no-store",
        },
      },
    );
  }

  if (action === "reset") {
    const result = await resetFlow();

    if (!result.didReset) {
      return NextResponse.json(
        { error: "Reset is allowed only when flow is stopped." },
        {
          status: 409,
          headers: {
            "Cache-Control": "no-store",
          },
        },
      );
    }
  } else {
    const piStatus = await getPiStatus();

    if (!piStatus.connected) {
      return NextResponse.json(
        {
          error: `Raspberry Pi at ${piStatus.ip} is not reachable.`,
          piStatus,
        },
        {
          status: 503,
          headers: {
            "Cache-Control": "no-store",
          },
        },
      );
    }

    await setFlowRunning(action === "start");
  }

  const snapshot = await getCountersSnapshot();

  return NextResponse.json(snapshot, {
    headers: {
      "Cache-Control": "no-store",
    },
  });
}