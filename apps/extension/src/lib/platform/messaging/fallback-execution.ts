import type {
  LanguageOperationPayload,
  LanguageResolvePayload,
  TranslationFallbackLocalPayload,
  TranslationFallbackResponse,
  TranslationRestoreResponse,
} from "~/lib/platform/messaging/protocol";
import { sendTabMessage } from "~/lib/platform/messaging/rpc";
import { incrementMetric } from "~/lib/support/shared/metrics";
import { createLogger } from "~/lib/support/shared/logger";
import { type TabRuntimeSessionState } from "~/lib/platform/runtime/session-state";
import { getSameTargetFallbackCapabilityForTab } from "~/lib/platform/runtime/fallback-session";
import { recordRuntimeFailure, recordRuntimeSuccess } from "~/lib/platform/runtime/mode-manager";
import { getSettings } from "~/lib/domains/settings/store";
import {
  DEFAULT_FALLBACK_LANGUAGE_CODES,
  resolveLanguageEntries,
} from "~/lib/domains/language/orchestrator";
import type { SiteLanguageCapability } from "~/lib/domains/language/types";
import {
  createNativeRouteTrace,
  getTranslationResultSelectionReason,
} from "~/lib/domains/translation/route-trace";
import { resolveLanguagePreference } from "~/lib/domains/language/language-preferences";
import { resolveLanguageForTab } from "~/lib/platform/messaging/resolve-language";
import {
  markFallbackTranslationRestoring,
  notifyStatus,
  notifyStatusAndUpdateSession,
  recordSessionRouteTrace,
  updateTargetTabSession,
  type TargetTabContext,
} from "~/lib/platform/messaging/session-notifier";

const logger = createLogger("tab-fallback-execution");

async function restorePageTranslationFallbackInTab(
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

async function runPageTranslationFallbackInTab(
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
    await restorePageTranslationFallbackInTab(target);
  }

  const payload: TranslationFallbackLocalPayload = {
    tabId: target.tabId,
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

async function restoreTranslatedFallbackBeforeResolve(target: TargetTabContext): Promise<boolean> {
  const hasTranslatedFallback = await markFallbackTranslationRestoring(target);
  if (!hasTranslatedFallback) {
    return false;
  }

  await restorePageTranslationFallbackInTab(target);
  return true;
}

async function restorePageTranslationFallbackBeforePageOperation(
  target: TargetTabContext,
  alreadyRestored: boolean,
): Promise<void> {
  if (alreadyRestored) {
    return;
  }

  await markFallbackTranslationRestoring(target);
  await restorePageTranslationFallbackInTab(target);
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

async function finishPageTranslationFallbackSwitch(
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
    await updateTargetTabSession(target, {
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
      lastLanguageStatus: {
        status: "fallback",
        targetLanguage,
      },
    });
    recordSessionRouteTrace(fallbackResult.translationResult?.latestRouteTrace);
    await recordRuntimeSuccess("provider");
    return fallbackResult;
  }

  logger.warn("Translation fallback failed", {
    tabId: target.tabId,
    targetLanguage,
    status: fallbackResult.translationResult?.status,
  });
  const failureDetail = getFallbackTranslationFailureDetail(fallbackResult);
  incrementMetric("switch.end-to-end.failed", 1);
  await notifyStatusAndUpdateSession(
    target,
    {
      status: "failed",
      targetLanguage,
      ...(failureDetail ? { detail: failureDetail } : {}),
    },
    {
      lastCapability: preFallback.capability,
      lastCapabilityAt: timestamp,
      lastSwitchStatus: "failed",
      lastSwitchTarget: targetLanguage,
      lastSwitchAt: timestamp,
      activeProvider: fallbackResult.translationResult
        ?.provider as TabRuntimeSessionState["activeProvider"],
      providerSelectionReason: getTranslationResultSelectionReason(
        fallbackResult.translationResult,
      ),
      latestRouteTrace: fallbackResult.translationResult?.latestRouteTrace,
      uiStatus: "failed",
      fallbackTranslationState: "idle",
      fallbackTranslationTarget: undefined,
      fallbackTranslationSourceLanguage: undefined,
      preFallbackCapability: undefined,
      preFallbackCapabilityAt: undefined,
    },
  );
  recordSessionRouteTrace(fallbackResult.translationResult?.latestRouteTrace);
  await recordRuntimeFailure(
    "provider",
    "Fallback translation failed after native switching failed.",
  );

  return {
    ...fallbackResult,
    status: "failed",
  };
}

async function finishSameLanguageSwitch(
  target: TargetTabContext,
  targetLanguage: string,
  resolvedPage: LanguageResolvePayload,
): Promise<LanguageOperationPayload> {
  const timestamp = new Date().toISOString();
  const latestRouteTrace = createNativeRouteTrace({
    targetLanguage,
    outcome: "native-success",
    detail: "Source language already matches the target language.",
  });

  await notifyStatusAndUpdateSession(
    target,
    {
      status: "success",
      targetLanguage,
      detail: "Source language already matches the target language.",
    },
    {
      lastCapability: resolvedPage.capability,
      lastCapabilityAt: timestamp,
      lastSwitchStatus: "success",
      lastSwitchTarget: targetLanguage,
      lastSwitchAt: timestamp,
      activeProvider: undefined,
      providerSelectionReason: "Source language already matches the target language.",
      latestRouteTrace,
      uiStatus: "success",
      fallbackTranslationState: "idle",
      fallbackTranslationTarget: undefined,
      fallbackTranslationSourceLanguage: undefined,
      preFallbackCapability: undefined,
      preFallbackCapabilityAt: undefined,
    },
  );
  recordSessionRouteTrace(latestRouteTrace);

  return {
    status: "success",
    targetLanguage,
    capability: resolvedPage.capability,
    entries: resolvedPage.entries,
  };
}

async function finishNativeSwitch(
  target: TargetTabContext,
  targetLanguage: string,
  nativePayload: LanguageOperationPayload,
): Promise<LanguageOperationPayload> {
  const nativeResult = nativePayload.nativeResult;
  if (!nativeResult) {
    throw new Error("Native switch payload is missing verification data.");
  }

  if (nativeResult.status !== "success" && nativeResult.status !== "partial") {
    throw new Error("Native switch did not complete successfully.");
  }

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
  const timestamp = new Date().toISOString();

  incrementMetric("switch.end-to-end.native-success", 1);
  await notifyStatusAndUpdateSession(
    target,
    {
      status: "success",
      targetLanguage,
    },
    {
      lastCapability: capability,
      lastCapabilityAt: timestamp,
      lastSwitchStatus: nativeResult.status,
      lastSwitchTarget: targetLanguage,
      lastSwitchAt: timestamp,
      activeProvider: "native-site-switch",
      providerSelectionReason: "Native switch completed successfully.",
      latestRouteTrace,
      uiStatus: "success",
      fallbackTranslationState: "idle",
      fallbackTranslationTarget: undefined,
      fallbackTranslationSourceLanguage: undefined,
      preFallbackCapability: undefined,
      preFallbackCapabilityAt: undefined,
    },
  );
  recordSessionRouteTrace(latestRouteTrace);
  await recordRuntimeSuccess("switcher");

  return {
    status: "success",
    targetLanguage,
    capability,
    entries,
    nativeResult,
  };
}

export async function switchLanguageForTab(
  target: TargetTabContext,
  targetLanguage: string,
): Promise<LanguageOperationPayload> {
  logger.info("Language switch started", { tabId: target.tabId, targetLanguage });
  await notifyStatus(target, {
    status: "switching",
    targetLanguage,
  });

  const settings = await getSettings();
  const skippedFallbackCapability = await getSameTargetFallbackCapabilityForTab(
    target,
    targetLanguage,
  );
  if (skippedFallbackCapability) {
    await notifyStatus(target, {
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
    return finishSameLanguageSwitch(target, targetLanguage, resolvedPage);
  }

  await restorePageTranslationFallbackBeforePageOperation(target, restoredBeforeResolve);

  if (!settings.nativeFirst) {
    logger.info("Site language first disabled, starting translation fallback", {
      tabId: target.tabId,
      targetLanguage,
    });
    await notifyStatus(target, {
      status: "fallback",
      targetLanguage,
      detail: "Site language first is disabled, using translation fallback.",
    });

    const fallbackResult = await runPageTranslationFallbackInTab(
      target,
      targetLanguage,
      languagePreference.sourceLanguage,
      {
        skipRestore: true,
        resolvedCapability: resolvedPage.capability,
      },
    );

    return finishPageTranslationFallbackSwitch(target, targetLanguage, fallbackResult, {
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
    return finishNativeSwitch(target, targetLanguage, nativePayload);
  }

  logger.info("Native switch failed, starting translation fallback", {
    tabId: target.tabId,
    targetLanguage,
    failureReason: nativeResult.failureReason,
  });
  await notifyStatus(target, {
    status: "fallback",
    targetLanguage,
    detail: "Native switch failed, using translation fallback.",
  });

  const fallbackResult = await runPageTranslationFallbackInTab(
    target,
    targetLanguage,
    languagePreference.sourceLanguage,
    {
      skipRestore: true,
      resolvedCapability: resolvedPage.capability,
    },
  );

  return finishPageTranslationFallbackSwitch(target, targetLanguage, fallbackResult, {
    capability: resolvedPage.capability,
    sourceLanguage: languagePreference.sourceLanguage,
  });
}
