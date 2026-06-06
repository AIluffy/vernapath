import type { LanguageStatusMessage } from "~/lib/platform/messaging/protocol";
import { getActiveTab } from "~/lib/platform/browser/tabs";
import { STORAGE_ITEMS } from "~/lib/platform/storage/items";
import { getTabSessionState } from "~/lib/platform/runtime/session-state";

type LanguageStatusListener = (payload: LanguageStatusMessage["payload"]) => void;

function getStoredLanguageStatus(
  sessions: Record<string, { lastLanguageStatus?: LanguageStatusMessage["payload"] }> | null,
  tabId: number | null,
): LanguageStatusMessage["payload"] | null {
  if (tabId == null) {
    return null;
  }

  return sessions?.[String(tabId)]?.lastLanguageStatus ?? null;
}

export function subscribeActiveTabLanguageStatus(listener: LanguageStatusListener): () => void {
  let disposed = false;
  let activeTabId: number | null = null;

  void getActiveTab().then(async (tab) => {
    if (disposed) {
      return;
    }

    activeTabId = tab?.id ?? null;
    if (activeTabId == null) {
      return;
    }

    const session = await getTabSessionState(activeTabId);
    if (!disposed && session?.lastLanguageStatus) {
      listener(session.lastLanguageStatus);
    }
  });

  const unwatch = STORAGE_ITEMS.tabSessionState.watch((sessions) => {
    const status = getStoredLanguageStatus(sessions, activeTabId);
    if (status) {
      listener(status);
    }
  });

  return () => {
    disposed = true;
    unwatch();
  };
}
