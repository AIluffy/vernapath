import { captureDashboardTargetTab } from "~/lib/platform/runtime/dashboard-target";
import { reportSuppressedError } from "~/lib/support/shared/errors";

interface DashboardSyncTab {
  active?: boolean;
  id?: number;
  title?: string;
  url?: string;
  windowId?: number;
}

interface DashboardTabUpdatedChangeInfo {
  status?: string;
  title?: string;
  url?: string;
}

type DashboardTabRefresh = (forceFresh: boolean) => void | Promise<void>;

function hasRelevantTabUpdate(changeInfo: DashboardTabUpdatedChangeInfo): boolean {
  return Boolean(changeInfo.url || changeInfo.title || changeInfo.status === "complete");
}

async function captureAndRefresh(
  tab: DashboardSyncTab | null | undefined,
  refresh: DashboardTabRefresh,
  forceFresh: boolean,
): Promise<void> {
  await captureDashboardTargetTab(tab);
  await refresh(forceFresh);
}

function reportTabSyncError(message: string, error: unknown, metadata: Record<string, unknown>) {
  reportSuppressedError("dashboard-tab-sync", message, error, metadata);
}

export function registerDashboardTabSync(refresh: DashboardTabRefresh): () => void {
  const handleTabActivated = (activeInfo: { tabId: number }) => {
    void browser.tabs
      .get(activeInfo.tabId)
      .then((tab) => captureAndRefresh(tab, refresh, true))
      .catch((error: unknown) => {
        reportTabSyncError("Failed to refresh dashboard after tab activation.", error, {
          tabId: activeInfo.tabId,
        });
      });
  };

  const handleTabUpdated = (
    tabId: number,
    changeInfo: DashboardTabUpdatedChangeInfo,
    tab: DashboardSyncTab,
  ) => {
    if (!hasRelevantTabUpdate(changeInfo) || tab.active !== true) {
      return;
    }

    const refreshedTab = {
      ...tab,
      title: changeInfo.title ?? tab.title,
      url: changeInfo.url ?? tab.url,
    };
    const forceFresh = Boolean(changeInfo.url || changeInfo.status === "complete");

    void captureAndRefresh(refreshedTab, refresh, forceFresh).catch((error: unknown) => {
      reportTabSyncError("Failed to refresh dashboard after tab update.", error, {
        tabId,
        status: changeInfo.status,
      });
    });
  };

  browser.tabs.onActivated.addListener(handleTabActivated);
  browser.tabs.onUpdated.addListener(handleTabUpdated);

  return () => {
    browser.tabs.onActivated.removeListener(handleTabActivated);
    browser.tabs.onUpdated.removeListener(handleTabUpdated);
  };
}
