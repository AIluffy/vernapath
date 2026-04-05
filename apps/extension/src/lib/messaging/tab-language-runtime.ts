import type {
  LanguageOperationPayload,
  LanguageResolvePayload,
  TranslationFallbackResponse,
} from "~/lib/messaging/protocol";
import { createLanguageStatusMessage, sendTabMessage } from "~/lib/messaging/rpc";
import { incrementMetric } from "~/lib/shared/metrics";
import { createLogger } from "~/lib/shared/logger";
import { updateTabSessionState, type TabRuntimeSessionState } from "~/lib/runtime/session-state";
import { recordRuntimeFailure, recordRuntimeSuccess } from "~/lib/runtime/mode-manager";
import {
  DEFAULT_FALLBACK_LANGUAGE_CODES,
  resolveLanguageEntries,
} from "~/lib/language/orchestrator";
import { isDebugActionEnabled, type DebugActionId } from "~/lib/debug/actions";

const logger = createLogger("tab-language-runtime");

export interface TargetTabContext {
  tabId: number;
  url?: string;
  title?: string;
}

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
    payload: options,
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

export async function switchLanguageForTab(
  target: TargetTabContext,
  targetLanguage: string,
  options: {
    debugAllowedActions?: DebugActionId[];
  } = {},
): Promise<LanguageOperationPayload> {
  await notifyStatus(target.tabId, {
    status: "switching",
    targetLanguage,
  });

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
      uiStatus: debugStatus,
    });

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
    const capability = {
      ...nativeResult.capability,
      pageLang: targetLanguage,
    };
    const entries = resolveLanguageEntries(capability, [...DEFAULT_FALLBACK_LANGUAGE_CODES]);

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
      uiStatus: "success",
    });
    await recordRuntimeSuccess("switcher");

    return {
      status: "success",
      targetLanguage,
      capability,
      entries,
      nativeResult,
    };
  }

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

  if (fallbackResult.translationResult?.status === "success") {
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
      providerSelectionReason: getProviderSelectionReason(fallbackResult.translationResult),
      uiStatus: "fallback",
    });
    await recordRuntimeSuccess("provider");
    return fallbackResult;
  }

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
    providerSelectionReason: getProviderSelectionReason(fallbackResult.translationResult),
    uiStatus: "failed",
  });
  await recordRuntimeFailure(
    "provider",
    "Fallback translation failed after native switching failed.",
  );

  return {
    ...fallbackResult,
    status: "failed",
  };
}
