import type { RuntimeLogEvent } from "~/lib/support/shared/logger";

export interface RuntimeLogScope {
  tabId?: number | null;
  url?: string | null;
}

export function filterRuntimeLogsForScope(
  logs: RuntimeLogEvent[],
  scope: RuntimeLogScope,
): RuntimeLogEvent[] {
  if (scope.tabId == null && !scope.url) {
    return [];
  }

  return logs.filter((log) => {
    const payload = log.payload ?? {};
    const payloadTabId = typeof payload.tabId === "number" ? payload.tabId : null;
    const payloadUrl = typeof payload.url === "string" ? payload.url : null;
    const payloadHref = typeof payload.href === "string" ? payload.href : null;
    const payloadActiveTabUrl =
      typeof payload.activeTabUrl === "string" ? payload.activeTabUrl : null;

    return (
      (scope.tabId != null && payloadTabId === scope.tabId) ||
      (Boolean(scope.url) &&
        (payloadUrl === scope.url ||
          payloadHref === scope.url ||
          payloadActiveTabUrl === scope.url))
    );
  });
}
