import {
  isDashboardPageUrl,
  openOrFocusDashboardPage,
} from "~/lib/platform/browser/dashboard-page";
import { captureDashboardTargetTab } from "~/lib/platform/runtime/dashboard-target";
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

function requireTabContext(sender: BackgroundSender): {
  tabId: number;
  url?: string;
  title?: string;
} {
  const tabId = sender.tab?.id;
  if (tabId == null) {
    throw new Error("Missing sender tab context");
  }

  return {
    tabId,
    url: sender.tab?.url,
    title: sender.tab?.title,
  };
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
    if (sender.tab?.id != null && !isDashboardPageUrl(sender.tab.url)) {
      await captureDashboardTargetTab(sender.tab);
    }

    await openOrFocusDashboardPage(message.payload.route);
    return {
      ok: true,
      type: "dashboard.open",
      data: {
        route: message.payload.route,
      },
    };
  }

  const target = requireTabContext(sender);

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
    const data = await switchLanguageForTab(target, switchMessage.payload.targetLanguage, {
      debugAllowedActions: switchMessage.payload.debugAllowedActions,
    });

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
