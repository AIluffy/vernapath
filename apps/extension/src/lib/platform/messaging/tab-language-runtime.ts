import type {
  LanguageOperationPayload,
  LanguageResolvePayload,
  TranslationFallbackLocalPayload,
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
import {
  getSameTargetFallbackCapabilityForTab,
  getTranslatedFallbackCapability,
} from "~/lib/platform/runtime/fallback-session";
import { recordRuntimeFailure, recordRuntimeSuccess } from "~/lib/platform/runtime/mode-manager";
import { getSettings } from "~/lib/domains/settings/store";
import {
  DEFAULT_FALLBACK_LANGUAGE_CODES,
  resolveLanguageEntries,
} from "~/lib/domains/language/orchestrator";
import type { SiteLanguageCapability } from "~/lib/domains/language/types";
import {
  createNativeRouteTrace,
  createRestoreStartedTrace,
  getTranslationResultSelectionReason,
} from "~/lib/domains/translation/route-trace";
import { resolveLanguagePreference } from "~/lib/domains/language/language-preferences";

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
    persistSession?: boolean;
  } = {},
): Promise<LanguageResolvePayload> {
  const existingSession = await getTabSessionState(target.tabId);
  const translatedFallbackCapability = getTranslatedFallbackCapability(existingSession, target.url);
  if (!options.suppressPersistence && translatedFallbackCapability) {
    if (!existingSession?.preFallbackCapability && options.persistSession !== false) {
      const timestamp = new Date().toISOString();
      await updateTabSessionState(target.tabId, {
        url: target.url,
        title: target.title,
        lastCapability: translatedFallbackCapability,
        lastCapabilityAt: existingSession?.lastCapabilityAt ?? timestamp,
        preFallbackCapability: translatedFallbackCapability,
        preFallbackCapabilityAt:
          existingSession?.preFallbackCapabilityAt ??
          existingSession?.lastSwitchAt ??
          existingSession?.lastCapabilityAt ??
          timestamp,
      });
    }

    return {
      capability: translatedFallbackCapability,
      entries: resolveLanguageEntries(translatedFallbackCapability, [
        ...DEFAULT_FALLBACK_LANGUAGE_CODES,
      ]),
    };
  }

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
  options: {
    skipRestore?: boolean;
    resolvedCapability?: SiteLanguageCapability;
  } = {},
): Promise<TranslationFallbackResponse["data"]> {
  if (!options.skipRestore) {
    await markFallbackTranslationRestoring(target);
    await restoreFallbackInTab(target);
  }
  const payload: TranslationFallbackLocalPayload = {
    targetLanguage,
    ...(sourceLanguage !== undefined ? { sourceLanguage } : {}),
    ...(options.skipRestore !== undefined ? { skipRestore: options.skipRestore } : {}),
    ...(options.resolvedCapability !== undefined
      ? { resolvedCapability: options.resolvedCapability }
      : {}),
  };
  const response = await sendTabMessage(target.tabId, {
    type: "translation.fallback.local",
    payload,
  });

  if (!response.ok) {
    throw new Error(response.error);
  }

  return response.data as TranslationFallbackResponse["data"];
}

async function markFallbackTranslationRestoring(target: TargetTabContext): Promise<boolean> {
  const existingState = await getTabSessionState(target.tabId);
  if (existingState?.fallbackTranslationState !== "translated") {
    return false;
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

  return true;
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

async function restoreTranslatedFallbackBeforeResolve(target: TargetTabContext): Promise<boolean> {
  const hasTranslatedFallback = await markFallbackTranslationRestoring(target);
  if (!hasTranslatedFallback) {
    return false;
  }

  await restoreFallbackInTab(target);
  return true;
}

async function restoreFallbackBeforePageOperation(
  target: TargetTabContext,
  alreadyRestored: boolean,
): Promise<void> {
  if (alreadyRestored) {
    return;
  }

  await markFallbackTranslationRestoring(target);
  await restoreFallbackInTab(target);
}

function getFallbackTranslationFailureDetail(
  fallbackResult: TranslationFallbackResponse["data"],
): string | undefined {
  const translationResult = fallbackResult.translationResult;
  return (
    translationResult?.latestRouteTrace?.primaryFailureReason ??
    translationResult?.latestRouteTrace?.detail ??
    translationResult?.attemptedProviders?.find((attempt) => attempt.reasonCode === "failed")
      ?.reason
  );
}

async function finishFallbackSwitch(
  target: TargetTabContext,
  targetLanguage: string,
  fallbackResult: TranslationFallbackResponse["data"],
  preFallback: {
    capability: SiteLanguageCapability;
    sourceLanguage?: string;
  },
): Promise<LanguageOperationPayload> {
  const timestamp = new Date().toISOString();
  if (fallbackResult.translationResult?.status === "success") {
    logger.info("Translation fallback succeeded", {
      tabId: target.tabId,
      provider: fallbackResult.translationResult.provider,
    });
    incrementMetric("switch.end-to-end.translation-fallback-success", 1);
    await updateTabSessionState(target.tabId, {
      url: target.url,
      title: target.title,
      lastCapability: preFallback.capability,
      lastCapabilityAt: timestamp,
      preFallbackCapability: preFallback.capability,
      preFallbackCapabilityAt: timestamp,
      lastSwitchStatus: "success",
      lastSwitchTarget: targetLanguage,
      lastSwitchAt: timestamp,
      fallbackTranslationTarget: targetLanguage,
      fallbackTranslationSourceLanguage: preFallback.sourceLanguage,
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
  const failureDetail = getFallbackTranslationFailureDetail(fallbackResult);
  await notifyStatus(target.tabId, {
    status: "failed",
    targetLanguage,
    ...(failureDetail ? { detail: failureDetail } : {}),
  });
  incrementMetric("switch.end-to-end.failed", 1);
  await updateTabSessionState(target.tabId, {
    url: target.url,
    title: target.title,
    lastCapability: preFallback.capability,
    lastCapabilityAt: timestamp,
    lastSwitchStatus: "failed",
    lastSwitchTarget: targetLanguage,
    lastSwitchAt: timestamp,
    activeProvider: fallbackResult.translationResult
      ?.provider as TabRuntimeSessionState["activeProvider"],
    providerSelectionReason: getTranslationResultSelectionReason(fallbackResult.translationResult),
    latestRouteTrace: fallbackResult.translationResult?.latestRouteTrace,
    uiStatus: "failed",
    fallbackTranslationState: "idle",
    fallbackTranslationTarget: undefined,
    fallbackTranslationSourceLanguage: undefined,
    preFallbackCapability: undefined,
    preFallbackCapabilityAt: undefined,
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
): Promise<LanguageOperationPayload> {
  logger.info("Language switch started", { tabId: target.tabId, targetLanguage });
  await notifyStatus(target.tabId, {
    status: "switching",
    targetLanguage,
  });

  const settings = await getSettings();
  const skippedFallbackCapability = await getSameTargetFallbackCapabilityForTab(
    target,
    targetLanguage,
  );
  if (skippedFallbackCapability) {
    await notifyStatus(target.tabId, {
      status: "fallback",
      targetLanguage,
      detail: "Page already has this fallback translation.",
    });
    return {
      status: "fallback",
      targetLanguage,
      capability: skippedFallbackCapability,
      entries: resolveLanguageEntries(skippedFallbackCapability, [
        ...DEFAULT_FALLBACK_LANGUAGE_CODES,
      ]),
    };
  }

  const restoredBeforeResolve = await restoreTranslatedFallbackBeforeResolve(target);
  const resolvedPage = await resolveLanguageForTab(
    target,
    restoredBeforeResolve ? { forceFresh: true } : {},
  );
  const languagePreference = resolveLanguagePreference({
    capability: resolvedPage.capability,
    settings,
    targetLanguage,
  });

  if (languagePreference.sameLanguage) {
    const latestRouteTrace = createNativeRouteTrace({
      targetLanguage,
      outcome: "native-success",
      detail: "Source language already matches the target language.",
    });

    await notifyStatus(target.tabId, {
      status: "success",
      targetLanguage,
      detail: "Source language already matches the target language.",
    });
    await updateTabSessionState(target.tabId, {
      url: target.url,
      title: target.title,
      lastCapability: resolvedPage.capability,
      lastCapabilityAt: new Date().toISOString(),
      lastSwitchStatus: "success",
      lastSwitchTarget: targetLanguage,
      lastSwitchAt: new Date().toISOString(),
      activeProvider: undefined,
      providerSelectionReason: "Source language already matches the target language.",
      latestRouteTrace,
      uiStatus: "success",
      fallbackTranslationState: "idle",
      fallbackTranslationTarget: undefined,
      fallbackTranslationSourceLanguage: undefined,
      preFallbackCapability: undefined,
      preFallbackCapabilityAt: undefined,
    });
    recordLatestRouteTrace(latestRouteTrace);

    return {
      status: "success",
      targetLanguage,
      capability: resolvedPage.capability,
      entries: resolvedPage.entries,
    };
  }

  await restoreFallbackBeforePageOperation(target, restoredBeforeResolve);

  if (!settings.nativeFirst) {
    logger.info("Site language first disabled, starting translation fallback", {
      tabId: target.tabId,
      targetLanguage,
    });
    await notifyStatus(target.tabId, {
      status: "fallback",
      targetLanguage,
      detail: "Site language first is disabled, using translation fallback.",
    });

    const fallbackResult = await fallbackInTab(
      target,
      targetLanguage,
      languagePreference.sourceLanguage,
      {
        skipRestore: true,
        resolvedCapability: resolvedPage.capability,
      },
    );

    return finishFallbackSwitch(target, targetLanguage, fallbackResult, {
      capability: resolvedPage.capability,
      sourceLanguage: languagePreference.sourceLanguage,
    });
  }

  const nativeResponse = await sendTabMessage(target.tabId, {
    type: "language.switch.local",
    payload: {
      targetLanguage,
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
      fallbackTranslationTarget: undefined,
      fallbackTranslationSourceLanguage: undefined,
      preFallbackCapability: undefined,
      preFallbackCapabilityAt: undefined,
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

  const nativeFailurePreference = resolveLanguagePreference({
    capability: nativeResult.capability,
    settings,
    targetLanguage,
  });
  const fallbackResult = await fallbackInTab(
    target,
    targetLanguage,
    nativeFailurePreference.sourceLanguage,
    {
      skipRestore: true,
      resolvedCapability: nativeResult.capability,
    },
  );

  return finishFallbackSwitch(target, targetLanguage, fallbackResult, {
    capability: nativeResult.capability,
    sourceLanguage: nativeFailurePreference.sourceLanguage,
  });
}
