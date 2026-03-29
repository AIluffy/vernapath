import {
  DEFAULT_FALLBACK_LANGUAGE_CODES,
  resolveLanguageEntries,
} from "~/lib/language/orchestrator";
import { runOffscreenTask } from "~/lib/browser/offscreen";
import { createLogger } from "~/lib/shared/logger";
import type { NativeSwitchAttemptResult } from "~/lib/language/types";
import { incrementMetric } from "~/lib/shared/metrics";
import { updateTabSessionState, type TabRuntimeSessionState } from "~/lib/runtime/session-state";
import { recordRuntimeFailure, recordRuntimeSuccess } from "~/lib/runtime/mode-manager";
import type {
  ExtensionMessage,
  ExtensionResponse,
  LanguageOperationPayload,
  LanguageResolvePayload,
  TranslationFallbackResponse,
} from "~/lib/messaging/protocol";
import { createLanguageStatusMessage, sendTabMessage } from "~/lib/messaging/rpc";

const logger = createLogger("background-handlers");

function getProviderSelectionReason(
  translationResult?: {
    selectionReason?: string;
    attemptedProviders?: Array<{
      providerId: string;
      reason: string;
      stage?: string;
      reasonCode?: string;
    }>;
  } | null,
): string | undefined {
  if (translationResult?.selectionReason) {
    return translationResult.selectionReason;
  }

  const fallbackSelection = translationResult?.attemptedProviders?.find(
    (attempt) => attempt.reasonCode === "fallback-selected",
  );
  if (fallbackSelection) {
    return `${fallbackSelection.providerId}: ${fallbackSelection.reason}`;
  }

  const selectedAttempt = translationResult?.attemptedProviders?.find(
    (attempt) => attempt.reasonCode === "selected",
  );
  if (selectedAttempt) {
    return `${selectedAttempt.providerId}: ${selectedAttempt.reason}`;
  }

  return translationResult?.attemptedProviders?.[0]?.reason;
}

function toErrorResponse(type: ExtensionMessage["type"], error: unknown): ExtensionResponse {
  return {
    ok: false,
    type,
    error: error instanceof Error ? error.message : "Unknown background error",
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
    logger.warn("Failed to notify content status", { error, tabId, payload });
  }
}

async function resolveInTab(tabId: number): Promise<LanguageResolvePayload> {
  const response = await sendTabMessage(tabId, {
    type: "language.resolve.local",
  });

  if (!response.ok) {
    throw new Error(response.error);
  }

  return response.data as LanguageResolvePayload;
}

async function switchInTab(
  tabId: number,
  targetLanguage: string,
): Promise<NativeSwitchAttemptResult> {
  const response = await sendTabMessage(tabId, {
    type: "language.switch.local",
    payload: {
      targetLanguage,
    },
  });

  if (!response.ok) {
    throw new Error(response.error);
  }

  return (response.data as LanguageOperationPayload).nativeResult as NativeSwitchAttemptResult;
}

async function fallbackInTab(
  tabId: number,
  targetLanguage: string,
  sourceLanguage?: string,
): Promise<TranslationFallbackResponse["data"]> {
  const response = await sendTabMessage(tabId, {
    type: "translation.fallback.local",
    payload: {
      targetLanguage,
      sourceLanguage,
    },
  });

  if (!response.ok) {
    throw new Error(response.error);
  }

  return response.data as TranslationFallbackResponse["data"];
}

export function registerBackgroundHandlers(): void {
  browser.runtime.onMessage.addListener(
    (message: ExtensionMessage, sender, sendResponse: (response: ExtensionResponse) => void) => {
      if (message.type === "offscreen.task.local") {
        return false;
      }

      if (message.type === "offscreen.task") {
        void runOffscreenTask(message.payload)
          .then((data) => {
            void recordRuntimeSuccess("offscreen");
            sendResponse({
              ok: true,
              type: "offscreen.task",
              data,
            });
          })
          .catch((error: unknown) => {
            logger.error("Offscreen task dispatch failed", { error });
            void recordRuntimeFailure("offscreen", "Offscreen task dispatch failed.");
            sendResponse(toErrorResponse(message.type, error));
          });
        return true;
      }

      const tabId = sender.tab?.id;
      if (!tabId) {
        sendResponse({
          ok: false,
          type: message.type,
          error: "Missing sender tab context",
        });
        return false;
      }

      if (message.type === "language.resolve") {
        void resolveInTab(tabId)
          .then((data) => {
            void updateTabSessionState(tabId, {
              url: sender.tab?.url,
              title: sender.tab?.title,
              lastCapability: data.capability,
              lastCapabilityAt: new Date().toISOString(),
              uiStatus: "idle",
            });
            sendResponse({
              ok: true,
              type: "language.resolve",
              data,
            });
          })
          .catch((error: unknown) => {
            logger.error("Language resolve failed", { error, tabId });
            void recordRuntimeFailure("permissions", "Language resolve failed in background.");
            sendResponse(toErrorResponse(message.type, error));
          });
        return true;
      }

      if (message.type === "language.switch") {
        void (async () => {
          try {
            await notifyStatus(tabId, {
              status: "switching",
              targetLanguage: message.payload.targetLanguage,
            });

            const nativeResult = await switchInTab(tabId, message.payload.targetLanguage);

            if (nativeResult.status === "success" || nativeResult.status === "partial") {
              const capability = {
                ...nativeResult.capability,
                pageLang: message.payload.targetLanguage,
              };
              const entries = resolveLanguageEntries(capability, [
                ...DEFAULT_FALLBACK_LANGUAGE_CODES,
              ]);

              await notifyStatus(tabId, {
                status: "success",
                targetLanguage: message.payload.targetLanguage,
              });
              incrementMetric("switch.end-to-end.native-success", 1);
              await updateTabSessionState(tabId, {
                url: sender.tab?.url,
                title: sender.tab?.title,
                lastCapability: capability,
                lastCapabilityAt: new Date().toISOString(),
                lastSwitchStatus: nativeResult.status,
                lastSwitchTarget: message.payload.targetLanguage,
                lastSwitchAt: new Date().toISOString(),
                activeProvider: "native-site-switch",
                providerSelectionReason: "Native switch completed successfully.",
                uiStatus: "success",
              });
              await recordRuntimeSuccess("switcher");

              sendResponse({
                ok: true,
                type: "language.switch",
                data: {
                  status: "success",
                  targetLanguage: message.payload.targetLanguage,
                  capability,
                  entries,
                  nativeResult,
                },
              });
              return;
            }

            await notifyStatus(tabId, {
              status: "fallback",
              targetLanguage: message.payload.targetLanguage,
              detail: "Native switch failed, using translation fallback.",
            });

            const fallbackResult = await fallbackInTab(
              tabId,
              message.payload.targetLanguage,
              nativeResult.capability.pageLang,
            );

            if (fallbackResult.translationResult?.status === "success") {
              incrementMetric("switch.end-to-end.translation-fallback-success", 1);
              await updateTabSessionState(tabId, {
                url: sender.tab?.url,
                title: sender.tab?.title,
                lastCapability: fallbackResult.capability,
                lastCapabilityAt: new Date().toISOString(),
                lastSwitchStatus: "success",
                lastSwitchTarget: message.payload.targetLanguage,
                lastSwitchAt: new Date().toISOString(),
                activeProvider: fallbackResult.translationResult
                  .provider as TabRuntimeSessionState["activeProvider"],
                providerSelectionReason: getProviderSelectionReason(
                  fallbackResult.translationResult,
                ),
                uiStatus: "fallback",
              });
              await recordRuntimeSuccess("provider");
              sendResponse({
                ok: true,
                type: "language.switch",
                data: fallbackResult,
              });
              return;
            }

            await notifyStatus(tabId, {
              status: "failed",
              targetLanguage: message.payload.targetLanguage,
            });
            incrementMetric("switch.end-to-end.failed", 1);
            await updateTabSessionState(tabId, {
              url: sender.tab?.url,
              title: sender.tab?.title,
              lastCapability: fallbackResult.capability,
              lastCapabilityAt: new Date().toISOString(),
              lastSwitchStatus: "failed",
              lastSwitchTarget: message.payload.targetLanguage,
              lastSwitchAt: new Date().toISOString(),
              activeProvider: fallbackResult.translationResult
                ?.provider as TabRuntimeSessionState["activeProvider"],
              providerSelectionReason: getProviderSelectionReason(fallbackResult.translationResult),
              uiStatus: "failed",
            });
            await recordRuntimeFailure(
              "provider",
              "Fallback translation failed after native switching failed.",
            );

            sendResponse({
              ok: true,
              type: "language.switch",
              data: {
                ...fallbackResult,
                status: "failed",
              },
            });
          } catch (error: unknown) {
            logger.error("Language switch failed", { error, tabId });
            void recordRuntimeFailure("switcher", "Language switch failed in background.");
            sendResponse(toErrorResponse(message.type, error));
          }
        })();
        return true;
      }

      if (message.type === "translation.fallback") {
        void (async () => {
          try {
            await notifyStatus(tabId, {
              status: "fallback",
              targetLanguage: message.payload.targetLanguage,
            });
            const result = await fallbackInTab(
              tabId,
              message.payload.targetLanguage,
              message.payload.sourceLanguage,
            );
            await updateTabSessionState(tabId, {
              url: sender.tab?.url,
              title: sender.tab?.title,
              lastCapability: result.capability,
              lastCapabilityAt: new Date().toISOString(),
              lastSwitchStatus:
                result.translationResult?.status === "success" ? "success" : "failed",
              lastSwitchTarget: message.payload.targetLanguage,
              lastSwitchAt: new Date().toISOString(),
              activeProvider: result.translationResult
                ?.provider as TabRuntimeSessionState["activeProvider"],
              providerSelectionReason: getProviderSelectionReason(result.translationResult),
              uiStatus: result.translationResult?.status === "success" ? "fallback" : "failed",
            });
            if (result.translationResult?.status === "success") {
              await recordRuntimeSuccess("provider");
            } else {
              await recordRuntimeFailure("provider", "Fallback translation returned failed.");
            }
            sendResponse({
              ok: true,
              type: "translation.fallback",
              data: result,
            });
          } catch (error: unknown) {
            logger.error("Translation fallback failed", { error, tabId });
            void recordRuntimeFailure("provider", "Translation fallback request failed.");
            sendResponse(toErrorResponse(message.type, error));
          }
        })();
        return true;
      }

      return false;
    },
  );
}
