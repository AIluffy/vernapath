import {
  getTabSessionState,
  updateTabSessionState,
  type TabRuntimeSessionState,
} from "~/lib/platform/runtime/session-state";
import { getSameTargetFallbackCapability } from "~/lib/platform/runtime/fallback-session";
import {
  DEFAULT_FALLBACK_LANGUAGE_CODES,
  resolveLanguageEntries,
} from "~/lib/domains/language/orchestrator";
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
  await Promise.all([
    updateTabSessionState(tabId, { lastLanguageStatus: payload }),
    sendTabMessage(tabId, createLanguageStatusMessage(payload)).catch((error: unknown) => {
      reportSuppressedError(
        "background-translation",
        "Failed to send language status update.",
        error,
        {
          tabId,
          status: payload.status,
        },
      );
    }),
  ]);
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
      tabId,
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
      const existingState = await getTabSessionState(target.tabId);
      const skippedFallbackCapability = getSameTargetFallbackCapability(
        existingState,
        message.payload.targetLanguage,
        target.url,
      );
      if (skippedFallbackCapability) {
        await notifyStatus(target.tabId, {
          status: "fallback",
          targetLanguage: message.payload.targetLanguage,
          detail: "Page already has this fallback translation.",
        });
        return {
          ok: true,
          type: "translation.fallback",
          data: {
            status: "fallback",
            targetLanguage: message.payload.targetLanguage,
            capability: skippedFallbackCapability,
            entries: resolveLanguageEntries(skippedFallbackCapability, [
              ...DEFAULT_FALLBACK_LANGUAGE_CODES,
            ]),
          },
        };
      }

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
      const fallbackCompletedAt = new Date().toISOString();
      const fallbackSucceeded = data.translationResult?.status === "success";
      await updateTabSessionState(target.tabId, {
        url: target.url,
        title: target.title,
        lastCapability: data.capability,
        lastCapabilityAt: fallbackCompletedAt,
        preFallbackCapability: fallbackSucceeded ? data.capability : undefined,
        preFallbackCapabilityAt: fallbackSucceeded ? fallbackCompletedAt : undefined,
        lastSwitchStatus: fallbackSucceeded ? "success" : "failed",
        lastSwitchTarget: message.payload.targetLanguage,
        lastSwitchAt: fallbackCompletedAt,
        fallbackTranslationTarget: fallbackSucceeded ? message.payload.targetLanguage : undefined,
        fallbackTranslationSourceLanguage: fallbackSucceeded
          ? (message.payload.sourceLanguage ?? data.translationResult?.sourceLanguage)
          : undefined,
        activeProvider: data.translationResult
          ?.provider as TabRuntimeSessionState["activeProvider"],
        providerSelectionReason: getTranslationResultSelectionReason(data.translationResult),
        latestRouteTrace: data.translationResult?.latestRouteTrace,
        uiStatus: fallbackSucceeded ? "fallback" : "failed",
        fallbackTranslationState: fallbackSucceeded ? "translated" : "idle",
        lastLanguageStatus: {
          status: fallbackSucceeded ? "fallback" : "failed",
          targetLanguage: message.payload.targetLanguage,
        },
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
          fallbackTranslationTarget: undefined,
          fallbackTranslationSourceLanguage: undefined,
          preFallbackCapability: undefined,
          preFallbackCapabilityAt: undefined,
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
