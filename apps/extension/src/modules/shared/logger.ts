import { getStoredRecentLogs, setStoredRecentLogs } from "~/modules/storage/state";

type LogPayload = Record<string, unknown> | undefined;
export type LogLevel = "debug" | "info" | "warn" | "error";

export interface RuntimeLogEvent {
  id: string;
  createdAt: string;
  level: LogLevel;
  scope: string;
  message: string;
  payload?: LogPayload;
}

const DEFAULT_MAX_LOGS = 20;
let recentLogs: RuntimeLogEvent[] = [];
let logsHydrated = false;

async function hydrateLogs(): Promise<void> {
  if (logsHydrated) {
    return;
  }

  recentLogs = await getStoredRecentLogs();
  logsHydrated = true;
}

function persistLogs(): void {
  void setStoredRecentLogs([...recentLogs]);
}

export function pushRuntimeLog(
  level: LogLevel,
  scope: string,
  message: string,
  payload?: LogPayload,
  maxEntries = DEFAULT_MAX_LOGS,
): void {
  const logEntry: RuntimeLogEvent = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    createdAt: new Date().toISOString(),
    level,
    scope,
    message,
    payload,
  };

  recentLogs = [logEntry, ...recentLogs].slice(0, maxEntries);
  persistLogs();
}

export async function getRecentLogEvents(): Promise<RuntimeLogEvent[]> {
  await hydrateLogs();
  return [...recentLogs];
}

export async function clearRecentLogEvents(): Promise<void> {
  recentLogs = [];
  logsHydrated = true;
  await setStoredRecentLogs([]);
}

export function createLogger(scope: string) {
  const format = (level: string, message: string, payload?: LogPayload) => {
    const prefix = `[${scope}] ${level.toUpperCase()}: ${message}`;
    return payload ? [prefix, payload] : [prefix];
  };

  return {
    debug(message: string, payload?: LogPayload) {
      console.debug(...format("debug", message, payload));
      pushRuntimeLog("debug", scope, message, payload);
    },
    info(message: string, payload?: LogPayload) {
      console.info(...format("info", message, payload));
      pushRuntimeLog("info", scope, message, payload);
    },
    warn(message: string, payload?: LogPayload) {
      console.warn(...format("warn", message, payload));
      pushRuntimeLog("warn", scope, message, payload);
    },
    error(message: string, payload?: LogPayload) {
      console.error(...format("error", message, payload));
      pushRuntimeLog("error", scope, message, payload);
    },
  };
}
