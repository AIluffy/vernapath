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
  "text-sampling",
  "locale-url",
  "locale-query",
  "html-lang",
  "hreflang",
] as const;

const PAGE_LANGUAGE_SCORE_WEIGHTS: Record<string, number> = {
  "text-sampling": 1.18,
  "locale-url": 1.1,
  "locale-query": 1.08,
  "html-lang": 0.9,
  hreflang: 0.35,
};

const PAGE_LANGUAGE_DETECTORS = new Set<string>(PAGE_LANGUAGE_PRIORITY);

function getPageLanguagePriority(detector: string): number {
  const index = PAGE_LANGUAGE_PRIORITY.findIndex((candidate) => candidate === detector);
  return index >= 0 ? index : PAGE_LANGUAGE_PRIORITY.length;
}

export function inferPageLanguage(probes: DetectionProbeResult[]): string | undefined {
  const candidates = new Map<
    string,
    {
      language: string;
      score: number;
      priority: number;
    }
  >();

  for (const probe of probes) {
    const language = probe.languages[0];
    if (!PAGE_LANGUAGE_DETECTORS.has(probe.detector) || !language || probe.confidence <= 0) {
      continue;
    }

    const score = probe.confidence * PAGE_LANGUAGE_SCORE_WEIGHTS[probe.detector];
    const priority = getPageLanguagePriority(probe.detector);
    const existing = candidates.get(language);
    candidates.set(language, {
      language,
      score: (existing?.score ?? 0) + score,
      priority: Math.min(existing?.priority ?? priority, priority),
    });
  }

  return Array.from(candidates.values()).sort(
    (left, right) => right.score - left.score || left.priority - right.priority,
  )[0]?.language;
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
  const strongProbes = probes.filter((probe) => probe.languages[0] && probe.confidence >= 0.45);
  const strongestSignals = uniqueBy(
    strongProbes.map((probe) => `${probe.detector}:${probe.languages[0]}`),
    (value) => value,
  );
  const languages = uniqueBy(
    strongProbes
      .map((probe) => probe.languages[0])
      .filter((language): language is string => Boolean(language)),
    (language) => language,
  );

  return languages.length > 1 ? strongestSignals : [];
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
