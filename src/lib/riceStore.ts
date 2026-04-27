import { promises as fs } from "node:fs";
import path from "node:path";

import type {
  RiceCategoryCounts,
  RiceCountersSnapshot,
} from "@/lib/rice-types";

interface RiceState {
  running: boolean;
  totalCount: number;
  lastStartedAt: string | null;
  updatedAt: string;
}

const DATA_DIRECTORY = path.join(process.cwd(), "data");
const STATE_FILE = path.join(DATA_DIRECTORY, "rice-flow-state.json");
const FLOW_RATE_PER_SECOND = 24;

const INITIAL_STATE: RiceState = {
  running: false,
  totalCount: 0,
  lastStartedAt: null,
  updatedAt: new Date(0).toISOString(),
};

async function ensureStateFile() {
  await fs.mkdir(DATA_DIRECTORY, { recursive: true });

  try {
    await fs.access(STATE_FILE);
  } catch {
    await fs.writeFile(STATE_FILE, JSON.stringify(INITIAL_STATE, null, 2), "utf-8");
  }
}

function normalizeState(data: Partial<RiceState>): RiceState {
  return {
    running: Boolean(data.running),
    totalCount:
      typeof data.totalCount === "number" && Number.isFinite(data.totalCount)
        ? Math.max(Math.floor(data.totalCount), 0)
        : 0,
    lastStartedAt: typeof data.lastStartedAt === "string" ? data.lastStartedAt : null,
    updatedAt:
      typeof data.updatedAt === "string" && data.updatedAt.length > 0
        ? data.updatedAt
        : new Date().toISOString(),
  };
}

async function readRiceState(): Promise<RiceState> {
  await ensureStateFile();

  try {
    const content = await fs.readFile(STATE_FILE, "utf-8");
    return normalizeState(JSON.parse(content));
  } catch {
    await writeRiceState(INITIAL_STATE);
    return INITIAL_STATE;
  }
}

async function writeRiceState(state: RiceState) {
  await ensureStateFile();
  await fs.writeFile(STATE_FILE, JSON.stringify(state, null, 2), "utf-8");
}

function getLiveTotalCount(state: RiceState, nowMs = Date.now()): number {
  if (!state.running || !state.lastStartedAt) {
    return state.totalCount;
  }

  const startedMs = new Date(state.lastStartedAt).getTime();

  if (!Number.isFinite(startedMs)) {
    return state.totalCount;
  }

  const elapsedSeconds = Math.max(Math.floor((nowMs - startedMs) / 1000), 0);
  return state.totalCount + elapsedSeconds * FLOW_RATE_PER_SECOND;
}

function buildCounters(totalCount: number): RiceCategoryCounts {
  const chalky = Math.floor(totalCount * 0.12);
  const black = Math.floor(totalCount * 0.05);
  const white = Math.floor(totalCount * 0.45);
  const brown = Math.floor(totalCount * 0.2);
  const broken = Math.floor(totalCount * 0.1);

  const assignedTotal = chalky + black + white + brown + broken;
  const other = Math.max(totalCount - assignedTotal, 0);

  return {
    chalky,
    black,
    white,
    brown,
    broken,
    other,
  };
}

export async function startFlow() {
  const current = await readRiceState();

  if (current.running) {
    return current;
  }

  const now = new Date().toISOString();
  const next: RiceState = {
    ...current,
    running: true,
    lastStartedAt: now,
    updatedAt: now,
  };

  await writeRiceState(next);
  return next;
}

export async function stopFlow() {
  const current = await readRiceState();
  const now = new Date().toISOString();

  const next: RiceState = {
    running: false,
    totalCount: getLiveTotalCount(current),
    lastStartedAt: null,
    updatedAt: now,
  };

  await writeRiceState(next);
  return next;
}

export async function setFlowRunning(running: boolean) {
  return running ? startFlow() : stopFlow();
}

export async function resetFlow() {
  const current = await readRiceState();

  if (current.running) {
    return {
      didReset: false,
      state: current,
    };
  }

  const next: RiceState = {
    running: false,
    totalCount: 0,
    lastStartedAt: null,
    updatedAt: new Date().toISOString(),
  };

  await writeRiceState(next);

  return {
    didReset: true,
    state: next,
  };
}

export async function getCountersSnapshot(): Promise<RiceCountersSnapshot> {
  const state = await readRiceState();
  const totalCount = getLiveTotalCount(state);

  return {
    running: state.running,
    totalCount,
    counters: buildCounters(totalCount),
  };
}