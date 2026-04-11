import type { AiProviderId, AiProviderState } from "~/lib/ai/types";
import { MOCK_TRANSLATION_ENABLED, filterRuntimeProviderIds } from "~/lib/runtime/feature-flags";

export const DEFAULT_AI_PROVIDER_PRIORITY: AiProviderId[] = filterRuntimeProviderIds([
  "ollama",
  "webllm",
  "gateway",
  "lmstudio",
  "mock",
]) as AiProviderId[];

export function isAiProviderId(value: string): value is AiProviderId {
  return (
    value === "ollama" ||
    value === "webllm" ||
    value === "gateway" ||
    value === "lmstudio" ||
    (MOCK_TRANSLATION_ENABLED && value === "mock")
  );
}

export function normalizeAiProviderId(value?: string | null): AiProviderId | null {
  if (!value) {
    return null;
  }

  if (value === "mock-translation") {
    return "mock";
  }

  return isAiProviderId(value) ? value : null;
}

export function dedupeAiProviderIds(providerIds: readonly AiProviderId[]): AiProviderId[] {
  return providerIds.filter(
    (providerId, index, collection) => collection.indexOf(providerId) === index,
  );
}

export function getConfiguredAiProviderOrder(providerIds: readonly string[]): AiProviderId[] {
  const normalized = providerIds
    .map((providerId) => normalizeAiProviderId(providerId))
    .filter((providerId): providerId is AiProviderId => providerId !== null);

  return dedupeAiProviderIds([...normalized, ...DEFAULT_AI_PROVIDER_PRIORITY]);
}

export function isAiProviderReady(state: AiProviderState): boolean {
  return state.available && state.status === "ready";
}
