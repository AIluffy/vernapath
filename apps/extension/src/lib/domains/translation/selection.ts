import { filterRuntimeProviderIds } from "~/lib/platform/runtime/feature-flags";
import type { ExecutionProviderLoadPolicy } from "~/lib/support/execution-providers/types";
import { inferTranslationProviderDefinition } from "~/lib/domains/translation/provider-definitions";
import { dedupe } from "~/utils";
import {
  getRegisteredTranslationProviders,
  listRegisteredTranslationProviderIds,
  normalizeRegisteredTranslationProviderId,
  type TranslationProviderId,
  type TranslationTransport,
} from "~/lib/domains/translation/providers/base";

export type FallbackTranslationMode = "strict-selected-provider" | "auto-fallback";

export interface TranslationProviderUserConfig {
  enabled?: boolean;
  transport?: TranslationTransport;
  baseUrl?: string;
  model?: string;
  apiKeyRef?: string;
  region?: string;
  loadPolicy?: ExecutionProviderLoadPolicy;
  registryUrl?: string;
}

export interface FallbackTranslationSelection {
  selectedProviderId: TranslationProviderId;
  selectedModel?: string;
}

export interface FallbackTranslationSettings {
  mode: FallbackTranslationMode;
  selection: FallbackTranslationSelection;
  providerConfigs: Partial<Record<TranslationProviderId, TranslationProviderUserConfig>>;
}

const DEFAULT_SELECTED_PROVIDER_ID: TranslationProviderId = "ollama";

function normalizeConfiguredValue(value: string | undefined): string | undefined {
  const normalizedValue = value?.trim();
  return normalizedValue ? normalizedValue : undefined;
}

export function getRuntimeTranslationProviderIds(): TranslationProviderId[] {
  return filterRuntimeProviderIds(
    listRegisteredTranslationProviderIds(),
  ) as TranslationProviderId[];
}

function normalizeTransportSelection(
  providerId: TranslationProviderId,
  transport: TranslationTransport | undefined,
): TranslationTransport | undefined {
  const provider = getRegisteredTranslationProviders().find(
    (candidate) => candidate.id === providerId,
  );
  if (!provider) {
    return undefined;
  }

  const supportedTransports = provider.meta.supportedTransports ?? [provider.meta.transport];
  if (transport && supportedTransports.includes(transport)) {
    return transport;
  }

  if (
    provider.meta.recommendedTransport &&
    supportedTransports.includes(provider.meta.recommendedTransport)
  ) {
    return provider.meta.recommendedTransport;
  }

  return supportedTransports[0] ?? provider.meta.transport;
}

export function getDefaultFallbackProviderConfig(
  providerId: TranslationProviderId,
): TranslationProviderUserConfig {
  const provider = getRegisteredTranslationProviders().find(
    (candidate) => candidate.id === providerId,
  );
  const definition = provider ? inferTranslationProviderDefinition(provider) : undefined;

  return {
    enabled:
      definition?.defaultConfig?.enabled ?? provider?.meta.capabilities?.defaultEnabled !== false,
    transport: normalizeTransportSelection(
      providerId,
      definition?.defaultConfig?.transport ?? provider?.meta.transport,
    ),
    baseUrl: definition?.defaultConfig?.baseUrl,
    model: definition?.defaultConfig?.model,
    loadPolicy: definition?.defaultConfig?.loadPolicy,
    registryUrl: definition?.defaultConfig?.registryUrl,
  };
}

function normalizeProviderConfig(
  providerId: TranslationProviderId,
  config: TranslationProviderUserConfig | undefined,
): TranslationProviderUserConfig {
  const defaults = getDefaultFallbackProviderConfig(providerId);
  const normalized: TranslationProviderUserConfig = {
    enabled: typeof config?.enabled === "boolean" ? config.enabled : defaults.enabled,
    transport: normalizeTransportSelection(providerId, config?.transport ?? defaults.transport),
    baseUrl: normalizeConfiguredValue(config?.baseUrl) ?? defaults.baseUrl,
    model: normalizeConfiguredValue(config?.model) ?? defaults.model,
    apiKeyRef: normalizeConfiguredValue(config?.apiKeyRef) ?? defaults.apiKeyRef,
    region: normalizeConfiguredValue(config?.region) ?? defaults.region,
    loadPolicy: config?.loadPolicy ?? defaults.loadPolicy,
    registryUrl: normalizeConfiguredValue(config?.registryUrl) ?? defaults.registryUrl,
  };

  return normalized;
}

function fromEntries<K extends string, V>(entries: readonly (readonly [K, V])[]): Record<K, V> {
  return Object.fromEntries(entries) as Record<K, V>;
}

function createDefaultProviderConfigs(): FallbackTranslationSettings["providerConfigs"] {
  return fromEntries(
    getRuntimeTranslationProviderIds().map(
      (providerId): [TranslationProviderId, TranslationProviderUserConfig] => [
        providerId,
        getDefaultFallbackProviderConfig(providerId),
      ],
    ),
  );
}

function normalizeSelection(
  selection: Partial<FallbackTranslationSelection> | undefined,
): FallbackTranslationSelection {
  const runtimeProviderIds = getRuntimeTranslationProviderIds();
  const preferredProviderId = normalizeRegisteredTranslationProviderId(
    selection?.selectedProviderId,
  );
  const selectedProviderId =
    (preferredProviderId && runtimeProviderIds.includes(preferredProviderId)
      ? preferredProviderId
      : undefined) ??
    (runtimeProviderIds.includes(DEFAULT_SELECTED_PROVIDER_ID)
      ? DEFAULT_SELECTED_PROVIDER_ID
      : undefined) ??
    runtimeProviderIds[0] ??
    DEFAULT_SELECTED_PROVIDER_ID;

  return {
    selectedProviderId,
    selectedModel: normalizeConfiguredValue(selection?.selectedModel),
  };
}

export function createDefaultFallbackTranslationSettings(): FallbackTranslationSettings {
  const providerConfigs = createDefaultProviderConfigs();

  return {
    mode: "strict-selected-provider",
    selection: normalizeSelection({
      selectedProviderId: DEFAULT_SELECTED_PROVIDER_ID,
    }),
    providerConfigs,
  };
}

export const DEFAULT_FALLBACK_TRANSLATION_SETTINGS = createDefaultFallbackTranslationSettings();

export function normalizeFallbackTranslationSettings(
  settings: Partial<FallbackTranslationSettings> | undefined,
): FallbackTranslationSettings {
  const providerConfigs = fromEntries(
    getRuntimeTranslationProviderIds().map(
      (providerId): [TranslationProviderId, TranslationProviderUserConfig] => [
        providerId,
        normalizeProviderConfig(providerId, settings?.providerConfigs?.[providerId]),
      ],
    ),
  );

  return {
    mode: settings?.mode === "auto-fallback" ? "auto-fallback" : "strict-selected-provider",
    selection: normalizeSelection(settings?.selection),
    providerConfigs,
  };
}

export function createExclusiveFallbackTranslationSettings(
  settings: FallbackTranslationSettings,
  selectedProviderId: TranslationProviderId,
): FallbackTranslationSettings {
  const normalizedSettings = normalizeFallbackTranslationSettings(settings);
  const runtimeProviderIds = getRuntimeTranslationProviderIds();
  const normalizedProviderId = normalizeRegisteredTranslationProviderId(selectedProviderId);
  const exclusiveProviderId =
    normalizedProviderId && runtimeProviderIds.includes(normalizedProviderId)
      ? normalizedProviderId
      : normalizedSettings.selection.selectedProviderId;
  const selectedModel =
    normalizedSettings.selection.selectedProviderId === exclusiveProviderId
      ? normalizedSettings.selection.selectedModel
      : undefined;
  const providerConfigs = fromEntries(
    runtimeProviderIds.map((providerId): [TranslationProviderId, TranslationProviderUserConfig] => [
      providerId,
      {
        ...normalizeProviderConfig(providerId, normalizedSettings.providerConfigs[providerId]),
        enabled: providerId === exclusiveProviderId,
      },
    ]),
  );

  return normalizeFallbackTranslationSettings({
    mode: "strict-selected-provider",
    selection: {
      selectedProviderId: exclusiveProviderId,
      selectedModel,
    },
    providerConfigs,
  });
}

export function getFallbackProviderConfig(
  settings: FallbackTranslationSettings,
  providerId: TranslationProviderId,
): TranslationProviderUserConfig {
  const normalized = normalizeProviderConfig(providerId, settings.providerConfigs[providerId]);

  if (
    settings.selection.selectedProviderId === providerId &&
    normalizeConfiguredValue(settings.selection.selectedModel)
  ) {
    return {
      ...normalized,
      model: settings.selection.selectedModel,
    };
  }

  return normalized;
}

export function getEnabledFallbackProviderIds(
  settings: FallbackTranslationSettings,
): TranslationProviderId[] {
  return getRuntimeTranslationProviderIds().filter(
    (providerId) => getFallbackProviderConfig(settings, providerId).enabled !== false,
  );
}

export function getFallbackProviderPriority(
  settings: FallbackTranslationSettings,
): TranslationProviderId[] {
  const enabledProviderIds = getEnabledFallbackProviderIds(settings);
  const selectedProviderId = settings.selection.selectedProviderId;

  if (settings.mode === "strict-selected-provider") {
    return enabledProviderIds.includes(selectedProviderId) ? [selectedProviderId] : [];
  }

  return dedupe([selectedProviderId, ...getRuntimeTranslationProviderIds()]).filter((providerId) =>
    enabledProviderIds.includes(providerId),
  );
}
