import type {
  DetectionProbeResult,
  LanguageSnapshot,
  NativeSwitchAttemptResult,
  ResolvedLanguageEntry,
  SiteLanguageCapability,
} from "~/modules/language/types";
import { sleep } from "~/modules/shared/utils";
import { collectDetectionProbes, resolveSiteLanguageCapability } from "~/modules/language/resolver";
import { getCachedRecipe, promoteRecipeToVerified } from "~/modules/language/recipe-cache";
import type { ExtensionSettings } from "~/modules/storage/settings";
import {
  areLocalesEquivalent,
  getLocaleLabel,
  matchLocaleLoose,
} from "~/modules/language/normalization/locale-matcher";
import { DomClickSwitcher } from "~/modules/language/switching/dom-click-switcher";
import { QuerySwitcher } from "~/modules/language/switching/query-switcher";
import {
  captureLanguageSnapshot,
  verifyLanguageSwitch,
} from "~/modules/language/switching/switch-verify";
import { UrlSwitcher } from "~/modules/language/switching/url-switcher";
import { createLogger } from "~/modules/shared/logger";
import { incrementMetric, recordDuration, recordProviderSelection } from "~/modules/shared/metrics";

const logger = createLogger("language-orchestrator");
const inFlightSwitches = new Map<string, number>();

export const DEFAULT_FALLBACK_LANGUAGE_CODES = ["en", "zh-CN", "ja", "de", "fr", "es"] as const;

interface SwitchAttempt {
  mode: SiteLanguageCapability["switchMode"];
  navigation: boolean;
  canSwitchTo(lang: string): Promise<boolean> | boolean;
  switchTo(lang: string): Promise<void>;
  resolveTargetUrl?: (lang: string) => string | undefined;
}

function buildUnsupportedResult(
  capability: SiteLanguageCapability,
  targetLanguage: string,
  before: LanguageSnapshot,
): NativeSwitchAttemptResult {
  return {
    status: "unsupported",
    targetLanguage,
    switchMode: capability.switchMode,
    capability,
    verification: verifyLanguageSwitch({
      before,
      targetLanguage,
      capability,
    }),
  };
}

function buildSwitchAttempts(
  probes: DetectionProbeResult[],
  documentRef: Document,
  url: string,
): SwitchAttempt[] {
  const domSwitcher = new DomClickSwitcher({ documentRef, probes, url });
  const urlSwitcher = new UrlSwitcher({ probes, url, preferAlternates: false });
  const querySwitcher = new QuerySwitcher({ probes, url });
  const hreflangSwitcher = new UrlSwitcher({ probes, url, preferAlternates: true });

  return [
    {
      mode: "dom-click",
      navigation: false,
      canSwitchTo: (lang) => domSwitcher.canSwitchTo(lang),
      switchTo: (lang) => domSwitcher.switchTo(lang),
    },
    {
      mode: "url-path",
      navigation: true,
      canSwitchTo: (lang) => urlSwitcher.canSwitchTo(lang),
      switchTo: (lang) => urlSwitcher.switchTo(lang),
      resolveTargetUrl: (lang) => urlSwitcher.resolveTargetUrl(lang),
    },
    {
      mode: "query-param",
      navigation: true,
      canSwitchTo: (lang) => querySwitcher.canSwitchTo(lang),
      switchTo: (lang) => querySwitcher.switchTo(lang),
      resolveTargetUrl: (lang) => querySwitcher.resolveTargetUrl(lang),
    },
    {
      mode: "hreflang",
      navigation: true,
      canSwitchTo: (lang) => hreflangSwitcher.canSwitchTo(lang),
      switchTo: (lang) => hreflangSwitcher.switchTo(lang),
      resolveTargetUrl: (lang) => hreflangSwitcher.resolveTargetUrl(lang),
    },
  ];
}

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

export async function switchPageLanguage(
  targetLanguage: string,
  documentRef: Document = document,
  url = window.location.href,
  useRecipeCache = true,
  settings?: ExtensionSettings,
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
  incrementMetric("switch.native.started", 1);
  const probes = collectDetectionProbes(
    url,
    documentRef,
    useRecipeCache ? getCachedRecipe(url) : null,
  );
  const capability = await resolveSiteLanguageCapability(documentRef, url, {
    useRecipeCache,
    settings,
  });
  const before = captureLanguageSnapshot(documentRef, url);
  const matchedSiteLanguage = matchLocaleLoose(
    targetLanguage,
    capability.supportedLanguages.map((option) => option.code),
  );

  if (!matchedSiteLanguage) {
    return buildUnsupportedResult(capability, targetLanguage, before);
  }

  const matchedOption = capability.supportedLanguages.find((option) =>
    areLocalesEquivalent(option.code, matchedSiteLanguage),
  );

  if (!matchedOption?.available) {
    return buildUnsupportedResult(capability, matchedSiteLanguage, before);
  }

  const attempts = buildSwitchAttempts(probes, documentRef, url);

  try {
    for (const attempt of attempts) {
      if (!(await attempt.canSwitchTo(matchedSiteLanguage))) {
        continue;
      }

      if (attempt.navigation) {
        const targetUrl = attempt.resolveTargetUrl?.(matchedSiteLanguage);
        if (!targetUrl) {
          continue;
        }

        const verification = verifyLanguageSwitch({
          before,
          targetLanguage: matchedSiteLanguage,
          capability,
          after: { url: targetUrl },
          navigationTriggered: true,
        });

        await attempt.switchTo(matchedSiteLanguage);

        recordDuration("native.switch.duration", performance.now() - startedAt);
        incrementMetric("switch.native.success", 1);
        recordProviderSelection("native-site-switch", `Selected native ${attempt.mode} switch.`);
        logger.info("Native navigation switch succeeded", {
          url,
          targetLanguage: matchedSiteLanguage,
          mode: attempt.mode,
        });
        return {
          status: verification.status,
          targetLanguage: matchedSiteLanguage,
          switchMode: attempt.mode,
          capability,
          verification,
        };
      }

      await attempt.switchTo(matchedSiteLanguage);
      await sleep(700);

      const verification = verifyLanguageSwitch({
        before,
        targetLanguage: matchedSiteLanguage,
        capability,
        after: captureLanguageSnapshot(documentRef),
      });

      if (verification.status === "success" || verification.status === "partial") {
        if (
          verification.status === "success" &&
          useRecipeCache &&
          settings?.allowRecipeAutoPromote !== false
        ) {
          await promoteRecipeToVerified(
            url,
            {
              ...capability,
              pageLang: matchedSiteLanguage,
              switchMode: attempt.mode,
              lastRecipeVerification: "success",
            },
            probes,
          );
        }

        recordDuration("native.switch.duration", performance.now() - startedAt);
        incrementMetric(
          verification.status === "success" ? "switch.native.success" : "switch.native.partial",
          1,
        );
        recordProviderSelection("native-site-switch", `Selected native ${attempt.mode} switch.`);
        logger.info("Native DOM switch completed", {
          url,
          targetLanguage: matchedSiteLanguage,
          mode: attempt.mode,
          status: verification.status,
        });
        return {
          status: verification.status,
          targetLanguage: matchedSiteLanguage,
          switchMode: attempt.mode,
          capability,
          verification,
        };
      }
    }

    const failedVerification = verifyLanguageSwitch({
      before,
      targetLanguage: matchedSiteLanguage,
      capability,
    });

    incrementMetric("switch.native.failed", 1);
    return {
      status: failedVerification.status === "unsupported" ? "failed" : failedVerification.status,
      targetLanguage: matchedSiteLanguage,
      switchMode: capability.switchMode,
      capability,
      verification: failedVerification,
      failureReason: "No native switcher could complete a verified language transition.",
    };
  } finally {
    recordDuration("native.switch.duration", performance.now() - startedAt);
    if (!inFlightSwitches.delete(url)) {
      inFlightSwitches.clear();
    }
  }
}
