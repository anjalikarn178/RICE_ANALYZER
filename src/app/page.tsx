"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  fetchPiStatus,
  fetchRiceCounters,
  updateRiceFlow,
} from "@/lib/fetchCounters";
import type {
  FlowAction,
  PiStatusSnapshot,
  RiceCountersSnapshot,
} from "@/lib/rice-types";
import styles from "./page.module.css";

const numberFormatter = new Intl.NumberFormat("en-IN");

const emptySnapshot: RiceCountersSnapshot = {
  running: false,
  totalCount: 0,
  counters: {
    chalky: 0,
    black: 0,
    white: 0,
    brown: 0,
    broken: 0,
    other: 0,
  },
};

const defaultPiStatus: PiStatusSnapshot = {
  ip: "10.95.225.35",
  connected: false,
  checkedAt: new Date(0).toISOString(),
};

export default function Home() {
  const [snapshot, setSnapshot] = useState<RiceCountersSnapshot>(emptySnapshot);
  const [piStatus, setPiStatus] = useState<PiStatusSnapshot>(defaultPiStatus);
  const [isPiChecking, setIsPiChecking] = useState(true);
  const [loading, setLoading] = useState(true);
  const [pendingAction, setPendingAction] = useState<FlowAction | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const isPiStatusRequestInFlight = useRef(false);

  const refreshCounters = useCallback(async () => {
    try {
      const nextSnapshot = await fetchRiceCounters();
      setSnapshot(nextSnapshot);
      setErrorMessage("");
    } catch {
      setErrorMessage("Unable to fetch counters right now.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshCounters();
  }, [refreshCounters]);

  useEffect(() => {
    const intervalMs = snapshot.running ? 1000 : 2500;
    const intervalId = window.setInterval(() => {
      void refreshCounters();
    }, intervalMs);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [snapshot.running, refreshCounters]);

  const refreshPiConnectivity = useCallback(async () => {
    if (isPiStatusRequestInFlight.current) {
      return;
    }

    isPiStatusRequestInFlight.current = true;

    try {
      const nextStatus = await fetchPiStatus();
      setPiStatus(nextStatus);
    } catch {
      setPiStatus((prevStatus) => ({
        ...prevStatus,
        connected: false,
        checkedAt: new Date().toISOString(),
      }));
    } finally {
      isPiStatusRequestInFlight.current = false;
      setIsPiChecking(false);
    }
  }, []);

  useEffect(() => {
    void refreshPiConnectivity();

    const intervalId = window.setInterval(() => {
      void refreshPiConnectivity();
    }, 500);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [refreshPiConnectivity]);

  const submitFlowAction = useCallback(async (action: FlowAction) => {
    setPendingAction(action);

    try {
      const nextSnapshot = await updateRiceFlow(action);
      setSnapshot(nextSnapshot);
      setErrorMessage("");
    } catch (error: unknown) {
      const message =
        error instanceof Error
          ? error.message
          : "Unable to update flow state. Try again.";
      setErrorMessage(message);
    } finally {
      setPendingAction(null);
      setLoading(false);
    }
  }, []);

  const counterItems = useMemo(
    () => [
      { label: "Chalky Rice", value: snapshot.counters.chalky },
      { label: "Black Rice", value: snapshot.counters.black },
      { label: "White Rice", value: snapshot.counters.white },
      { label: "Brown Rice", value: snapshot.counters.brown },
      { label: "Broken Rice", value: snapshot.counters.broken },
      { label: "Other", value: snapshot.counters.other },
    ],
    [snapshot.counters],
  );

  const isBusy = pendingAction !== null;
  const isPiConnected = piStatus.connected;
  const controlsBlocked = isBusy || isPiChecking || !isPiConnected;
  const resetDisabled = isBusy || loading || snapshot.running;

  return (
    <div className={styles.page}>
      <main className={styles.main}>
        <header className={styles.header}>
          <p className={styles.kicker}>Rice Interface</p>
          <h1 className={styles.title}>Flow Control Dashboard</h1>
          <p className={styles.subtitle}>
            Start to begin rice flow and counting. Stop to pause the flow and
            keep the current values.
          </p>
        </header>

        <section className={styles.controlPanel}>
          <div className={styles.statusRow}>
            <span
              className={`${styles.statusDot} ${
                snapshot.running ? styles.running : styles.stopped
              }`}
            />
            <p className={styles.statusText}>
              {loading
                ? "Loading state..."
                : snapshot.running
                  ? "Flow is running"
                  : "Flow is stopped"}
            </p>
          </div>

          <div className={styles.piStatusRow}>
            <span
              className={`${styles.statusDot} ${
                isPiConnected ? styles.running : styles.stopped
              }`}
            />
            <p className={styles.piStatusText}>
              {isPiChecking
                ? "Checking Raspberry Pi connection..."
                : isPiConnected
                  ? `Raspberry Pi (${piStatus.ip}) is connected`
                  : `Raspberry Pi (${piStatus.ip}) is disconnected`}
            </p>
          </div>

          <div className={styles.actionRow}>
            <button
              type="button"
              className={`${styles.button} ${styles.startButton}`}
              onClick={() => {
                void submitFlowAction("start");
              }}
              disabled={controlsBlocked || snapshot.running}
            >
              {pendingAction === "start" ? "Starting..." : "Start"}
            </button>

            <button
              type="button"
              className={`${styles.button} ${styles.stopButton}`}
              onClick={() => {
                void submitFlowAction("stop");
              }}
              disabled={controlsBlocked || !snapshot.running}
            >
              {pendingAction === "stop" ? "Stopping..." : "Stop"}
            </button>

            <button
              type="button"
              className={`${styles.button} ${styles.resetButton}`}
              onClick={() => {
                void submitFlowAction("reset");
              }}
              disabled={resetDisabled}
            >
              {pendingAction === "reset" ? "Resetting..." : "Reset"}
            </button>
          </div>

          {!isPiConnected ? (
            <p className={styles.warning}>
              Start/Stop disabled because Raspberry Pi is unreachable.
            </p>
          ) : null}

          <p className={styles.totalCount}>
            Total grains counted: {numberFormatter.format(snapshot.totalCount)}
          </p>

          {errorMessage ? <p className={styles.error}>{errorMessage}</p> : null}
        </section>

        <section className={styles.counterGrid}>
          {counterItems.map((counter) => (
            <article key={counter.label} className={styles.counterCard}>
              <p className={styles.counterLabel}>{counter.label}</p>
              <p className={styles.counterValue}>
                {numberFormatter.format(counter.value)}
              </p>
            </article>
          ))}
        </section>

        <div className={styles.note}>
          The running flag is persisted on the server in a JSON file. Pressing
          Start writes running = true and pressing Stop writes running = false.
          Reset sets all counters to zero when flow is stopped.
        </div>
      </main>
    </div>
  );
}
