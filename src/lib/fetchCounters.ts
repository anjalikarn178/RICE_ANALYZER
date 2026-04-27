import type {
  FlowAction,
  PiStatusSnapshot,
  RiceCountersSnapshot,
} from "@/lib/rice-types";

export async function fetchRiceCounters(
  signal?: AbortSignal,
): Promise<RiceCountersSnapshot> {
  const response = await fetch("/api/counters", {
    method: "GET",
    cache: "no-store",
    signal,
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    const message =
      payload && typeof payload.error === "string"
        ? payload.error
        : "Failed to fetch rice counters.";

    throw new Error(message);
  }

  return response.json();
}

export async function updateRiceFlow(
  action: FlowAction,
): Promise<RiceCountersSnapshot> {
  const response = await fetch("/api/flow", {
    method: "POST",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ action }),
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    const message =
      payload && typeof payload.error === "string"
        ? payload.error
        : "Failed to update rice flow state.";

    throw new Error(message);
  }

  return response.json();
}

export async function fetchPiStatus(signal?: AbortSignal): Promise<PiStatusSnapshot> {
  const response = await fetch("/api/pi-status", {
    method: "GET",
    cache: "no-store",
    signal,
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    const message =
      payload && typeof payload.error === "string"
        ? payload.error
        : "Failed to fetch Raspberry Pi status.";

    throw new Error(message);
  }

  return response.json();
}