import type {
  NativeSwitchAttemptResult,
  ResolvedLanguageEntry,
  SiteLanguageCapability,
} from "~/lib/domains/language/types";
import { sleep } from "~/utils";
import { resolveSiteLanguageCapability } from "~/lib/domains/language/resolver";
import {
  getCachedRecipe,
  invalidateRecipe,
  promoteRecipeToVerified,
} from "~/lib/domains/language/recipe-cache";
import type { RuntimePolicySettings } from "~/lib/support/runtime-policy";
import {
  areLocalesEquivalent,
  getLocaleLabel,
  matchLocaleLoose,
} from "~/lib/domains/language/normalization/locale-matcher";
import { isRecipeSiteDisabled } from "~/lib/domains/settings/store";
import {
  captureLanguageSnapshot,
  verifyLanguageSwitch,
} from "~/lib/domains/language/switching/switch-verify";
import { buildNativeSwitchAttempts } from "~/lib/domains/language/switch-attempts";
import {
  buildUnsupportedSwitchResult,
  resolveNativeSwitchPlan,
} from "~/lib/domains/language/switch-plan";
import {
  buildFailedSwitchResult,
  shouldPromoteRecipeAfterSwitch,
} from "~/lib/domains/language/switch-result";
import { collectDetectionProbes } from "~/lib/domains/language/probe-collection";
import { createLogger } from "~/lib/support/shared/logger";
import {
  incrementMetric,
  recordDuration,
  recordProviderSelection,
} from "~/lib/support/shared/metrics";

const logger = createLogger("language-orchestrator");
const inFlightSwitches = new Map<string, number>();
const DOM_SWITCH_SETTLE_DELAY_MS = 700;

export const DEFAULT_FALLBACK_LANGUAGE_CODES = ["en", "zh-CN", "ja", "de", "fr", "es"] as const;

export function resolveLanguageEntries(
  capability: SiteLanguageCapability,
  preferredExtensionLanguages: string[] = [...DEFAULT_FALLBACK_LANGUAGE_CODES],
): ResolvedLanguageEntry[] {
  const siteOptions = capability.supportedLanguages;
  const normalizedFallbackCodes = preferredExtensionLanguages.filter(
    (language, index, collection) => Boolean(language) && collection.indexOf(language) === index,
  );
  const siteCodes = siteOptions.map((option) => option.code);
  const codes = Array.from(new Set([...siteCodes, ...normalizedFallbackCodes]));

  return codes
    .map((code) => {
      const siteOption = siteOptions.find((option) => areLocalesEquivalent(option.code, code));
      const isFallbackLanguage = Boolean(matchLocaleLoose(code, normalizedFallbackCodes));
      const isNativeAvailable = Boolean(siteOption?.available);
      const active = capability.pageLang ? areLocalesEquivalent(capability.pageLang, code) : false;

      return {
        code: siteOption?.code ?? code,
        label: siteOption?.label || getLocaleLabel(code),
        mode:
          isNativeAvailable || !isFallbackLanguage ? ("native" as const) : ("translation" as const),
        active,
        available: isNativeAvailable || isFallbackLanguage,
        confidence: siteOption?.available ? capability.confidence : 0.6,
      };
    })
    .sort((left, right) => {
      const leftPreferred = normalizedFallbackCodes.some((code) =>
        areLocalesEquivalent(code, left.code),
      );
      const rightPreferred = normalizedFallbackCodes.some((code) =>
        areLocalesEquivalent(code, right.code),
      );

      return (
        Number(right.active) - Number(left.active) ||
        Number(left.mode === "native") - Number(right.mode === "native") ||
        Number(right.available) - Number(left.available) ||
        Number(rightPreferred) - Number(leftPreferred) ||
        left.label.localeCompare(right.label)
      );
    });
}

interface NativeSwitchCompletionOptions {
  targetLanguage: string;
  switchMode: SiteLanguageCapability["switchMode"];
  capability: SiteLanguageCapability;
  verification: NativeSwitchAttemptResult["verification"];
  metricName: "switch.native.success" | "switch.native.partial";
  logMessage: string;
  logPayload: Record<string, unknown>;
  startedAt: number;
}

function completeNativeSwitch({
  targetLanguage,
  switchMode,
  capability,
  verification,
  metricName,
  logMessage,
  logPayload,
  startedAt,
}: NativeSwitchCompletionOptions): NativeSwitchAttemptResult {
  recordDuration("native.switch.duration", performance.now() - startedAt);
  incrementMetric(metricName, 1);
  recordProviderSelection("native-site-switch", `Selected native ${switchMode} switch.`);
  logger.info(logMessage, logPayload);

  return {
    status: verification.status,
    targetLanguage,
    switchMode,
    capability,
    verification,
  };
}

export async function switchPageLanguage(
  targetLanguage: string,
  documentRef: Document = document,
  url = window.location.href,
  useRecipeCache = true,
  settings?: RuntimePolicySettings,
): Promise<NativeSwitchAttemptResult> {
  if (inFlightSwitches.has(url)) {
    incrementMetric("switch.native.blocked-repeat", 1);
    const capability = await resolveSiteLanguageCapability(documentRef, url, {
      useRecipeCache,
      settings,
    });
    const before = captureLanguageSnapshot(documentRef, url);
    return {
      status: "failed",
      targetLanguage,
      switchMode: capability.switchMode,
      capability,
      verification: verifyLanguageSwitch({
        before,
        targetLanguage,
        capability,
      }),
      failureReason: "A native language switch is already in progress for this page.",
    };
  }

  inFlightSwitches.set(url, Date.now());
  const startedAt = performance.now();
  try {
    incrementMetric("switch.native.started", 1);
    const recipeCacheAllowed = useRecipeCache && !(settings && isRecipeSiteDisabled(url, settings));
    const cachedRecipe = recipeCacheAllowed ? getCachedRecipe(url) : null;
    const probes = collectDetectionProbes(url, documentRef, cachedRecipe);
    const capability = await resolveSiteLanguageCapability(documentRef, url, {
      useRecipeCache: recipeCacheAllowed,
      settings,
    });
    const before = captureLanguageSnapshot(documentRef, url);
    const plan = resolveNativeSwitchPlan(capability, targetLanguage);
    if (!plan.matchedSiteLanguage) {
      return buildUnsupportedSwitchResult(capability, targetLanguage, before);
    }

    if (!plan.matchedOptionAvailable) {
      return buildUnsupportedSwitchResult(capability, plan.matchedSiteLanguage, before);
    }

    const attempts = buildNativeSwitchAttempts(probes, documentRef, url, recipeCacheAllowed);

    for (const attempt of attempts) {
      if (!(await attempt.canSwitchTo(plan.matchedSiteLanguage))) {
        continue;
      }

      if (attempt.navigation) {
        const targetUrl = attempt.resolveTargetUrl?.(plan.matchedSiteLanguage);
        if (!targetUrl) {
          continue;
        }

        const verification = verifyLanguageSwitch({
          before,
          targetLanguage: plan.matchedSiteLanguage,
          capability,
          after: { url: targetUrl },
          navigationTriggered: true,
        });

        await attempt.switchTo(plan.matchedSiteLanguage);

        return completeNativeSwitch({
          targetLanguage: plan.matchedSiteLanguage,
          switchMode: attempt.mode,
          capability,
          verification,
          metricName: "switch.native.success",
          logMessage: "Native navigation switch succeeded",
          logPayload: {
            url,
            targetLanguage: plan.matchedSiteLanguage,
            mode: attempt.mode,
          },
          startedAt,
        });
      }

      await attempt.switchTo(plan.matchedSiteLanguage);
      await sleep(DOM_SWITCH_SETTLE_DELAY_MS);

      const verification = verifyLanguageSwitch({
        before,
        targetLanguage: plan.matchedSiteLanguage,
        capability,
        after: captureLanguageSnapshot(documentRef),
      });

      if (verification.status === "success" || verification.status === "partial") {
        const promotionDecision = shouldPromoteRecipeAfterSwitch({
          verification,
          capability,
          attemptedMode: attempt.mode,
        });

        if (
          promotionDecision.promote &&
          recipeCacheAllowed &&
          settings?.allowRecipeAutoPromote !== false
        ) {
          await promoteRecipeToVerified(
            url,
            {
              ...capability,
              pageLang: plan.matchedSiteLanguage,
              switchMode: attempt.mode,
              lastRecipeVerification: "success",
            },
            probes,
          );
        } else if (
          promotionDecision.invalidateMatchedRecipe &&
          cachedRecipe?.source === "verified"
        ) {
          await invalidateRecipe(url);
        }

        return completeNativeSwitch({
          targetLanguage: plan.matchedSiteLanguage,
          switchMode: attempt.mode,
          capability,
          verification,
          metricName:
            verification.status === "success" ? "switch.native.success" : "switch.native.partial",
          logMessage: "Native DOM switch completed",
          logPayload: {
            url,
            targetLanguage: plan.matchedSiteLanguage,
            mode: attempt.mode,
            status: verification.status,
          },
          startedAt,
        });
      }
    }

    if (cachedRecipe?.source === "verified") {
      await invalidateRecipe(url);
    }

    incrementMetric("switch.native.failed", 1);
    return buildFailedSwitchResult(capability, plan.matchedSiteLanguage, before);
  } finally {
    recordDuration("native.switch.duration", performance.now() - startedAt);
    if (!inFlightSwitches.delete(url)) {
      inFlightSwitches.clear();
    }
  }
}
