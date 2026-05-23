import type {
  LlmDetectorInputSummary,
  LlmDetectorOutput,
} from "~/lib/support/shared/llm-detector-schema";
import type {
  DetectionProbeResult,
  DomLanguageMenuMetadata,
  SiteLanguageCapability,
} from "~/lib/domains/language/types";
import { inferLanguageCapabilityWithAiUseCase } from "~/lib/domains/ai/use-cases/llm-detection";
import type { RuntimePolicySettings } from "~/lib/support/runtime-policy";
import { uniqueBy } from "~/utils";
import type { AiProviderId } from "~/lib/domains/ai/types";

export interface LlmDetectorResult {
  enabled: boolean;
  providerId?: AiProviderId;
  output?: LlmDetectorOutput;
  reason: string;
}

function getProbe(
  probes: DetectionProbeResult[],
  detector: string,
): DetectionProbeResult | undefined {
  return probes.find((probe) => probe.detector === detector);
}

function getDomMetadata(probes: DetectionProbeResult[]): DomLanguageMenuMetadata | undefined {
  return getProbe(probes, "dom-language-menu")?.metadata as DomLanguageMenuMetadata | undefined;
}

function createStructuredSummary(
  url: string,
  documentRef: Document,
  probes: DetectionProbeResult[],
  capability: SiteLanguageCapability,
): LlmDetectorInputSummary {
  const hreflangProbe = getProbe(probes, "hreflang");
  const localeUrlProbe = getProbe(probes, "locale-url");
  const localeQueryProbe = getProbe(probes, "locale-query");
  const domMetadata = getDomMetadata(probes);

  const conflictingDetectors = uniqueBy(
    probes
      .filter((probe) => probe.languages[0] && probe.confidence >= 0.45)
      .map((probe) => `${probe.detector}:${probe.languages[0]}`),
    (value) => value,
  );

  return {
    url,
    documentLang: documentRef.documentElement.lang || undefined,
    title: documentRef.title || undefined,
    hreflang:
      (hreflangProbe?.metadata?.alternates as Array<{ code: string; href?: string }> | undefined) ??
      [],
    localeUrl: localeUrlProbe
      ? {
          languages: localeUrlProbe.languages,
          switchMode: localeUrlProbe.switchMode,
          confidence: localeUrlProbe.confidence,
        }
      : undefined,
    localeQuery: localeQueryProbe
      ? {
          languages: localeQueryProbe.languages,
          switchMode: localeQueryProbe.switchMode,
          confidence: localeQueryProbe.confidence,
        }
      : undefined,
    domLanguageMenu: domMetadata
      ? {
          languages: domMetadata.items.map((item) => item.code),
          confidence: getProbe(probes, "dom-language-menu")?.confidence ?? capability.confidence,
          triggerCandidates: (domMetadata.triggerCandidates ?? []).map((candidate) => ({
            label: candidate.text ?? "",
            code: undefined,
            elementPath: candidate.elementPath,
            selectorHint: candidate.selectorHint,
            score: candidate.score,
          })),
          itemCandidates: (domMetadata.itemCandidates ?? []).map((candidate) => ({
            label: candidate.text ?? "",
            code: domMetadata.items.find((item) => item.elementPath === candidate.elementPath)
              ?.code,
            elementPath: candidate.elementPath,
            selectorHint: candidate.selectorHint,
            score: candidate.score,
          })),
          activeItemHint: domMetadata.activeItemHint,
          triggerSelectorHint: domMetadata.triggerSelectorHint,
          itemSelectorHint: domMetadata.itemSelectorHint,
        }
      : undefined,
    aggregated: {
      pageLang: capability.pageLang,
      switchMode: capability.switchMode,
      confidence: capability.confidence,
      supportedLanguages: capability.supportedLanguages.map((language) => language.code),
      conflictingDetectors,
      detectorHits: capability.detectorHits ?? probes.map((probe) => probe.detector),
    },
  };
}

export async function inferLanguageCapabilityWithLlm(options: {
  settings: RuntimePolicySettings;
  url: string;
  documentRef: Document;
  probes: DetectionProbeResult[];
  capability: SiteLanguageCapability;
  allowedProviderIds?: AiProviderId[];
}): Promise<LlmDetectorResult> {
  if (!options.settings.llmRecipeAssistEnabled) {
    return {
      enabled: false,
      reason: "LLM-assisted recipe detection is disabled in settings.",
    };
  }

  const summary = createStructuredSummary(
    options.url,
    options.documentRef,
    options.probes,
    options.capability,
  );
  return inferLanguageCapabilityWithAiUseCase({
    settings: options.settings,
    summary,
    allowedProviderIds: options.allowedProviderIds,
  });
}
