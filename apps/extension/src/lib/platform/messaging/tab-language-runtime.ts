import type {
  LanguageOperationPayload,
  LanguageResolvePayload,
  TranslationFallbackResponse,
  TranslationRestoreResponse,
} from "~/lib/platform/messaging/protocol";
import { createLanguageStatusMessage, sendTabMessage } from "~/lib/platform/messaging/rpc";
import { incrementMetric, recordLatestRouteTrace } from "~/lib/support/shared/metrics";
import { createLogger } from "~/lib/support/shared/logger";
import {
  getTabSessionState,
  updateTabSessionState,
  type TabRuntimeSessionState,
} from "~/lib/platform/runtime/session-state";
import { recordRuntimeFailure, recordRuntimeSuccess } from "~/lib/platform/runtime/mode-manager";
import { getSettings } from "~/lib/platform/storage/settings";
import {
  DEFAULT_FALLBACK_LANGUAGE_CODES,
  resolveLanguageEntries,
} from "~/lib/domains/language/orchestrator";
import { isDebugActionEnabled, type DebugActionId } from "~/lib/support/debug/actions";
import {
  createNativeRouteTrace,
  createRestoreStartedTrace,
  getTranslationResultSelectionReason,
} from "~/lib/domains/translation/route-trace";

const logger = createLogger("tab-language-runtime");

export interface TargetTabContext {
  tabId: number;
  url?: string;
  title?: string;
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
    logger.warn("Failed to notify tab status", { error, tabId, payload });
  }
}

export async function resolveLanguageForTab(
  target: TargetTabContext,
  options: {
    forceFresh?: boolean;
    useRecipeCache?: boolean;
    suppressPersistence?: boolean;
    debugAllowedActions?: DebugActionId[];
    persistSession?: boolean;
  } = {},
): Promise<LanguageResolvePayload> {
  const response = await sendTabMessage(target.tabId, {
    type: "language.resolve.local",
    payload: {
      ...options,
      tabId: target.tabId,
    },
  });

  if (!response.ok) {
    throw new Error(response.error);
  }

  const data = response.data as LanguageResolvePayload;
  if (options.persistSession !== false) {
    await updateTabSessionState(target.tabId, {
      url: target.url,
      title: target.title,
      lastCapability: data.capability,
      lastCapabilityAt: new Date().toISOString(),
      uiStatus: "idle",
    });
  }

  return data;
}

async function fallbackInTab(
  target: TargetTabContext,
  targetLanguage: string,
  sourceLanguage?: string,
  debugAllowedActions?: DebugActionId[],
): Promise<TranslationFallbackResponse["data"]> {
  await markFallbackTranslationRestoring(target);
  await restoreFallbackInTab(target);
  const response = await sendTabMessage(target.tabId, {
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

async function markFallbackTranslationRestoring(target: TargetTabContext): Promise<void> {
  const existingState = await getTabSessionState(target.tabId);
  if (existingState?.fallbackTranslationState !== "translated") {
    return;
  }

  const latestRouteTrace = createRestoreStartedTrace(existingState.latestRouteTrace);
  await updateTabSessionState(target.tabId, {
    url: target.url,
    title: target.title,
    fallbackTranslationState: "restoring",
    latestRouteTrace,
  });
  if (latestRouteTrace) {
    recordLatestRouteTrace(latestRouteTrace);
  }
}

async function restoreFallbackInTab(
  target: TargetTabContext,
): Promise<TranslationRestoreResponse["data"]> {
  const response = await sendTabMessage(target.tabId, {
    type: "translation.restore.local",
  });

  if (!response.ok) {
    throw new Error(response.error);
  }

  return response.data as TranslationRestoreResponse["data"];
}

async function finishFallbackSwitch(
  target: TargetTabContext,
  targetLanguage: string,
  fallbackResult: TranslationFallbackResponse["data"],
): Promise<LanguageOperationPayload> {
  if (fallbackResult.translationResult?.status === "success") {
    logger.info("Translation fallback succeeded", {
      tabId: target.tabId,
      provider: fallbackResult.translationResult.provider,
    });
    incrementMetric("switch.end-to-end.translation-fallback-success", 1);
    await updateTabSessionState(target.tabId, {
      url: target.url,
      title: target.title,
      lastCapability: fallbackResult.capability,
      lastCapabilityAt: new Date().toISOString(),
      lastSwitchStatus: "success",
      lastSwitchTarget: targetLanguage,
      lastSwitchAt: new Date().toISOString(),
      activeProvider: fallbackResult.translationResult
        .provider as TabRuntimeSessionState["activeProvider"],
      providerSelectionReason: getTranslationResultSelectionReason(
        fallbackResult.translationResult,
      ),
      latestRouteTrace: fallbackResult.translationResult?.latestRouteTrace,
      uiStatus: "fallback",
      fallbackTranslationState: "translated",
    });
    if (fallbackResult.translationResult?.latestRouteTrace) {
      recordLatestRouteTrace(fallbackResult.translationResult.latestRouteTrace);
    }
    await recordRuntimeSuccess("provider");
    return fallbackResult;
  }

  logger.warn("Translation fallback failed", {
    tabId: target.tabId,
    targetLanguage,
    status: fallbackResult.translationResult?.status,
  });
  await notifyStatus(target.tabId, {
    status: "failed",
    targetLanguage,
  });
  incrementMetric("switch.end-to-end.failed", 1);
  await updateTabSessionState(target.tabId, {
    url: target.url,
    title: target.title,
    lastCapability: fallbackResult.capability,
    lastCapabilityAt: new Date().toISOString(),
    lastSwitchStatus: "failed",
    lastSwitchTarget: targetLanguage,
    lastSwitchAt: new Date().toISOString(),
    activeProvider: fallbackResult.translationResult
      ?.provider as TabRuntimeSessionState["activeProvider"],
    providerSelectionReason: getTranslationResultSelectionReason(fallbackResult.translationResult),
    latestRouteTrace: fallbackResult.translationResult?.latestRouteTrace,
    uiStatus: "failed",
    fallbackTranslationState: "idle",
  });
  if (fallbackResult.translationResult?.latestRouteTrace) {
    recordLatestRouteTrace(fallbackResult.translationResult.latestRouteTrace);
  }
  await recordRuntimeFailure(
    "provider",
    "Fallback translation failed after native switching failed.",
  );

  return {
    ...fallbackResult,
    status: "failed",
  };
}

export async function switchLanguageForTab(
  target: TargetTabContext,
  targetLanguage: string,
  options: {
    debugAllowedActions?: DebugActionId[];
  } = {},
): Promise<LanguageOperationPayload> {
  await markFallbackTranslationRestoring(target);
  await restoreFallbackInTab(target);
  logger.info("Language switch started", { tabId: target.tabId, targetLanguage });
  await notifyStatus(target.tabId, {
    status: "switching",
    targetLanguage,
  });

  const settings = await getSettings();
  if (!settings.nativeFirst && !options.debugAllowedActions) {
    logger.info("Native First disabled, starting translation fallback", {
      tabId: target.tabId,
      targetLanguage,
    });
    await notifyStatus(target.tabId, {
      status: "fallback",
      targetLanguage,
      detail: "Native First is disabled, using translation fallback.",
    });

    const fallbackResult = await fallbackInTab(
      target,
      targetLanguage,
      undefined,
      options.debugAllowedActions,
    );

    return finishFallbackSwitch(target, targetLanguage, fallbackResult);
  }

  const nativeResponse = await sendTabMessage(target.tabId, {
    type: "language.switch.local",
    payload: {
      targetLanguage,
      debugAllowedActions: options.debugAllowedActions,
    },
  });

  if (!nativeResponse.ok) {
    throw new Error(nativeResponse.error);
  }

  const nativePayload = nativeResponse.data as LanguageOperationPayload;
  const nativeResult = nativePayload.nativeResult;
  if (!nativeResult) {
    throw new Error("Native switch payload is missing verification data.");
  }

  if (options.debugAllowedActions) {
    if (!isDebugActionEnabled("native.switch", options.debugAllowedActions)) {
      throw new Error("Enable native.switch in the debug whitelist to run native switch tests.");
    }

    const debugCapability =
      nativeResult.status === "success" || nativeResult.status === "partial"
        ? {
            ...nativeResult.capability,
            pageLang: targetLanguage,
          }
        : nativeResult.capability;
    const debugEntries = resolveLanguageEntries(debugCapability, [
      ...DEFAULT_FALLBACK_LANGUAGE_CODES,
    ]);
    const debugStatus =
      nativeResult.status === "success" || nativeResult.status === "partial" ? "success" : "failed";
    const latestRouteTrace = createNativeRouteTrace({
      targetLanguage,
      outcome: debugStatus === "success" ? "native-success" : "native-failed",
      detail:
        debugStatus === "success"
          ? "Native switch completed successfully."
          : (nativeResult.failureReason ??
            "Native switch failed under the active debug whitelist without translation fallback."),
    });

    await notifyStatus(target.tabId, {
      status: debugStatus,
      targetLanguage,
      detail:
        debugStatus === "failed"
          ? "Native switch test failed without invoking translation fallback because the debug whitelist is active."
          : undefined,
    });
    incrementMetric(
      debugStatus === "success" ? "switch.end-to-end.native-success" : "switch.end-to-end.failed",
      1,
    );
    await updateTabSessionState(target.tabId, {
      url: target.url,
      title: target.title,
      lastCapability: debugCapability,
      lastCapabilityAt: new Date().toISOString(),
      lastSwitchStatus: nativeResult.status,
      lastSwitchTarget: targetLanguage,
      lastSwitchAt: new Date().toISOString(),
      activeProvider: "native-site-switch",
      providerSelectionReason:
        debugStatus === "success"
          ? "Native switch completed successfully."
          : (nativeResult.failureReason ??
            "Native switch failed under the active debug whitelist without translation fallback."),
      latestRouteTrace,
      uiStatus: debugStatus,
      fallbackTranslationState: "idle",
    });
    recordLatestRouteTrace(latestRouteTrace);

    if (debugStatus === "success") {
      await recordRuntimeSuccess("switcher");
    } else {
      await recordRuntimeFailure(
        "switcher",
        "Native switch test failed under the active debug whitelist.",
      );
    }

    return {
      status: debugStatus,
      targetLanguage,
      capability: debugCapability,
      entries: debugEntries,
      nativeResult,
    };
  }

  if (nativeResult.status === "success" || nativeResult.status === "partial") {
    logger.info("Native switch succeeded", {
      tabId: target.tabId,
      status: nativeResult.status,
    });
    const capability = {
      ...nativeResult.capability,
      pageLang: targetLanguage,
    };
    const entries = resolveLanguageEntries(capability, [...DEFAULT_FALLBACK_LANGUAGE_CODES]);
    const latestRouteTrace = createNativeRouteTrace({
      targetLanguage,
      outcome: "native-success",
      detail: "Native switch completed successfully.",
    });

    await notifyStatus(target.tabId, {
      status: "success",
      targetLanguage,
    });
    incrementMetric("switch.end-to-end.native-success", 1);
    await updateTabSessionState(target.tabId, {
      url: target.url,
      title: target.title,
      lastCapability: capability,
      lastCapabilityAt: new Date().toISOString(),
      lastSwitchStatus: nativeResult.status,
      lastSwitchTarget: targetLanguage,
      lastSwitchAt: new Date().toISOString(),
      activeProvider: "native-site-switch",
      providerSelectionReason: "Native switch completed successfully.",
      latestRouteTrace,
      uiStatus: "success",
      fallbackTranslationState: "idle",
    });
    recordLatestRouteTrace(latestRouteTrace);
    await recordRuntimeSuccess("switcher");

    return {
      status: "success",
      targetLanguage,
      capability,
      entries,
      nativeResult,
    };
  }

  logger.info("Native switch failed, starting translation fallback", {
    tabId: target.tabId,
    targetLanguage,
    failureReason: nativeResult.failureReason,
  });
  await notifyStatus(target.tabId, {
    status: "fallback",
    targetLanguage,
    detail: "Native switch failed, using translation fallback.",
  });

  const fallbackResult = await fallbackInTab(
    target,
    targetLanguage,
    nativeResult.capability.pageLang,
    options.debugAllowedActions,
  );

  return finishFallbackSwitch(target, targetLanguage, fallbackResult);
}
