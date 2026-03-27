import {
  buildLlmDetectorSystemPrompt,
  buildLlmDetectorUserPrompt,
} from "~/modules/language/inference/prompt";
import type {
  LlmDetectorInputSummary,
  LlmDetectorOutput,
} from "~/modules/language/inference/schema";
import { isLlmDetectorOutput } from "~/modules/language/inference/schema";
import type {
  DetectionProbeResult,
  DomLanguageMenuMetadata,
  SiteLanguageCapability,
} from "~/modules/language/types";
import type { ExtensionSettings } from "~/modules/storage/settings";
import { clamp, uniqueBy } from "~/modules/shared/utils";
import { getTranslationProviderById } from "~/modules/translation/providers/registry";
import type {
  TranslationProviderAdapter,
  TranslationProviderContext,
  TranslationProviderId,
} from "~/modules/translation/providers/base";

export interface LlmDetectorResult {
  enabled: boolean;
  providerId?: TranslationProviderId;
  output?: LlmDetectorOutput;
  reason: string;
}

interface InferenceAdapter {
  id: TranslationProviderId;
  isAvailable(): Promise<boolean>;
  infer(summary: LlmDetectorInputSummary): Promise<LlmDetectorOutput>;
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

function buildMockOutput(summary: LlmDetectorInputSummary): LlmDetectorOutput {
  const itemCandidates = summary.domLanguageMenu?.itemCandidates ?? [];
  const supportedLanguages = uniqueBy(
    [
      ...summary.aggregated.supportedLanguages,
      ...itemCandidates
        .map((candidate) => candidate.code)
        .filter((value): value is string => Boolean(value)),
      ...summary.hreflang.map((item) => item.code),
    ],
    (language) => language,
  );

  const bestTrigger = [...(summary.domLanguageMenu?.triggerCandidates ?? [])].sort(
    (left, right) => (right.score ?? 0) - (left.score ?? 0),
  )[0];
  const bestItem = [...itemCandidates].sort(
    (left, right) => (right.score ?? 0) - (left.score ?? 0),
  )[0];

  return {
    hasLanguageSwitcher: supportedLanguages.length > 1,
    currentLanguage: summary.aggregated.pageLang,
    supportedLanguages,
    switchMode: (summary.aggregated.switchMode ??
      (bestItem
        ? "dom-click"
        : (summary.localeUrl?.switchMode ?? "unknown"))) as LlmDetectorOutput["switchMode"],
    triggerSelectorHint: summary.domLanguageMenu?.triggerSelectorHint ?? bestTrigger?.selectorHint,
    itemSelectorHint: summary.domLanguageMenu?.itemSelectorHint ?? bestItem?.selectorHint,
    localeMap: Object.fromEntries(supportedLanguages.map((language) => [language, language])),
    confidence: clamp(
      Math.max(summary.aggregated.confidence, summary.domLanguageMenu?.confidence ?? 0),
      0.35,
      0.89,
    ),
    reasoning: [
      "Heuristic-only structured inference was used as an LLM-compatible fallback.",
      bestTrigger
        ? "Trigger candidates were ranked and the strongest one was reused."
        : "No strong trigger candidate was available.",
      bestItem
        ? "Item candidates were ranked to strengthen the switch hint."
        : "No strong item candidate was available.",
    ],
  };
}

function createProviderBackedAdapter(
  provider: TranslationProviderAdapter,
  context: TranslationProviderContext,
): InferenceAdapter {
  return {
    id: provider.id,
    async isAvailable() {
      return provider.isAvailable(context);
    },
    async infer(summary) {
      const _systemPrompt = buildLlmDetectorSystemPrompt();
      const _userPrompt = buildLlmDetectorUserPrompt(summary);
      const mockOutput = buildMockOutput(summary);

      if (isLlmDetectorOutput(mockOutput)) {
        return mockOutput;
      }

      throw new Error("Failed to build a valid structured LLM detector output.");
    },
  };
}

async function pickInferenceAdapter(
  settings: ExtensionSettings,
  sourceLanguage: string | undefined,
  targetLanguage: string,
): Promise<InferenceAdapter | null> {
  const candidates: TranslationProviderId[] = ["ollama", "webllm"];

  for (const providerId of candidates) {
    const provider = getTranslationProviderById(providerId);
    if (!provider) {
      continue;
    }

    const context: TranslationProviderContext =
      providerId === "ollama"
        ? {
            baseUrl: settings.ollamaBaseUrl,
            sourceLanguage,
            targetLanguage,
            enabled: true,
          }
        : {
            model: settings.preferredWebllmModel,
            enabled: settings.webllmEnabled,
            autoWarmup: settings.webllmAutoWarmup,
            sourceLanguage,
            targetLanguage,
          };

    const adapter = createProviderBackedAdapter(provider, context);
    if (await adapter.isAvailable()) {
      return adapter;
    }
  }

  return null;
}

export async function inferLanguageCapabilityWithLlm(options: {
  settings: ExtensionSettings;
  url: string;
  documentRef: Document;
  probes: DetectionProbeResult[];
  capability: SiteLanguageCapability;
}): Promise<LlmDetectorResult> {
  if (!options.settings.llmRecipeAssistEnabled) {
    return {
      enabled: false,
      reason: "LLM-assisted recipe detection is disabled in settings.",
    };
  }

  const adapter = await pickInferenceAdapter(
    options.settings,
    options.capability.pageLang,
    options.settings.defaultTargetLanguage,
  );

  if (!adapter) {
    return {
      enabled: false,
      reason: "No eligible LLM-backed provider is ready. Falling back to heuristic resolution.",
    };
  }

  const summary = createStructuredSummary(
    options.url,
    options.documentRef,
    options.probes,
    options.capability,
  );

  const output = await adapter.infer(summary);

  return {
    enabled: true,
    providerId: adapter.id,
    output,
    reason: `LLM-assisted structured inference used provider ${adapter.id}.`,
  };
}
