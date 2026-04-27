import { execFile } from "node:child_process";
import { promises as fs } from "node:fs";
import { promisify } from "node:util";
import path from "node:path";

import type { PiStatusSnapshot } from "@/lib/rice-types";

interface PiConfig {
  ip?: string;
}

const execFileAsync = promisify(execFile);
const PI_CONFIG_FILE = path.join(process.cwd(), "config", "raspberry-pi.json");
const DEFAULT_PI_IP = "10.95.225.35";

async function readPiConfigIp(): Promise<string> {
  try {
    const rawContent = await fs.readFile(PI_CONFIG_FILE, "utf-8");
    const parsed = JSON.parse(rawContent) as PiConfig;

    if (typeof parsed.ip === "string" && parsed.ip.trim().length > 0) {
      return parsed.ip.trim();
    }

    return DEFAULT_PI_IP;
  } catch {
    return DEFAULT_PI_IP;
  }
}

async function pingIp(ip: string): Promise<boolean> {
  const isWindows = process.platform === "win32";

  const args = isWindows
    ? ["-n", "1", "-w", "450", ip]
    : ["-c", "1", "-W", "1", ip];

  try {
    await execFileAsync("ping", args, { timeout: 500 });
    return true;
  } catch {
    return false;
  }
}

export async function getPiStatus(): Promise<PiStatusSnapshot> {
  const ip = await readPiConfigIp();
  const connected = await pingIp(ip);

  return {
    ip,
    connected,
    checkedAt: new Date().toISOString(),
  };
}