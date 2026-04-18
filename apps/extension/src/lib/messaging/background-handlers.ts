import { isDashboardPageUrl, openOrFocusDashboardPage } from "~/lib/browser/dashboard-page";
import { runOffscreenTask } from "~/lib/browser/offscreen";
import {
  dispatchExecutionProviderTask,
  dispatchExecutionTranslate,
  dispatchExecutionTranslateBatch,
} from "~/lib/execution-providers/dispatcher";
import {
  clearCapabilityCache,
  removeCachedCapability,
  setCachedCapability,
} from "~/lib/language/capability-cache";
import { clearRecipeCache, invalidateRecipe, setCachedRecipe } from "~/lib/language/recipe-cache";
import {
  clearPageDebugPanelCaches,
  getPageDebugPanelSnapshot,
} from "~/lib/diagnostics/page-debug-panel";
import {
  getTabSessionState,
  clearTabSessionState,
  updateTabSessionState,
  type TabRuntimeSessionState,
} from "~/lib/runtime/session-state";
import { recordRuntimeFailure, recordRuntimeSuccess } from "~/lib/runtime/mode-manager";
import { captureDashboardTargetTab } from "~/lib/runtime/dashboard-target";
import { createLogger } from "~/lib/shared/logger";
import { recordLatestRouteTrace } from "~/lib/shared/metrics";
import { updateExtensionState } from "~/lib/storage/state";
import {
  clearStoredAiProviderStates,
  setStoredAiProviderState,
} from "~/lib/ai/runtime/model-state";
import type {
  ExtensionMessage,
  ExtensionResponse,
  TranslationFallbackResponse,
  TranslationRestoreResponse,
} from "~/lib/messaging/protocol";
import { createLanguageStatusMessage, sendTabMessage } from "~/lib/messaging/rpc";
import { resolveLanguageForTab, switchLanguageForTab } from "~/lib/messaging/tab-language-runtime";
import type { DebugActionId } from "~/lib/debug/actions";
import {
  createRestoreResultTrace,
  createRestoreStartedTrace,
  getTranslationResultSelectionReason,
} from "~/lib/translation/route-trace";

const logger = createLogger("background-handlers");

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

async function fallbackInTab(
  tabId: number,
  targetLanguage: string,
  sourceLanguage?: string,
  debugAllowedActions?: DebugActionId[],
): Promise<TranslationFallbackResponse["data"]> {
  await restoreInTab(tabId);
  const response = await sendTabMessage(tabId, {
    type: "translation.fallback.local",
    payload: {
      targetLanguage,
      sourceLanguage,
      debugAllowedActions,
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

export function registerBackgroundHandlers(): void {
  browser.runtime.onMessage.addListener(
    (message: ExtensionMessage, sender, sendResponse: (response: ExtensionResponse) => void) => {
      if (message.type === "offscreen.task.local") {
        return false;
      }

      if (message.type === "storage.local.proxy") {
        void Promise.resolve()
          .then(async () => {
            if (message.payload.operation === "get") {
              sendResponse({
                ok: true,
                type: "storage.local.proxy",
                data: await browser.storage.local.get(message.payload.keys ?? null),
              });
              return;
            }

            if (message.payload.operation === "set") {
              await browser.storage.local.set(message.payload.items);
              sendResponse({
                ok: true,
                type: "storage.local.proxy",
                data: {},
              });
              return;
            }

            if (message.payload.operation === "remove") {
              await browser.storage.local.remove(message.payload.keys);
              sendResponse({
                ok: true,
                type: "storage.local.proxy",
                data: {},
              });
              return;
            }

            if (message.payload.operation === "extension-state.patch") {
              sendResponse({
                ok: true,
                type: "storage.local.proxy",
                data: await updateExtensionState(message.payload.patch),
              });
              return;
            }

            if (message.payload.operation === "tab-session.patch") {
              sendResponse({
                ok: true,
                type: "storage.local.proxy",
                data: await updateTabSessionState(message.payload.tabId, message.payload.patch),
              });
              return;
            }

            if (message.payload.operation === "tab-session.clear") {
              await clearTabSessionState(message.payload.tabId);
              sendResponse({
                ok: true,
                type: "storage.local.proxy",
                data: {},
              });
              return;
            }

            if (message.payload.operation === "capability-cache.set") {
              await setCachedCapability(
                message.payload.url,
                message.payload.capability,
                message.payload.probes ?? [],
              );
              sendResponse({
                ok: true,
                type: "storage.local.proxy",
                data: {},
              });
              return;
            }

            if (message.payload.operation === "capability-cache.remove") {
              await removeCachedCapability(message.payload.url);
              sendResponse({
                ok: true,
                type: "storage.local.proxy",
                data: {},
              });
              return;
            }

            if (message.payload.operation === "capability-cache.clear") {
              await clearCapabilityCache();
              sendResponse({
                ok: true,
                type: "storage.local.proxy",
                data: {},
              });
              return;
            }

            if (message.payload.operation === "recipe-cache.set") {
              sendResponse({
                ok: true,
                type: "storage.local.proxy",
                data:
                  (await setCachedRecipe(
                    message.payload.url,
                    message.payload.capability,
                    message.payload.probes,
                    message.payload.options,
                  )) ?? null,
              });
              return;
            }

            if (message.payload.operation === "recipe-cache.remove") {
              await invalidateRecipe(message.payload.url);
              sendResponse({
                ok: true,
                type: "storage.local.proxy",
                data: {},
              });
              return;
            }

            if (message.payload.operation === "recipe-cache.clear") {
              await clearRecipeCache();
              sendResponse({
                ok: true,
                type: "storage.local.proxy",
                data: {},
              });
              return;
            }

            if (message.payload.operation === "extension-state.ai-provider.upsert") {
              await setStoredAiProviderState(message.payload.state);
              sendResponse({
                ok: true,
                type: "storage.local.proxy",
                data: {},
              });
              return;
            }

            await clearStoredAiProviderStates();
            sendResponse({
              ok: true,
              type: "storage.local.proxy",
              data: {},
            });
          })
          .catch((error: unknown) => {
            sendResponse(toErrorResponse(message.type, error));
          });
        return true;
      }

      if (message.type === "offscreen.task") {
        void (async () => {
          if (message.payload.task === "execution.provider-task") {
            const result = await dispatchExecutionProviderTask(
              message.payload.providerTask,
              message.payload.providerId,
              {
                ...message.payload.providerContext,
                currentHost: "background",
              },
            );
            return {
              task: "execution.provider-task",
              providerId: message.payload.providerId,
              status: result.status,
            } as const;
          }

          if (message.payload.task === "execution.translate") {
            const result = await dispatchExecutionTranslate(
              {
                providerId: message.payload.providerId,
                sourceLanguage: message.payload.sourceLanguage,
                targetLanguage: message.payload.targetLanguage,
                text: message.payload.text,
              },
              {
                ...message.payload.providerContext,
                currentHost: "background",
              },
            );

            return {
              task: "execution.translate",
              providerId: message.payload.providerId,
              result,
            } as const;
          }

          if (message.payload.task === "execution.translate-batch") {
            const result = await dispatchExecutionTranslateBatch(
              {
                providerId: message.payload.providerId,
                sourceLanguage: message.payload.sourceLanguage,
                targetLanguage: message.payload.targetLanguage,
                texts: message.payload.texts,
              },
              {
                ...message.payload.providerContext,
                currentHost: "background",
              },
            );

            return {
              task: "execution.translate-batch",
              providerId: message.payload.providerId,
              result,
            } as const;
          }

          return runOffscreenTask(message.payload);
        })()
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

      if (message.type === "dashboard.open") {
        void Promise.resolve()
          .then(async () => {
            if (sender.tab?.id != null && !isDashboardPageUrl(sender.tab.url)) {
              await captureDashboardTargetTab(sender.tab);
            }
            await openOrFocusDashboardPage(message.payload.route);
          })
          .then(() => {
            sendResponse({
              ok: true,
              type: "dashboard.open",
              data: {
                route: message.payload.route,
              },
            });
          })
          .catch((error: unknown) => {
            logger.error("Failed to open dashboard page", {
              error,
              route: message.payload.route,
            });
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
        void resolveLanguageForTab(
          {
            tabId,
            url: sender.tab?.url,
            title: sender.tab?.title,
          },
          {
            forceFresh: message.payload?.forceFresh,
          },
        )
          .then((data) => {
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

      if (message.type === "debug.panel.snapshot") {
        void getPageDebugPanelSnapshot(
          {
            tabId,
            url: sender.tab?.url,
            title: sender.tab?.title,
          },
          {
            forceFresh: message.payload?.forceFresh,
          },
        )
          .then((data) => {
            sendResponse({
              ok: true,
              type: "debug.panel.snapshot",
              data,
            });
          })
          .catch((error: unknown) => {
            logger.error("Debug panel snapshot failed", { error, tabId });
            sendResponse(toErrorResponse(message.type, error));
          });
        return true;
      }

      if (message.type === "debug.panel.clear-page-caches") {
        void clearPageDebugPanelCaches({
          tabId,
          url: sender.tab?.url,
          title: sender.tab?.title,
        })
          .then((data) => {
            sendResponse({
              ok: true,
              type: "debug.panel.clear-page-caches",
              data,
            });
          })
          .catch((error: unknown) => {
            logger.error("Debug panel cache clear failed", { error, tabId });
            sendResponse(toErrorResponse(message.type, error));
          });
        return true;
      }

      if (message.type === "language.switch") {
        void (async () => {
          try {
            const result = await switchLanguageForTab(
              {
                tabId,
                url: sender.tab?.url,
                title: sender.tab?.title,
              },
              message.payload.targetLanguage,
              {
                debugAllowedActions: message.payload.debugAllowedActions,
              },
            );
            sendResponse({
              ok: true,
              type: "language.switch",
              data: result,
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
            await markFallbackTranslationRestoring(tabId, {
              url: sender.tab?.url,
              title: sender.tab?.title,
            });
            await notifyStatus(tabId, {
              status: "fallback",
              targetLanguage: message.payload.targetLanguage,
            });
            const result = await fallbackInTab(
              tabId,
              message.payload.targetLanguage,
              message.payload.sourceLanguage,
              message.payload.debugAllowedActions,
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
              providerSelectionReason: getTranslationResultSelectionReason(
                result.translationResult,
              ),
              latestRouteTrace: result.translationResult?.latestRouteTrace,
              uiStatus: result.translationResult?.status === "success" ? "fallback" : "failed",
              fallbackTranslationState:
                result.translationResult?.status === "success" ? "translated" : "idle",
            });
            if (result.translationResult?.latestRouteTrace) {
              recordLatestRouteTrace(result.translationResult.latestRouteTrace);
            }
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

      if (message.type === "translation.restore") {
        void (async () => {
          try {
            await markFallbackTranslationRestoring(tabId, {
              url: sender.tab?.url,
              title: sender.tab?.title,
            });
            const result = await restoreInTab(tabId);
            const existingState = await getTabSessionState(tabId);
            const latestRouteTrace = createRestoreResultTrace(
              existingState?.latestRouteTrace,
              result.restored,
            );
            await updateTabSessionState(tabId, {
              url: sender.tab?.url,
              title: sender.tab?.title,
              latestRouteTrace,
              ...(result.restored
                ? {
                    activeProvider: undefined,
                    providerSelectionReason: "Fallback translation restored to original content.",
                    uiStatus: "idle" as const,
                    fallbackTranslationState: "idle" as const,
                  }
                : {}),
            });
            if (latestRouteTrace) {
              recordLatestRouteTrace(latestRouteTrace);
            }
            sendResponse({
              ok: true,
              type: "translation.restore",
              data: result,
            });
          } catch (error: unknown) {
            logger.error("Translation restore failed", { error, tabId });
            sendResponse(toErrorResponse(message.type, error));
          }
        })();
        return true;
      }

      return false;
    },
  );
}
