import { clearFallbackTranslationSnapshot } from "~/lib/platform/runtime/fallback-session";
import { reportSuppressedError } from "~/lib/support/shared/errors";

interface RuntimeTabChangeInfo {
  status?: string;
  title?: string;
  url?: string;
}

interface RuntimeTabSnapshot {
  title?: string;
  url?: string;
}

export function registerTabRuntimeLifecycleHandlers(): void {
  browser.tabs.onUpdated.addListener(
    (tabId: number, changeInfo: RuntimeTabChangeInfo, tab: RuntimeTabSnapshot) => {
      if (changeInfo.status !== "loading") {
        return;
      }

      void clearFallbackTranslationSnapshot({
        tabId,
        url: changeInfo.url ?? tab.url,
        title: changeInfo.title ?? tab.title,
      }).catch((error: unknown) => {
        reportSuppressedError(
          "tab-lifecycle",
          "Failed to clear fallback translation snapshot after tab loading.",
          error,
          { tabId },
        );
      });
    },
  );
}
