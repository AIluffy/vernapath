import {
  clearPageDebugPanelCaches,
  getPageDebugPanelSnapshot,
} from "~/lib/support/diagnostics/page-debug-panel";
import type { ExtensionMessage, ExtensionResponse } from "~/lib/platform/messaging/protocol";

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

export function canHandleDebugBackgroundMessage(
  message: ExtensionMessage,
): message is Extract<
  ExtensionMessage,
  { type: "debug.panel.snapshot" | "debug.panel.clear-page-caches" }
> {
  return (
    message.type === "debug.panel.snapshot" || message.type === "debug.panel.clear-page-caches"
  );
}

export async function handleDebugBackgroundMessage(
  message: Extract<
    ExtensionMessage,
    { type: "debug.panel.snapshot" | "debug.panel.clear-page-caches" }
  >,
  sender: BackgroundSender,
): Promise<ExtensionResponse> {
  const target = requireTabContext(sender);

  if (message.type === "debug.panel.snapshot") {
    return {
      ok: true,
      type: "debug.panel.snapshot",
      data: await getPageDebugPanelSnapshot(target, {
        forceFresh: message.payload?.forceFresh,
      }),
    };
  }

  return {
    ok: true,
    type: "debug.panel.clear-page-caches",
    data: await clearPageDebugPanelCaches(target),
  };
}
