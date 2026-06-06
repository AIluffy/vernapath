import type { ExecutionProviderLoadPolicy } from "~/lib/support/execution-providers/types";
import {
  getTranslationProviderDefinition,
  listBuiltinTranslationProviderDefinitions,
} from "~/lib/domains/translation/provider-definitions";
import type {
  TranslationProviderId,
  TranslationTransport,
} from "~/lib/domains/translation-runtime/index.js";

export interface TranslationProviderUserConfig {
  enabled?: boolean;
  transport?: TranslationTransport;
  baseUrl?: string;
  model?: string;
  prompt?: string;
  contextWindow?: number;
  apiKeyRef?: string;
  region?: string;
  loadPolicy?: ExecutionProviderLoadPolicy;
  registryUrl?: string;
}

interface FallbackTranslationSelection {
  selectedProviderId: TranslationProviderId;
  selectedModel?: string;
}

export interface FallbackTranslationSettings {
  selection: FallbackTranslationSelection;
  providerConfigs: Partial<Record<TranslationProviderId, TranslationProviderUserConfig>>;
}

const DEFAULT_SELECTED_PROVIDER_ID: TranslationProviderId = "wasm-nmt";

function normalizeConfiguredValue(value: string | undefined): string | undefined {
  const normalizedValue = value?.trim();
  return normalizedValue ? normalizedValue : undefined;
}

function normalizeContextWindow(value: number | undefined): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return undefined;
  }

  const contextWindow = Math.floor(value);
  return contextWindow >= 512 ? contextWindow : undefined;
}

function getRuntimeTranslationProviderIds(): TranslationProviderId[] {
  return listBuiltinTranslationProviderDefinitions().map(
    (definition) => definition.id,
  ) as TranslationProviderId[];
}

export function normalizeFallbackProviderId(
  providerId: string | undefined | null,
): TranslationProviderId | undefined {
  const normalizedProviderId = normalizeConfiguredValue(providerId ?? undefined);
  if (!normalizedProviderId) {
    return undefined;
  }

  return getRuntimeTranslationProviderIds().includes(normalizedProviderId)
    ? normalizedProviderId
    : undefined;
}

function normalizeTransportSelection(
  providerId: TranslationProviderId,
  transport: TranslationTransport | undefined,
): TranslationTransport | undefined {
  const defaultConfig = getTranslationProviderDefinition(providerId)?.defaultConfig;
  const supportedTransports = [
    ...(defaultConfig?.supportedTransports ?? []),
    ...(defaultConfig?.transport ? [defaultConfig.transport] : []),
  ].filter((candidate, index, collection) => collection.indexOf(candidate) === index);

  if (transport && supportedTransports.includes(transport)) {
    return transport;
  }

  return defaultConfig?.transport ?? supportedTransports[0];
}

function getDefaultFallbackProviderConfig(
  providerId: TranslationProviderId,
): TranslationProviderUserConfig {
  const definition = getTranslationProviderDefinition(providerId);
  const defaultConfig = definition?.defaultConfig;

  return {
    enabled: defaultConfig?.enabled ?? true,
    transport: normalizeTransportSelection(providerId, defaultConfig?.transport),
    baseUrl: defaultConfig?.baseUrl,
    model: defaultConfig?.model,
    prompt: defaultConfig?.prompt,
    loadPolicy: defaultConfig?.loadPolicy,
    registryUrl: defaultConfig?.registryUrl,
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
    prompt: normalizeConfiguredValue(config?.prompt) ?? defaults.prompt,
    contextWindow: normalizeContextWindow(config?.contextWindow) ?? defaults.contextWindow,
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
      (providerId): [TranslationProviderId, TranslationProviderUserConfig] => {
        const config = getDefaultFallbackProviderConfig(providerId);
        return [
          providerId,
          {
            ...config,
            enabled: providerId === DEFAULT_SELECTED_PROVIDER_ID ? config.enabled !== false : false,
          },
        ];
      },
    ),
  );
}

function normalizeSelection(
  selection: Partial<FallbackTranslationSelection> | undefined,
): FallbackTranslationSelection {
  const runtimeProviderIds = getRuntimeTranslationProviderIds();
  const preferredProviderId = normalizeFallbackProviderId(selection?.selectedProviderId);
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
  const selection = normalizeSelection(settings?.selection);
  const providerConfigs = fromEntries(
    getRuntimeTranslationProviderIds().map(
      (providerId): [TranslationProviderId, TranslationProviderUserConfig] => {
        const storedProviderConfig = settings?.providerConfigs?.[providerId];
        const config = normalizeProviderConfig(providerId, storedProviderConfig);
        return [
          providerId,
          {
            ...config,
            enabled:
              typeof storedProviderConfig?.enabled === "boolean"
                ? config.enabled
                : providerId === selection.selectedProviderId
                  ? config.enabled !== false
                  : false,
          },
        ];
      },
    ),
  );

  return {
    selection,
    providerConfigs,
  };
}

export function createExclusiveFallbackTranslationSettings(
  settings: FallbackTranslationSettings,
  selectedProviderId: TranslationProviderId,
): FallbackTranslationSettings {
  const normalizedSettings = normalizeFallbackTranslationSettings(settings);
  const runtimeProviderIds = getRuntimeTranslationProviderIds();
  const normalizedProviderId = normalizeFallbackProviderId(selectedProviderId);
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

function getEnabledFallbackProviderIds(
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

  return enabledProviderIds.includes(selectedProviderId) ? [selectedProviderId] : [];
}
