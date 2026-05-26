import fs from "node:fs";
import path from "node:path";
import type { App } from "electron";

let logFilePath: string | null = null;

export function initLogger(app: App): void {
  const logsDir = path.join(app.getPath("userData"), "logs");
  fs.mkdirSync(logsDir, { recursive: true });
  logFilePath = path.join(logsDir, "voxledger.log");
  logInfo("Logger initialized.");
}

export function logInfo(message: string, details?: unknown): void {
  writeLog("INFO", message, details);
}

export function logError(message: string, details?: unknown): void {
  writeLog("ERROR", message, details);
}

function writeLog(level: "INFO" | "ERROR", message: string, details?: unknown): void {
  if (!logFilePath) {
    return;
  }

  const serializedDetails = details === undefined ? "" : ` ${serializeDetails(details)}`;
  const line = `[${new Date().toISOString()}] [${level}] ${message}${serializedDetails}\n`;
  fs.appendFileSync(logFilePath, line, "utf8");
}

function serializeDetails(details: unknown): string {
  if (details instanceof Error) {
    return JSON.stringify({ name: details.name, message: details.message, stack: details.stack });
  }
  try {
    return JSON.stringify(details);
  } catch {
    return String(details);
  }
}
