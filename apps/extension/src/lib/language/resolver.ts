import type {
  DetectionProbeResult,
  LanguageOption,
  SiteLanguageCapability,
} from "~/lib/language/types";
import { clamp, uniqueBy } from "~/utils";
import {
  getCapabilityCacheSnapshot,
  getCachedCapability,
  setCachedCapability,
} from "~/lib/language/capability-cache";
import { detectDomLanguageMenu } from "~/lib/language/detection/dom-language-menu";
import { detectHtmlLang } from "~/lib/language/detection/html-lang";
import { detectHreflangAlternates } from "~/lib/language/detection/hreflang";
import { detectLocaleFromQuery } from "~/lib/language/detection/locale-query";
import { detectLocaleFromUrl } from "~/lib/language/detection/locale-url";
import { detectTextSampleLanguage } from "~/lib/language/detection/text-sampling";
import { getCachedRecipe, recipeToCapability, setCachedRecipe } from "~/lib/language/recipe-cache";
import { getLocaleLabel, matchLocaleLoose } from "~/lib/language/normalization/locale-matcher";
import { LANGUAGE_SWITCH_PRIORITY } from "~/lib/language/normalization/locale-map";
import { normalizeLocaleCode } from "~/lib/language/normalization/locale-normalizer";
import {
  getResolvedRuntimePolicy,
  getSettings,
  type ExtensionSettings,
} from "~/lib/storage/settings";
import { resolveRuntimePolicy, type ResolvedRuntimePolicy } from "../settings/index";
import { inferLanguageCapabilityWithLlm } from "~/lib/language/inference/llm-detector";
import { generateRecipeFromLlmResult } from "~/lib/language/inference/recipe-generator";
import { createLogger } from "~/lib/shared/logger";
import { getTabSessionState } from "~/lib/runtime/session-state";
import { incrementMetric, recordDetectorSummary, recordDuration } from "~/lib/shared/metrics";
import { getDebugDetectionProviderIds, type DebugActionId } from "~/lib/debug/actions";

const logger = createLogger("language-resolver");
const inFlightCapabilityResolves = new Map<string, Promise<SiteLanguageCapability>>();

export interface ResolverOptions {
  tabId?: number;
  useRecipeCache?: boolean;
  settings?: ExtensionSettings;
  forceFresh?: boolean;
  suppressPersistence?: boolean;
  debugAllowedActions?: DebugActionId[];
}

const DETECTOR_WEIGHTS: Record<string, number> = {
  "html-lang": 1.2,
  "dom-language-menu": 1.1,
  hreflang: 0.95,
  "locale-url": 0.85,
  "locale-query": 0.8,
  "text-sampling": 0.5,
  "llm-detector": 0.65,
};

const PAGE_LANGUAGE_PRIORITY = [
  "html-lang",
  "text-sampling",
  "locale-url",
  "locale-query",
  "hreflang",
] as const;

function hasActionableLanguages(probe: DetectionProbeResult): boolean {
  return (
    probe.languages.length > 0 && probe.switchMode !== undefined && probe.switchMode !== "unknown"
  );
}

function normalizeProbeLanguages(probe: DetectionProbeResult): DetectionProbeResult {
  return {
    ...probe,
    languages: uniqueBy(
      probe.languages
        .map((language) => normalizeLocaleCode(language))
        .filter((language): language is string => Boolean(language)),
      (language) => language,
    ),
  };
}

export function collectDetectionProbes(
  url: string,
  documentRef: Document,
  cachedRecipe = getCachedRecipe(url),
): DetectionProbeResult[] {
  return [
    detectHtmlLang(documentRef.documentElement),
    detectHreflangAlternates(documentRef),
    detectLocaleFromUrl(url),
    detectLocaleFromQuery(url),
    detectDomLanguageMenu(documentRef, cachedRecipe),
    detectTextSampleLanguage(documentRef),
  ].map(normalizeProbeLanguages);
}

export function inferPageLanguage(probes: DetectionProbeResult[]): string | undefined {
  for (const detector of PAGE_LANGUAGE_PRIORITY) {
    const probe = probes.find((candidate) => candidate.detector === detector);
    const language = probe?.languages[0];
    if (language) {
      return language;
    }
  }

  return undefined;
}

export function resolvePrimarySwitchMode(
  probes: DetectionProbeResult[],
): SiteLanguageCapability["switchMode"] {
  for (const mode of LANGUAGE_SWITCH_PRIORITY) {
    const match = probes.find(
      (probe) => probe.switchMode === mode && hasActionableLanguages(probe),
    );
    if (match) {
      return mode;
    }
  }

  return "unknown";
}

function buildLanguageOptions(
  pageLang: string | undefined,
  probes: DetectionProbeResult[],
  cachedCapability: SiteLanguageCapability | null,
): LanguageOption[] {
  const optionMap = new Map<string, LanguageOption>();

  for (const option of cachedCapability?.supportedLanguages ?? []) {
    optionMap.set(option.code, {
      ...option,
      source: "site",
    });
  }

  for (const probe of probes) {
    for (const language of probe.languages) {
      const code = normalizeLocaleCode(language);
      if (!code) {
        continue;
      }

      const nextOption: LanguageOption = optionMap.get(code) ?? {
        code,
        label: getLocaleLabel(code),
        source: "site",
        available: hasActionableLanguages(probe),
      };

      nextOption.available = nextOption.available || hasActionableLanguages(probe);
      optionMap.set(code, nextOption);
    }
  }

  if (pageLang && !optionMap.has(pageLang)) {
    optionMap.set(pageLang, {
      code: pageLang,
      label: getLocaleLabel(pageLang),
      source: "site",
      available: false,
      active: true,
    });
  }

  return Array.from(optionMap.values())
    .map((option) => ({
      ...option,
      active: pageLang ? Boolean(matchLocaleLoose(pageLang, [option.code])) : false,
    }))
    .sort((left, right) => Number(Boolean(right.active)) - Number(Boolean(left.active)));
}

function buildHeuristicCapability(
  probes: DetectionProbeResult[],
  cachedCapability: SiteLanguageCapability | null,
): SiteLanguageCapability {
  const pageLang = inferPageLanguage(probes);
  const supportedLanguages = buildLanguageOptions(pageLang, probes, cachedCapability);
  const weightedTotal = probes.reduce(
    (total, probe) => total + probe.confidence * (DETECTOR_WEIGHTS[probe.detector] ?? 0.5),
    0,
  );
  const totalWeight = probes.reduce(
    (total, probe) => total + (DETECTOR_WEIGHTS[probe.detector] ?? 0.5),
    0,
  );

  const domMetadata = probes.find((probe) => probe.detector === "dom-language-menu")?.metadata as
    | {
        triggerSelectorHint?: string;
        itemSelectorHint?: string;
        languageElementMap?: Record<string, string>;
      }
    | undefined;

  return {
    pageLang,
    supportedLanguages,
    switchMode:
      resolvePrimarySwitchMode(probes) !== "unknown"
        ? resolvePrimarySwitchMode(probes)
        : (cachedCapability?.switchMode ?? "unknown"),
    confidence: clamp(
      totalWeight > 0
        ? Math.max(weightedTotal / totalWeight, cachedCapability?.confidence ?? 0)
        : (cachedCapability?.confidence ?? 0),
    ),
    capabilitySource: "heuristic",
    detectorHits: uniqueBy(
      probes
        .filter((probe) => probe.languages.length > 0 || probe.confidence > 0)
        .map((probe) => probe.detector),
      (value) => value,
    ),
    recipeMatched: false,
    recipeConfidence: cachedCapability?.recipeConfidence,
    lastRecipeVerification: cachedCapability?.lastRecipeVerification ?? "none",
    triggerSelectorHint: domMetadata?.triggerSelectorHint ?? cachedCapability?.triggerSelectorHint,
    itemSelectorHint: domMetadata?.itemSelectorHint ?? cachedCapability?.itemSelectorHint,
    localeMap: {
      ...cachedCapability?.localeMap,
      ...domMetadata?.languageElementMap,
    },
    evidence: ["Heuristic detector aggregation"],
  };
}

function findConflictingDetectors(probes: DetectionProbeResult[]): string[] {
  const strongestSignals = uniqueBy(
    probes
      .filter((probe) => probe.languages[0] && probe.confidence >= 0.45)
      .map((probe) => `${probe.detector}:${probe.languages[0]}`),
    (value) => value,
  );

  return strongestSignals.length > 1 ? strongestSignals : [];
}

function isRecipeSiteDisabledByPolicy(url: string, policy: ResolvedRuntimePolicy): boolean {
  try {
    const host = new URL(url).host;
    return policy.translation.disabledRecipeHosts.includes(host);
  } catch {
    return false;
  }
}

function shouldUseLlmAssist(
  probes: DetectionProbeResult[],
  capability: SiteLanguageCapability,
  policy: ResolvedRuntimePolicy,
): boolean {
  if (!policy.translation.llmRecipeAssistEnabled) {
    return false;
  }

  if (capability.confidence >= policy.translation.minConfidenceForSkippingLlm) {
    return false;
  }

  const conflictingDetectors = findConflictingDetectors(probes);
  if (conflictingDetectors.length > 1) {
    return true;
  }

  const actionableSwitchModes = uniqueBy(
    probes
      .filter((probe) => hasActionableLanguages(probe))
      .map((probe) => probe.switchMode ?? "unknown"),
    (mode) => mode,
  );

  const domProbe = probes.find((probe) => probe.detector === "dom-language-menu");
  const domMetadata = domProbe?.metadata as
    | {
        itemCandidates?: unknown[];
      }
    | undefined;

  return (
    actionableSwitchModes.length > 1 ||
    Boolean(domProbe && domProbe.confidence < 0.62) ||
    (domMetadata?.itemCandidates?.length ?? 0) >= 6
  );
}

function createLlmProbe(
  output: Awaited<ReturnType<typeof inferLanguageCapabilityWithLlm>>["output"],
): DetectionProbeResult | null {
  if (!output || !output.hasLanguageSwitcher || output.supportedLanguages.length < 2) {
    return null;
  }

  return {
    detector: "llm-detector",
    languages: output.supportedLanguages,
    switchMode: output.switchMode,
    confidence: output.confidence,
    metadata: output as unknown as Record<string, unknown>,
  };
}

function reconcileCapability(
  heuristicCapability: SiteLanguageCapability,
  llmOutput: NonNullable<Awaited<ReturnType<typeof inferLanguageCapabilityWithLlm>>["output"]>,
): SiteLanguageCapability {
  const shouldMergeSwitcherSignals =
    llmOutput.hasLanguageSwitcher && llmOutput.supportedLanguages.length > 1;
  const pageLang =
    heuristicCapability.pageLang && heuristicCapability.confidence >= 0.62
      ? heuristicCapability.pageLang
      : (llmOutput.currentLanguage ?? heuristicCapability.pageLang);
  const supportedLanguages = uniqueBy(
    [
      ...heuristicCapability.supportedLanguages,
      ...(shouldMergeSwitcherSignals
        ? llmOutput.supportedLanguages.map((code) => ({
            code,
            label: getLocaleLabel(code),
            source: "site" as const,
            available: true,
            active: pageLang === code,
          }))
        : []),
    ],
    (language) => language.code,
  );
  const switchMode =
    heuristicCapability.switchMode && heuristicCapability.switchMode !== "unknown"
      ? heuristicCapability.switchMode
      : shouldMergeSwitcherSignals
        ? (llmOutput.switchMode ?? "unknown")
        : "unknown";

  return {
    ...heuristicCapability,
    pageLang,
    supportedLanguages,
    switchMode,
    confidence: Math.max(heuristicCapability.confidence, llmOutput.confidence),
    capabilitySource: shouldMergeSwitcherSignals
      ? "heuristic+llm"
      : heuristicCapability.capabilitySource,
    triggerSelectorHint:
      heuristicCapability.triggerSelectorHint ??
      (shouldMergeSwitcherSignals ? llmOutput.triggerSelectorHint : undefined),
    itemSelectorHint:
      heuristicCapability.itemSelectorHint ??
      (shouldMergeSwitcherSignals ? llmOutput.itemSelectorHint : undefined),
    localeMap: {
      ...heuristicCapability.localeMap,
      ...(shouldMergeSwitcherSignals ? llmOutput.localeMap : {}),
    },
    evidence: [...(heuristicCapability.evidence ?? []), ...llmOutput.reasoning],
  };
}

export async function resolveSiteLanguageCapability(
  documentRef: Document = document,
  url = window.location.href,
  options: ResolverOptions | boolean = true,
): Promise<SiteLanguageCapability> {
  const existingResolve = inFlightCapabilityResolves.get(url);
  if (existingResolve) {
    incrementMetric("resolver.inflight.reused", 1);
    return existingResolve;
  }

  const resolveTask = (async (): Promise<SiteLanguageCapability> => {
    const startedAt = performance.now();
    const settings =
      typeof options === "object" && options.settings ? options.settings : await getSettings();
    const policy =
      typeof options === "object" && options.settings
        ? resolveRuntimePolicy(settings)
        : await getResolvedRuntimePolicy();
    const suppressPersistence =
      typeof options === "object" ? Boolean(options.suppressPersistence) : false;
    const debugAllowedActions =
      typeof options === "object" ? options.debugAllowedActions : undefined;
    const allowedDetectionProviderIds =
      debugAllowedActions !== undefined
        ? getDebugDetectionProviderIds(debugAllowedActions)
        : undefined;
    const useRecipeCache = suppressPersistence
      ? false
      : typeof options === "boolean"
        ? options
        : (options.useRecipeCache ?? policy.translation.recipeCacheEnabled);
    const forceFresh = typeof options === "object" ? Boolean(options.forceFresh) : false;
    const cacheEnabled = suppressPersistence ? false : policy.diagnostics.cacheEnabled;
    const recipeCacheAllowed = useRecipeCache && !isRecipeSiteDisabledByPolicy(url, policy);

    const sessionState =
      typeof options === "object" && typeof options.tabId === "number"
        ? await getTabSessionState(options.tabId)
        : null;
    if (
      !suppressPersistence &&
      !forceFresh &&
      cacheEnabled &&
      sessionState?.lastCapability &&
      sessionState.url === url &&
      sessionState.lastCapabilityAt &&
      Date.now() - new Date(sessionState.lastCapabilityAt).getTime() < 20_000
    ) {
      incrementMetric("cache.session.hit", 1);
      recordDuration("capability.resolve.duration", performance.now() - startedAt);
      return sessionState.lastCapability;
    }
    incrementMetric("cache.session.miss", 1);

    const recipe = recipeCacheAllowed
      ? getCachedRecipe(url, {
          enabled: cacheEnabled && policy.translation.recipeCacheEnabled,
          ttlHours: policy.translation.recipeCacheTtlHours,
          minConfidence: policy.translation.minConfidenceForSkippingLlm,
        })
      : null;

    if (recipe) {
      const hydrated = recipeToCapability(recipe);
      if (cacheEnabled) {
        await setCachedCapability(url, hydrated.capability, []);
      }
      logger.info("Resolved capability from recipe cache", {
        url,
        confidence: hydrated.capability.confidence,
      });
      recordDuration("capability.resolve.duration", performance.now() - startedAt);
      return hydrated.capability;
    }

    const probes = collectDetectionProbes(url, documentRef, null);
    recordDetectorSummary(probes);
    const cachedCapability = cacheEnabled && !forceFresh ? getCachedCapability(url) : null;
    const heuristicCapability = buildHeuristicCapability(probes, cachedCapability);

    if (debugAllowedActions !== undefined && allowedDetectionProviderIds?.length === 0) {
      const capability: SiteLanguageCapability = {
        ...heuristicCapability,
        evidence: [
          ...(heuristicCapability.evidence ?? []),
          "LLM detection disabled by debug whitelist.",
        ],
      };

      logger.info("LLM detection skipped by debug whitelist", {
        url,
      });
      recordDuration("capability.resolve.duration", performance.now() - startedAt);
      return capability;
    }

    if (!shouldUseLlmAssist(probes, heuristicCapability, policy)) {
      if (cacheEnabled) {
        await setCachedCapability(url, heuristicCapability, probes);
      }
      if (recipeCacheAllowed && cacheEnabled && policy.translation.recipeCacheEnabled) {
        await setCachedRecipe(url, heuristicCapability, probes, {
          enabled: policy.translation.recipeCacheEnabled,
          ttlHours: policy.translation.recipeCacheTtlHours,
          source: "heuristic",
        });
      }

      logger.debug("Resolved capability from heuristic detectors", {
        url,
        confidence: heuristicCapability.confidence,
        switchMode: heuristicCapability.switchMode,
      });
      recordDuration("capability.resolve.duration", performance.now() - startedAt);
      return heuristicCapability;
    }

    incrementMetric("llm.assist.invoked", 1);
    const llmResult = await inferLanguageCapabilityWithLlm({
      settings,
      url,
      documentRef,
      probes,
      capability: heuristicCapability,
      allowedProviderIds: allowedDetectionProviderIds,
    });

    if (!llmResult.enabled || !llmResult.output) {
      const capability: SiteLanguageCapability = {
        ...heuristicCapability,
        evidence: [...(heuristicCapability.evidence ?? []), llmResult.reason],
      };

      if (cacheEnabled) {
        await setCachedCapability(url, capability, probes);
      }
      if (recipeCacheAllowed && cacheEnabled && policy.translation.recipeCacheEnabled) {
        await setCachedRecipe(url, capability, probes, {
          enabled: policy.translation.recipeCacheEnabled,
          ttlHours: policy.translation.recipeCacheTtlHours,
          source: "heuristic",
        });
      }

      logger.info("LLM assist skipped or unavailable; heuristic capability retained", {
        url,
        reason: llmResult.reason,
      });
      recordDuration("capability.resolve.duration", performance.now() - startedAt);
      return capability;
    }

    const llmProbe = createLlmProbe(llmResult.output);
    const reconciledCapability = reconcileCapability(
      {
        ...heuristicCapability,
        evidence: [...(heuristicCapability.evidence ?? []), llmResult.reason],
      },
      llmResult.output,
    );
    const probeSet = llmProbe ? [...probes, llmProbe] : probes;

    if (cacheEnabled) {
      await setCachedCapability(url, reconciledCapability, probeSet);
    }
    if (recipeCacheAllowed && cacheEnabled && policy.translation.recipeCacheEnabled) {
      await generateRecipeFromLlmResult({
        url,
        baseCapability: reconciledCapability,
        probes: probeSet,
        llmOutput: llmResult.output,
        cacheOptions: {
          enabled: policy.translation.recipeCacheEnabled,
          ttlHours: policy.translation.recipeCacheTtlHours,
        },
      });
    }

    logger.info("Resolved capability with heuristic and LLM assist", {
      url,
      confidence: reconciledCapability.confidence,
    });
    void getCapabilityCacheSnapshot();
    recordDuration("capability.resolve.duration", performance.now() - startedAt);
    return reconciledCapability;
  })();

  inFlightCapabilityResolves.set(url, resolveTask);

  try {
    return await resolveTask;
  } finally {
    inFlightCapabilityResolves.delete(url);
  }
}
