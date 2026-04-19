import type { DetectionProbeResult, SiteLanguageCapability } from "~/lib/domains/language/types";
import { clamp, uniqueBy } from "~/utils";
import { LANGUAGE_SWITCH_PRIORITY } from "../normalization/locale-map";
import { hasActionableLanguages } from "../probe-collection";

export const DETECTOR_WEIGHTS: Record<string, number> = {
  "html-lang": 1.2,
  "dom-language-menu": 1.1,
  hreflang: 0.95,
  "locale-url": 0.85,
  "locale-query": 0.8,
  "text-sampling": 0.5,
  "llm-detector": 0.65,
};

export const PAGE_LANGUAGE_PRIORITY = [
  "html-lang",
  "text-sampling",
  "locale-url",
  "locale-query",
  "hreflang",
] as const;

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

export function computeCapabilityConfidence(
  probes: DetectionProbeResult[],
  fallbackConfidence = 0,
): number {
  const weightedTotal = probes.reduce(
    (total, probe) => total + probe.confidence * (DETECTOR_WEIGHTS[probe.detector] ?? 0.5),
    0,
  );
  const totalWeight = probes.reduce(
    (total, probe) => total + (DETECTOR_WEIGHTS[probe.detector] ?? 0.5),
    0,
  );

  return clamp(
    totalWeight > 0
      ? Math.max(weightedTotal / totalWeight, fallbackConfidence)
      : fallbackConfidence,
  );
}

export function findConflictingDetectors(probes: DetectionProbeResult[]): string[] {
  const strongestSignals = uniqueBy(
    probes
      .filter((probe) => probe.languages[0] && probe.confidence >= 0.45)
      .map((probe) => `${probe.detector}:${probe.languages[0]}`),
    (value) => value,
  );

  return strongestSignals.length > 1 ? strongestSignals : [];
}

export function getActionableSwitchModes(probes: DetectionProbeResult[]): string[] {
  return uniqueBy(
    probes
      .filter((probe) => hasActionableLanguages(probe))
      .map((probe) => probe.switchMode ?? "unknown"),
    (mode) => mode,
  );
}

export function hasLowConfidenceDomSwitch(probes: DetectionProbeResult[]): boolean {
  const domProbe = probes.find((probe) => probe.detector === "dom-language-menu");
  return Boolean(domProbe && domProbe.confidence < 0.62);
}

export function hasDenseDomCandidates(probes: DetectionProbeResult[]): boolean {
  const domMetadata = probes.find((probe) => probe.detector === "dom-language-menu")?.metadata as
    | {
        itemCandidates?: unknown[];
      }
    | undefined;

  return (domMetadata?.itemCandidates?.length ?? 0) >= 6;
}
