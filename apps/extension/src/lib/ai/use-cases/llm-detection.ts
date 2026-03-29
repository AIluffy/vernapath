import {
  buildLlmDetectorSystemPrompt,
  buildLlmDetectorUserPrompt,
} from "~/lib/language/inference/prompt";
import type { LlmDetectorInputSummary, LlmDetectorOutput } from "~/lib/language/inference/schema";
import { isLlmDetectorOutput } from "~/lib/language/inference/schema";
import { clamp, uniqueBy } from "~/utils";
import type { AiProviderId } from "~/lib/ai/types";
import type { ExtensionSettings } from "~/lib/storage/settings";
import { getDefaultAiFacade } from "~/lib/ai/facade";

export interface LlmDetectionUseCaseResult {
  enabled: boolean;
  providerId?: AiProviderId;
  output?: LlmDetectorOutput;
  reason: string;
}

const DETECTOR_GENERATION_CONFIG = {
  kind: "structured-detection",
  temperature: 0,
  maxTokens: 320,
  responseFormat: {
    type: "json_object",
    schemaName: "LlmDetectorOutput",
  },
} as const;

function stripJsonFences(text: string): string {
  return text
    .trim()
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/i, "")
    .trim();
}

function buildFallbackOutput(summary: LlmDetectorInputSummary): LlmDetectorOutput {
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
      "Heuristic-only structured inference was used as an AI-compatible fallback.",
      bestTrigger
        ? "Trigger candidates were ranked and the strongest one was reused."
        : "No strong trigger candidate was available.",
      bestItem
        ? "Item candidates were ranked to strengthen the switch hint."
        : "No strong item candidate was available.",
    ],
  };
}

export async function inferLanguageCapabilityWithAiUseCase(options: {
  settings: ExtensionSettings;
  summary: LlmDetectorInputSummary;
}): Promise<LlmDetectionUseCaseResult> {
  if (!options.settings.llmRecipeAssistEnabled) {
    return {
      enabled: false,
      reason: "LLM-assisted recipe detection is disabled in settings.",
    };
  }

  const facade = getDefaultAiFacade();
  const provider = await facade.getBestAvailableProvider(["ollama", "webllm"]);
  if (!provider) {
    return {
      enabled: false,
      reason: "No eligible LLM-backed provider is ready. Falling back to heuristic resolution.",
    };
  }

  try {
    if (provider.ensureReady) {
      await provider.ensureReady();
    }

    const response = await provider.generate({
      system: buildLlmDetectorSystemPrompt(),
      prompt: buildLlmDetectorUserPrompt(options.summary),
      generation: DETECTOR_GENERATION_CONFIG,
    });
    const parsed = JSON.parse(stripJsonFences(response.text));
    if (isLlmDetectorOutput(parsed)) {
      return {
        enabled: true,
        providerId: provider.id,
        output: parsed,
        reason: `LLM-assisted structured inference used provider ${provider.id}.`,
      };
    }
  } catch {
    // Fall through to heuristic-compatible structured fallback below.
  }

  return {
    enabled: true,
    providerId: provider.id,
    output: buildFallbackOutput(options.summary),
    reason: `Provider ${provider.id} was available, but structured output was normalized from heuristic evidence to keep the resolver deterministic.`,
  };
}
