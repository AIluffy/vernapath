import type { LlmDetectorOutput } from "~/lib/domains/language/inference/schema";
import type { DetectionProbeResult, SiteLanguageCapability } from "~/lib/domains/language/types";
import { uniqueBy } from "~/utils";
import {
  findConflictingDetectors,
  getActionableSwitchModes,
  hasDenseDomCandidates,
  hasLowConfidenceDomSwitch,
} from "./detection/scoring";
import { getLocaleLabel } from "~/lib/domains/language/normalization/locale-matcher";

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

  if (capability.confidence >= policy.minConfidenceForSkippingLlm) {
    return {
      shouldEscalate: false,
      reason: "High-confidence heuristic signals keep LLM assist in enhancer-only mode.",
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

export function reconcileCapabilityWithLlm(
  heuristicCapability: SiteLanguageCapability,
  llmOutput: LlmDetectorOutput,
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
