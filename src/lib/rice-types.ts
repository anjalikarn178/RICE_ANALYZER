export interface RiceCategoryCounts {
  chalky: number;
  black: number;
  white: number;
  brown: number;
  broken: number;
  other: number;
}

export interface RiceCountersSnapshot {
  running: boolean;
  totalCount: number;
  counters: RiceCategoryCounts;
}

export interface PiStatusSnapshot {
  ip: string;
  connected: boolean;
  checkedAt: string;
}

export type FlowAction = "start" | "stop" | "reset";