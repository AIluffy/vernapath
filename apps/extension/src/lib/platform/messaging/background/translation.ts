import {
  getTabSessionState,
  updateTabSessionState,
  type TabRuntimeSessionState,
} from "~/lib/platform/runtime/session-state";
import { recordRuntimeFailure, recordRuntimeSuccess } from "~/lib/platform/runtime/mode-manager";
import { reportSuppressedError } from "~/lib/support/shared/errors";
import { recordLatestRouteTrace } from "~/lib/support/shared/metrics";
import type {
  ExtensionMessage,
  ExtensionResponse,
  TranslationFallbackResponse,
  TranslationRestoreResponse,
} from "~/lib/platform/messaging/protocol";
import { createLanguageStatusMessage, sendTabMessage } from "~/lib/platform/messaging/rpc";
import {
  createRestoreResultTrace,
  createRestoreStartedTrace,
  getTranslationResultSelectionReason,
} from "~/lib/domains/translation/route-trace";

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

async function notifyStatus(
  tabId: number,
  payload: {
    status: "idle" | "switching" | "success" | "fallback" | "failed";
    targetLanguage?: string;
    detail?: string;
  },
): Promise<void> {
  try {
    await sendTabMessage(tabId, createLanguageStatusMessage(payload));
  } catch (error: unknown) {
    reportSuppressedError(
      "background-translation",
      "Failed to send language status update.",
      error,
      {
        tabId,
        status: payload.status,
      },
    );
  }
}

async function fallbackInTab(
  tabId: number,
  targetLanguage: string,
  sourceLanguage?: string,
): Promise<TranslationFallbackResponse["data"]> {
  await restoreInTab(tabId);
  const response = await sendTabMessage(tabId, {
    type: "translation.fallback.local",
    payload: {
      targetLanguage,
      sourceLanguage,
      skipRestore: true,
    },
  });

  if (!response.ok) {
    throw new Error(response.error);
  }

  return response.data as TranslationFallbackResponse["data"];
}

async function markFallbackTranslationRestoring(
  tabId: number,
  context: {
    url?: string;
    title?: string;
  },
): Promise<void> {
  const existingState = await getTabSessionState(tabId);
  if (existingState?.fallbackTranslationState !== "translated") {
    return;
  }

  const latestRouteTrace = createRestoreStartedTrace(existingState.latestRouteTrace);
  await updateTabSessionState(tabId, {
    url: context.url,
    title: context.title,
    fallbackTranslationState: "restoring",
    latestRouteTrace,
  });
  if (latestRouteTrace) {
    recordLatestRouteTrace(latestRouteTrace);
  }
}

async function restoreInTab(tabId: number): Promise<TranslationRestoreResponse["data"]> {
  const response = await sendTabMessage(tabId, {
    type: "translation.restore.local",
  });

  if (!response.ok) {
    throw new Error(response.error);
  }

  return response.data as TranslationRestoreResponse["data"];
}

export function canHandleTranslationBackgroundMessage(
  message: ExtensionMessage,
): message is Extract<ExtensionMessage, { type: "translation.fallback" | "translation.restore" }> {
  return message.type === "translation.fallback" || message.type === "translation.restore";
}

export async function handleTranslationBackgroundMessage(
  message: Extract<ExtensionMessage, { type: "translation.fallback" | "translation.restore" }>,
  sender: BackgroundSender,
): Promise<ExtensionResponse> {
  const target = requireTabContext(sender);

  if (message.type === "translation.fallback") {
    try {
      await markFallbackTranslationRestoring(target.tabId, target);
      await notifyStatus(target.tabId, {
        status: "fallback",
        targetLanguage: message.payload.targetLanguage,
      });
      const data = await fallbackInTab(
        target.tabId,
        message.payload.targetLanguage,
        message.payload.sourceLanguage,
      );
      await updateTabSessionState(target.tabId, {
        url: target.url,
        title: target.title,
        lastCapability: data.capability,
        lastCapabilityAt: new Date().toISOString(),
        lastSwitchStatus: data.translationResult?.status === "success" ? "success" : "failed",
        lastSwitchTarget: message.payload.targetLanguage,
        lastSwitchAt: new Date().toISOString(),
        activeProvider: data.translationResult
          ?.provider as TabRuntimeSessionState["activeProvider"],
        providerSelectionReason: getTranslationResultSelectionReason(data.translationResult),
        latestRouteTrace: data.translationResult?.latestRouteTrace,
        uiStatus: data.translationResult?.status === "success" ? "fallback" : "failed",
        fallbackTranslationState:
          data.translationResult?.status === "success" ? "translated" : "idle",
      });
      if (data.translationResult?.latestRouteTrace) {
        recordLatestRouteTrace(data.translationResult.latestRouteTrace);
      }
      if (data.translationResult?.status === "success") {
        await recordRuntimeSuccess("provider");
      } else {
        await recordRuntimeFailure("provider", "Fallback translation returned failed.");
      }

      return {
        ok: true,
        type: "translation.fallback",
        data,
      };
    } catch (error: unknown) {
      await recordRuntimeFailure("provider", "Translation fallback request failed.");
      throw error;
    }
  }

  await markFallbackTranslationRestoring(target.tabId, target);
  const data = await restoreInTab(target.tabId);
  const existingState = await getTabSessionState(target.tabId);
  const latestRouteTrace = createRestoreResultTrace(existingState?.latestRouteTrace, data.restored);
  const shouldClearFallbackState =
    data.restored ||
    existingState?.fallbackTranslationState === "translated" ||
    existingState?.fallbackTranslationState === "restoring";
  await updateTabSessionState(target.tabId, {
    url: target.url,
    title: target.title,
    latestRouteTrace,
    ...(shouldClearFallbackState
      ? {
          activeProvider: undefined,
          providerSelectionReason: data.restored
            ? "Fallback translation restored to original content."
            : "No active fallback translation session was found.",
          uiStatus: "idle" as const,
          fallbackTranslationState: "idle" as const,
        }
      : {}),
  });
  if (latestRouteTrace) {
    recordLatestRouteTrace(latestRouteTrace);
  }

  return {
    ok: true,
    type: "translation.restore",
    data,
  };
}
