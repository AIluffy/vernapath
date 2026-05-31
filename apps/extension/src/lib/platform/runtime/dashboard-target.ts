import { isDashboardPageUrl } from "~/lib/platform/browser/dashboard-page";
import { reportSuppressedError } from "~/lib/support/shared/errors";
import {
  getDashboardTargetTabState,
  setDashboardTargetTabState,
  type DashboardTargetTabState,
} from "~/lib/platform/storage/state";

interface CapturableTab {
  id?: number;
  url?: string;
  title?: string;
  windowId?: number;
}

export interface LiveDashboardTargetTab {
  stored: DashboardTargetTabState;
  liveTab: CapturableTab | null;
  analyzable: boolean;
  blockedReason?: string;
}

function isAnalyzableTabUrl(url?: string): boolean {
  return Boolean(url && /^(https?:|file:)/.test(url));
}

function isMissingTabError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }

  return /^No tab with id: \d+\.$/.test(error.message);
}

function toDashboardTargetTabState(tab: CapturableTab): DashboardTargetTabState | null {
  if (tab.id == null || isDashboardPageUrl(tab.url)) {
    return null;
  }

  return {
    tabId: tab.id,
    url: tab.url,
    title: tab.title,
    windowId: tab.windowId,
    capturedAt: new Date().toISOString(),
  };
}

export async function captureDashboardTargetTab(
  tab: CapturableTab | null | undefined,
): Promise<DashboardTargetTabState | null> {
  if (!tab) {
    return getDashboardTargetTabState();
  }

  const targetState = toDashboardTargetTabState(tab);
  if (!targetState) {
    return getDashboardTargetTabState();
  }

  await setDashboardTargetTabState(targetState);
  return targetState;
}

export async function clearDashboardTargetTab(): Promise<void> {
  await setDashboardTargetTabState(undefined);
}

export async function getLiveDashboardTargetTab(): Promise<LiveDashboardTargetTab | null> {
  const stored = await getDashboardTargetTabState();
  if (!stored) {
    return null;
  }

  try {
    const liveTab = await browser.tabs.get(stored.tabId);
    const refreshed: DashboardTargetTabState = {
      ...stored,
      url: liveTab.url ?? stored.url,
      title: liveTab.title ?? stored.title,
      windowId: liveTab.windowId ?? stored.windowId,
    };

    if (
      refreshed.url !== stored.url ||
      refreshed.title !== stored.title ||
      refreshed.windowId !== stored.windowId
    ) {
      await setDashboardTargetTabState(refreshed);
    }

    if (isDashboardPageUrl(refreshed.url)) {
      return {
        stored: refreshed,
        liveTab,
        analyzable: false,
        blockedReason: "The current dashboard target points to the dashboard page itself.",
      };
    }

    if (!isAnalyzableTabUrl(refreshed.url)) {
      return {
        stored: refreshed,
        liveTab,
        analyzable: false,
        blockedReason: "The selected tab uses a restricted protocol and cannot be analyzed.",
      };
    }

    return {
      stored: refreshed,
      liveTab,
      analyzable: true,
    };
  } catch (error: unknown) {
    if (isMissingTabError(error)) {
      await clearDashboardTargetTab();
      return null;
    }

    reportSuppressedError(
      "dashboard-target",
      "Failed to resolve live dashboard target tab.",
      error,
      { tabId: stored.tabId },
    );
    return {
      stored,
      liveTab: null,
      analyzable: false,
      blockedReason: "The previously selected page is no longer available.",
    };
  }
}
