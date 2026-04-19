import type { AiProviderId, AiProviderState } from "~/lib/domains/ai/types";
import {
  listExecutionProvidersByCapability,
  normalizeExecutionProviderId,
} from "~/lib/support/execution-providers/registry";
import { filterRuntimeProviderIds } from "~/lib/platform/runtime/feature-flags";

function getAllAiProviderIds(): AiProviderId[] {
  return filterRuntimeProviderIds(
    listExecutionProvidersByCapability("generate-text").map((provider) => provider.id),
  ) as AiProviderId[];
}

export const DEFAULT_AI_PROVIDER_PRIORITY: AiProviderId[] = getAllAiProviderIds();

export function isAiProviderId(value: string): value is AiProviderId {
  const normalized = normalizeExecutionProviderId(value);
  return Boolean(normalized && getAllAiProviderIds().includes(normalized as AiProviderId));
}

export function normalizeAiProviderId(value?: string | null): AiProviderId | null {
  if (!value) {
    return null;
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
