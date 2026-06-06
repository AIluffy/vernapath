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

export interface TranslationProviderSelection {
  activeProviderId: TranslationProviderId;
  selectedModel?: string;
}

export interface TranslationProviderSettings {
  selection: TranslationProviderSelection;
  providerConfigs: Partial<Record<TranslationProviderId, TranslationProviderUserConfig>>;
}

type TranslationProviderSelectionInput = Partial<TranslationProviderSelection> & {
  selectedProviderId?: string | null;
};

type TranslationProviderSettingsInput = Omit<
  Partial<TranslationProviderSettings>,
  "selection" | "providerConfigs"
> & {
  selection?: TranslationProviderSelectionInput;
  providerConfigs?: Partial<Record<string, TranslationProviderUserConfig | undefined>>;
};

export type FallbackTranslationSettings = TranslationProviderSettings;

export const DEFAULT_ACTIVE_TRANSLATION_PROVIDER_ID: TranslationProviderId = "wasm-nmt";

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

export function normalizeTranslationProviderId(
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

function getDefaultTranslationProviderConfig(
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
  const defaults = getDefaultTranslationProviderConfig(providerId);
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

function createDefaultProviderConfigs(): TranslationProviderSettings["providerConfigs"] {
  return fromEntries(
    getRuntimeTranslationProviderIds().map(
      (providerId): [TranslationProviderId, TranslationProviderUserConfig] => {
        const config = getDefaultTranslationProviderConfig(providerId);
        return [
          providerId,
          {
            ...config,
            enabled:
              providerId === DEFAULT_ACTIVE_TRANSLATION_PROVIDER_ID
                ? config.enabled !== false
                : false,
          },
        ];
      },
    ),
  );
}

function normalizeSelection(
  selection: TranslationProviderSelectionInput | undefined,
): TranslationProviderSelection {
  const runtimeProviderIds = getRuntimeTranslationProviderIds();
  const preferredProviderId = normalizeTranslationProviderId(
    selection?.activeProviderId ?? selection?.selectedProviderId,
  );
  const activeProviderId =
    (preferredProviderId && runtimeProviderIds.includes(preferredProviderId)
      ? preferredProviderId
      : undefined) ??
    (runtimeProviderIds.includes(DEFAULT_ACTIVE_TRANSLATION_PROVIDER_ID)
      ? DEFAULT_ACTIVE_TRANSLATION_PROVIDER_ID
      : undefined) ??
    runtimeProviderIds[0] ??
    DEFAULT_ACTIVE_TRANSLATION_PROVIDER_ID;

  return {
    activeProviderId,
    selectedModel: normalizeConfiguredValue(selection?.selectedModel),
  };
}

export function createDefaultTranslationProviderSettings(): TranslationProviderSettings {
  const providerConfigs = createDefaultProviderConfigs();

  return {
    selection: normalizeSelection({
      activeProviderId: DEFAULT_ACTIVE_TRANSLATION_PROVIDER_ID,
    }),
    providerConfigs,
  };
}

export const DEFAULT_TRANSLATION_PROVIDER_SETTINGS = createDefaultTranslationProviderSettings();

export function normalizeTranslationProviderSettings(
  settings: TranslationProviderSettingsInput | undefined,
): TranslationProviderSettings {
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
                : providerId === selection.activeProviderId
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

export function createActiveTranslationProviderSettings(
  settings: TranslationProviderSettings,
  activeProviderId: TranslationProviderId,
): TranslationProviderSettings {
  const normalizedSettings = normalizeTranslationProviderSettings(settings);
  const runtimeProviderIds = getRuntimeTranslationProviderIds();
  const normalizedProviderId = normalizeTranslationProviderId(activeProviderId);
  const nextActiveProviderId =
    normalizedProviderId && runtimeProviderIds.includes(normalizedProviderId)
      ? normalizedProviderId
      : normalizedSettings.selection.activeProviderId;
  const selectedModel =
    normalizedSettings.selection.activeProviderId === nextActiveProviderId
      ? normalizedSettings.selection.selectedModel
      : undefined;

  return normalizeTranslationProviderSettings({
    selection: {
      activeProviderId: nextActiveProviderId,
      selectedModel,
    },
    providerConfigs: normalizedSettings.providerConfigs,
  });
}

export function getTranslationProviderConfig(
  settings: TranslationProviderSettings,
  providerId: TranslationProviderId,
): TranslationProviderUserConfig {
  const normalized = normalizeProviderConfig(providerId, settings.providerConfigs[providerId]);

  if (
    settings.selection.activeProviderId === providerId &&
    normalizeConfiguredValue(settings.selection.selectedModel)
  ) {
    return {
      ...normalized,
      model: settings.selection.selectedModel,
    };
  }

  return normalized;
}

function getEnabledTranslationProviderIds(
  settings: TranslationProviderSettings,
): TranslationProviderId[] {
  return getRuntimeTranslationProviderIds().filter(
    (providerId) => getTranslationProviderConfig(settings, providerId).enabled !== false,
  );
}

export function getActiveTranslationProviderId(
  settings: TranslationProviderSettings,
): TranslationProviderId {
  return settings.selection.activeProviderId;
}

export function getExecutableTranslationProviderIds(
  settings: TranslationProviderSettings,
): TranslationProviderId[] {
  const enabledProviderIds = getEnabledTranslationProviderIds(settings);
  const activeProviderId = settings.selection.activeProviderId;

  return enabledProviderIds.includes(activeProviderId) ? [activeProviderId] : [];
}

export const normalizeFallbackProviderId = normalizeTranslationProviderId;
export const createDefaultFallbackTranslationSettings = createDefaultTranslationProviderSettings;
export const DEFAULT_FALLBACK_TRANSLATION_SETTINGS = DEFAULT_TRANSLATION_PROVIDER_SETTINGS;
export const normalizeFallbackTranslationSettings = normalizeTranslationProviderSettings;
export const createExclusiveTranslationProviderSettings = createActiveTranslationProviderSettings;
export const createExclusiveFallbackTranslationSettings = createActiveTranslationProviderSettings;
export const getFallbackProviderConfig = getTranslationProviderConfig;
export const getFallbackProviderPriority = getExecutableTranslationProviderIds;
