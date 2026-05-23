import type { LlmDetectorOutput } from "~/lib/support/shared/llm-detector-schema";
import type { DetectionProbeResult, SiteLanguageCapability } from "~/lib/domains/language/types";
import { uniqueBy } from "~/utils";
import {
  findConflictingDetectors,
  getActionableSwitchModes,
  hasDenseDomCandidates,
  hasLowConfidenceDomSwitch,
} from "./detection/scoring";
import { getLocaleLabel } from "~/lib/domains/language/normalization/locale-matcher";
import { normalizeLocaleCode } from "~/lib/domains/language/normalization/locale-normalizer";

export interface LlmEscalationPolicy {
  enabled: boolean;
  minConfidenceForSkippingLlm: number;
}

export interface LlmEscalationDecision {
  shouldEscalate: boolean;
  reason: string;
  conflictingDetectors: string[];
  actionableSwitchModes: string[];
}

export function decideLlmEscalation(
  probes: DetectionProbeResult[],
  capability: SiteLanguageCapability,
  policy: LlmEscalationPolicy,
): LlmEscalationDecision {
  const conflictingDetectors = findConflictingDetectors(probes);
  const actionableSwitchModes = getActionableSwitchModes(probes);

  if (!policy.enabled) {
    return {
      shouldEscalate: false,
      reason: "LLM-assisted recipe detection is disabled by policy.",
      conflictingDetectors,
      actionableSwitchModes,
    };
  }

  if (conflictingDetectors.length > 1) {
    return {
      shouldEscalate: true,
      reason: "Conflicting detector signals require LLM assistance.",
      conflictingDetectors,
      actionableSwitchModes,
    };
  }

  if (capability.confidence >= policy.minConfidenceForSkippingLlm) {
    return {
      shouldEscalate: false,
      reason: "High-confidence heuristic signals keep LLM assist in enhancer-only mode.",
      conflictingDetectors,
      actionableSwitchModes,
    };
  }

  if (actionableSwitchModes.length > 1) {
    return {
      shouldEscalate: true,
      reason: "Multiple native switch paths need LLM disambiguation.",
      conflictingDetectors,
      actionableSwitchModes,
    };
  }

  if (hasLowConfidenceDomSwitch(probes)) {
    return {
      shouldEscalate: true,
      reason: "Low-confidence DOM switch detection allows LLM assistance.",
      conflictingDetectors,
      actionableSwitchModes,
    };
  }

  if (hasDenseDomCandidates(probes)) {
    return {
      shouldEscalate: true,
      reason: "Ambiguous DOM language candidates allow LLM assistance.",
      conflictingDetectors,
      actionableSwitchModes,
    };
  }

  return {
    shouldEscalate: false,
    reason: "Heuristic signals are not ambiguous enough to justify LLM assistance.",
    conflictingDetectors,
    actionableSwitchModes,
  };
}

export function createLlmProbe(output: LlmDetectorOutput | undefined): DetectionProbeResult | null {
  const supportedLanguages = normalizeLlmSupportedLanguages(output?.supportedLanguages ?? []);
  if (!output || !output.hasLanguageSwitcher || supportedLanguages.length < 2) {
    return null;
  }

  return {
    detector: "llm-detector",
    languages: supportedLanguages,
    switchMode: output.switchMode,
    confidence: output.confidence,
    metadata: createLlmProbeMetadata(output),
  };
}

function createLlmProbeMetadata(output: LlmDetectorOutput): Record<string, unknown> {
  return {
    hasLanguageSwitcher: output.hasLanguageSwitcher,
    currentLanguage: output.currentLanguage,
    supportedLanguages: [...output.supportedLanguages],
    switchMode: output.switchMode,
    triggerSelectorHint: output.triggerSelectorHint,
    itemSelectorHint: output.itemSelectorHint,
    localeMap: { ...output.localeMap },
    confidence: output.confidence,
    reasoning: [...output.reasoning],
  };
}

function normalizeLlmSupportedLanguages(languages: string[]): string[] {
  return uniqueBy(
    languages.map((language) => normalizeLocaleCode(language)).filter(Boolean) as string[],
    (language) => language,
  );
}

function normalizeLlmLocaleMap(localeMap: Record<string, string>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(localeMap)
      .map(([language, selector]) => {
        const normalizedLanguage = normalizeLocaleCode(language);
        return normalizedLanguage ? ([normalizedLanguage, selector] as const) : null;
      })
      .filter((entry): entry is readonly [string, string] => Boolean(entry)),
  );
}

function ensurePageLanguageOption(
  languages: SiteLanguageCapability["supportedLanguages"],
  pageLang: string | undefined,
): SiteLanguageCapability["supportedLanguages"] {
  if (!pageLang || languages.some((language) => language.code === pageLang)) {
    return languages;
  }

  return [
    ...languages,
    {
      code: pageLang,
      label: getLocaleLabel(pageLang),
      source: "site",
      available: false,
      active: true,
    },
  ];
}

export function reconcileCapabilityWithLlm(
  heuristicCapability: SiteLanguageCapability,
  llmOutput: LlmDetectorOutput,
): SiteLanguageCapability {
  const llmSupportedLanguages = normalizeLlmSupportedLanguages(llmOutput.supportedLanguages);
  const llmCurrentLanguage = normalizeLocaleCode(llmOutput.currentLanguage);
  const llmLocaleMap = normalizeLlmLocaleMap(llmOutput.localeMap);
  const shouldMergeSwitcherSignals =
    llmOutput.hasLanguageSwitcher && llmSupportedLanguages.length > 1;
  const shouldUseLlmCurrentLanguage =
    Boolean(llmCurrentLanguage) && llmOutput.confidence >= heuristicCapability.confidence;
  const pageLang = shouldUseLlmCurrentLanguage
    ? llmCurrentLanguage
    : (heuristicCapability.pageLang ?? llmCurrentLanguage);
  const supportedLanguages = ensurePageLanguageOption(
    uniqueBy(
      [
        ...heuristicCapability.supportedLanguages,
        ...(shouldMergeSwitcherSignals
          ? llmSupportedLanguages.map((code) => ({
              code,
              label: getLocaleLabel(code),
              source: "site" as const,
              available: true,
              active: pageLang === code,
            }))
          : []),
      ],
      (language) => language.code,
    ).map((language) => ({
      ...language,
      active: pageLang === language.code,
    })),
    pageLang,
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
      ...(shouldMergeSwitcherSignals ? llmLocaleMap : {}),
    },
    evidence: [...(heuristicCapability.evidence ?? []), ...llmOutput.reasoning],
  };
}
