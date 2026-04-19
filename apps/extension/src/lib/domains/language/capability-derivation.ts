import type {
  DetectionProbeResult,
  LanguageOption,
  SiteLanguageCapability,
} from "~/lib/domains/language/types";
import { uniqueBy } from "~/utils";
import {
  computeCapabilityConfidence,
  inferPageLanguage,
  resolvePrimarySwitchMode,
} from "./detection/scoring";
import {
  getLocaleLabel,
  matchLocaleLoose,
} from "~/lib/domains/language/normalization/locale-matcher";
import { normalizeLocaleCode } from "~/lib/domains/language/normalization/locale-normalizer";
import { hasActionableLanguages } from "./probe-collection";

interface DomProbeMetadata {
  triggerSelectorHint?: string;
  itemSelectorHint?: string;
  languageElementMap?: Record<string, string>;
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

export function deriveCapabilityFromProbes(
  probes: DetectionProbeResult[],
  cachedCapability: SiteLanguageCapability | null = null,
): SiteLanguageCapability {
  const pageLang = inferPageLanguage(probes);
  const supportedLanguages = buildLanguageOptions(pageLang, probes, cachedCapability);
  const domMetadata = probes.find((probe) => probe.detector === "dom-language-menu")?.metadata as
    | DomProbeMetadata
    | undefined;
  const switchMode = resolvePrimarySwitchMode(probes);

  return {
    pageLang,
    supportedLanguages,
    switchMode: switchMode !== "unknown" ? switchMode : (cachedCapability?.switchMode ?? "unknown"),
    confidence: computeCapabilityConfidence(probes, cachedCapability?.confidence ?? 0),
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
