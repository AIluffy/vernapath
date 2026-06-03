import { getStoredRecentLogs, setStoredRecentLogs } from "~/lib/platform/storage/state";
import { reportSuppressedError } from "~/lib/support/shared/errors";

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
let pendingLogEntries: Array<{ entry: RuntimeLogEvent; maxEntries: number }> = [];
let logsHydrated = false;
let logsHydrationPromise: Promise<void> | null = null;
let logMutationQueue: Promise<void> = Promise.resolve();

async function hydrateLogs(): Promise<void> {
  if (logsHydrated) {
    return;
  }

  if (!logsHydrationPromise) {
    logsHydrationPromise = (async () => {
      recentLogs = await getStoredRecentLogs();
      logsHydrated = true;
    })().finally(() => {
      logsHydrationPromise = null;
    });
  }

  await logsHydrationPromise;
}

async function persistLogs(): Promise<void> {
  await setStoredRecentLogs([...recentLogs]);
}

function prependRuntimeLog(entry: RuntimeLogEvent, maxEntries: number): void {
  recentLogs.unshift(entry);

  if (recentLogs.length > maxEntries) {
    recentLogs.length = maxEntries;
  }
}

function getRecentLogSnapshot(): RuntimeLogEvent[] {
  const snapshot = recentLogs.slice();

  for (const { entry, maxEntries } of pendingLogEntries) {
    if (snapshot.some((log) => log.id === entry.id)) {
      continue;
    }

    snapshot.unshift(entry);

    if (snapshot.length > maxEntries) {
      snapshot.length = maxEntries;
    }
  }

  return snapshot;
}

function removePendingLogEntry(entryId: string): void {
  const pendingIndex = pendingLogEntries.findIndex(({ entry }) => entry.id === entryId);
  if (pendingIndex >= 0) {
    pendingLogEntries.splice(pendingIndex, 1);
  }
}

function enqueueLogMutation(mutator: () => void): Promise<void> {
  const nextMutation = logMutationQueue
    .catch((error: unknown) => {
      reportSuppressedError("logger", "Previous log mutation failed before enqueue.", error);
    })
    .then(async () => {
      await hydrateLogs();
      mutator();
      await persistLogs();
    });

  logMutationQueue = nextMutation.catch((error: unknown) => {
    console.error("[logger] Failed to persist recent logs", error);
  });

  return nextMutation;
}

function pushRuntimeLog(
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

  pendingLogEntries.push({ entry: logEntry, maxEntries });
  void enqueueLogMutation(() => {
    prependRuntimeLog(logEntry, maxEntries);
    removePendingLogEntry(logEntry.id);
  });
}

export async function getRecentLogEvents(): Promise<RuntimeLogEvent[]> {
  await hydrateLogs();
  return getRecentLogSnapshot();
}

export async function clearRecentLogEvents(): Promise<void> {
  await enqueueLogMutation(() => {
    recentLogs = [];
    pendingLogEntries = [];
    logsHydrated = true;
  });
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
