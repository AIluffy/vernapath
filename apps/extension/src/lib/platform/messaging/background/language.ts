import {
  isDashboardPageUrl,
  openOrFocusDashboardPage,
} from "~/lib/platform/browser/dashboard-page";
import { getActiveTab, type BrowserTab } from "~/lib/platform/browser/tabs";
import {
  captureDashboardTargetTab,
  getLiveDashboardTargetTab,
} from "~/lib/platform/runtime/dashboard-target";
import { recordRuntimeFailure } from "~/lib/platform/runtime/mode-manager";
import type {
  ExtensionMessage,
  ExtensionResponse,
  LanguageResolveMessage,
  LanguageSwitchMessage,
} from "~/lib/platform/messaging/protocol";
import {
  resolveLanguageForTab,
  switchLanguageForTab,
} from "~/lib/platform/messaging/tab-language-runtime";

type BackgroundSender = {
  tab?: {
    id?: number;
    url?: string;
    title?: string;
  };
};

function toTabContext(tab: BackgroundSender["tab"]): {
  tabId: number;
  url?: string;
  title?: string;
} | null {
  const tabId = tab?.id;
  if (tabId == null) {
    return null;
  }

  return {
    tabId,
    url: tab?.url,
    title: tab?.title,
  };
}

function canResolveActiveTab(tab: BrowserTab | null): tab is BrowserTab & { id: number } {
  if (tab?.id == null || isDashboardPageUrl(tab.url)) {
    return false;
  }

  return !tab.url || /^(https?:|file:)/.test(tab.url);
}

async function resolveTabContext(sender: BackgroundSender): Promise<{
  tabId: number;
  url?: string;
  title?: string;
}> {
  const senderContext = toTabContext(sender.tab);
  if (senderContext) {
    return senderContext;
  }

  const activeTab = await getActiveTab();
  if (canResolveActiveTab(activeTab)) {
    return {
      tabId: activeTab.id,
      url: activeTab.url,
      title: activeTab.title,
    };
  }

  const liveTarget = await getLiveDashboardTargetTab();
  if (liveTarget?.stored.tabId != null && liveTarget.analyzable) {
    return {
      tabId: liveTarget.stored.tabId,
      url: liveTarget.liveTab?.url ?? liveTarget.stored.url,
      title: liveTarget.liveTab?.title ?? liveTarget.stored.title,
    };
  }

  throw new Error("Missing sender tab context");
}

async function captureDashboardOpenTarget(sender: BackgroundSender): Promise<void> {
  if (sender.tab?.id != null && !isDashboardPageUrl(sender.tab.url)) {
    await captureDashboardTargetTab(sender.tab);
    return;
  }

  const activeTab = await getActiveTab();
  if (canResolveActiveTab(activeTab)) {
    await captureDashboardTargetTab(activeTab);
  }
}

export function canHandleLanguageBackgroundMessage(
  message: ExtensionMessage,
): message is Extract<
  ExtensionMessage,
  { type: "dashboard.open" | "language.resolve" | "language.switch" }
> {
  return (
    message.type === "dashboard.open" ||
    message.type === "language.resolve" ||
    message.type === "language.switch"
  );
}

export async function handleLanguageBackgroundMessage(
  message: Extract<
    ExtensionMessage,
    { type: "dashboard.open" | "language.resolve" | "language.switch" }
  >,
  sender: BackgroundSender,
): Promise<ExtensionResponse> {
  if (message.type === "dashboard.open") {
    await captureDashboardOpenTarget(sender);
    await openOrFocusDashboardPage(message.payload.route);
    return {
      ok: true,
      type: "dashboard.open",
      data: {
        route: message.payload.route,
      },
    };
  }

  const target = await resolveTabContext(sender);

  if (message.type === "language.resolve") {
    const data = await resolveLanguageForTab(target, {
      forceFresh: (message as LanguageResolveMessage).payload?.forceFresh,
    });

    return {
      ok: true,
      type: "language.resolve",
      data,
    };
  }

  const switchMessage = message as LanguageSwitchMessage;

  try {
    const data = await switchLanguageForTab(target, switchMessage.payload.targetLanguage);

    return {
      ok: true,
      type: "language.switch",
      data,
    };
  } catch (error: unknown) {
    await recordRuntimeFailure("switcher", "Language switch failed in background.");
    throw error;
  }
}
