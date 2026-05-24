import {
  buildLlmDetectorSystemPrompt,
  buildLlmDetectorUserPrompt,
} from "~/lib/support/shared/llm-detector-prompt";
import type {
  LlmDetectorInputSummary,
  LlmDetectorOutput,
} from "~/lib/support/shared/llm-detector-schema";
import { normalizeLlmDetectorOutput } from "~/lib/support/shared/llm-detector-schema";
import { clamp, uniqueBy } from "~/utils";
import type { AiProviderId, AiSettings } from "~/lib/domains/ai/types";
import type { SettingsState } from "~/lib/domains/settings/store";
import { reportSuppressedErrorOnce } from "~/lib/support/shared/errors";
import {
  generateWithResolvedAiProvider,
  inspectAiGatewayCandidates,
} from "~/lib/domains/ai/gateway";

export interface LlmDetectionUseCaseResult {
  enabled: boolean;
  providerId?: AiProviderId;
  output?: LlmDetectorOutput;
  reason: string;
}

const BACKGROUND_HOSTED_AI_PROVIDER_IDS = new Set<AiProviderId>(["gateway", "lmstudio", "ollama"]);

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

function mergeStructuredOutput(
  summary: LlmDetectorInputSummary,
  candidate: Partial<LlmDetectorOutput>,
): LlmDetectorOutput | null {
  const fallback = buildFallbackOutput(summary);
  const supportedLanguages = uniqueBy(
    [
      ...(candidate.supportedLanguages ?? []),
      ...fallback.supportedLanguages,
      ...(candidate.currentLanguage ? [candidate.currentLanguage] : []),
    ],
    (language) => language,
  );
  const localeMap = {
    ...fallback.localeMap,
    ...candidate.localeMap,
  };

  if (
    typeof candidate.hasLanguageSwitcher !== "boolean" &&
    supportedLanguages.length < 2 &&
    !candidate.switchMode &&
    !candidate.triggerSelectorHint &&
    !candidate.itemSelectorHint
  ) {
    return null;
  }

  return {
    hasLanguageSwitcher: candidate.hasLanguageSwitcher ?? fallback.hasLanguageSwitcher,
    currentLanguage: candidate.currentLanguage ?? fallback.currentLanguage,
    supportedLanguages,
    switchMode: candidate.switchMode ?? fallback.switchMode,
    triggerSelectorHint: candidate.triggerSelectorHint ?? fallback.triggerSelectorHint,
    itemSelectorHint: candidate.itemSelectorHint ?? fallback.itemSelectorHint,
    localeMap,
    confidence: clamp(candidate.confidence ?? fallback.confidence, 0.35, 0.95),
    reasoning:
      candidate.reasoning && candidate.reasoning.length > 0
        ? candidate.reasoning
        : fallback.reasoning,
  };
}

export async function inferLanguageCapabilityWithAiUseCase(options: {
  settings: Pick<SettingsState, "llmRecipeAssistEnabled"> & { ai: AiSettings };
  summary: LlmDetectorInputSummary;
  allowedProviderIds?: AiProviderId[];
}): Promise<LlmDetectionUseCaseResult> {
  if (!options.settings.llmRecipeAssistEnabled) {
    return {
      enabled: false,
      reason: "LLM-assisted recipe detection is disabled in settings.",
    };
  }

  const allowedProviderIds: AiProviderId[] =
    options.allowedProviderIds && options.allowedProviderIds.length > 0
      ? options.allowedProviderIds
      : ["ollama", "webllm"];
  const candidates = (
    await inspectAiGatewayCandidates({
      task: "structured-detection",
      settings: options.settings.ai,
      excludeBackgroundHosts: true,
    })
  ).filter((candidate) => allowedProviderIds.includes(candidate.providerId));
  const provider = candidates[0];
  if (!provider) {
    const excludedBackgroundProviders = allowedProviderIds.filter((providerId) =>
      BACKGROUND_HOSTED_AI_PROVIDER_IDS.has(providerId),
    );
    const backgroundHostReason =
      excludedBackgroundProviders.length > 0
        ? ` Page-side structured detection skips background-hosted providers (${excludedBackgroundProviders.join(", ")}) to avoid page-origin CORS failures, so heuristic resolution stayed active.`
        : "";
    return {
      enabled: false,
      reason:
        options.allowedProviderIds !== undefined
          ? `No eligible LLM-backed provider is ready in the configured provider filter (${allowedProviderIds.join(", ")}). Falling back to heuristic resolution.${backgroundHostReason}`
          : `No eligible LLM-backed provider is ready. Falling back to heuristic resolution.${backgroundHostReason}`,
    };
  }

  try {
    const response = await generateWithResolvedAiProvider(
      {
        system: buildLlmDetectorSystemPrompt(),
        prompt: buildLlmDetectorUserPrompt(options.summary),
        generation: DETECTOR_GENERATION_CONFIG,
      },
      provider,
      {
        retryCount: options.settings.ai.retryCount,
      },
    );
    const parsed = JSON.parse(stripJsonFences(response.text));
    const normalized = normalizeLlmDetectorOutput(parsed);
    const output = normalized ? mergeStructuredOutput(options.summary, normalized) : null;
    if (output) {
      return {
        enabled: true,
        providerId: response.providerId,
        output,
        reason:
          normalized && normalized.confidence !== undefined
            ? `LLM-assisted structured inference used provider ${response.providerId} with normalized structured output.`
            : `LLM-assisted structured inference used provider ${response.providerId}.`,
      };
    }
  } catch (error: unknown) {
    reportSuppressedErrorOnce(
      "llm-detection",
      "Structured LLM detection failed; falling back to heuristic output.",
      error,
      {
        modelId: provider.modelId,
        providerId: provider.providerId,
      },
    );
  }

  return {
    enabled: true,
    providerId: provider.providerId,
    output: buildFallbackOutput(options.summary),
    reason: `Provider ${provider.providerId} was available, but structured output was normalized from heuristic evidence to keep the resolver deterministic.`,
  };
}
