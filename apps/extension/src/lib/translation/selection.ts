import { filterRuntimeProviderIds } from "~/lib/runtime/feature-flags";
import type { ExecutionProviderLoadPolicy } from "~/lib/execution-providers/types";
import {
  getRegisteredTranslationProviders,
  listRegisteredTranslationProviderIds,
  normalizeRegisteredTranslationProviderId,
  type TranslationProviderId,
  type TranslationTransport,
} from "~/lib/translation/providers/base";

export type FallbackTranslationMode = "strict-selected-provider" | "auto-fallback";

export interface TranslationProviderUserConfig {
  enabled?: boolean;
  transport?: TranslationTransport;
  baseUrl?: string;
  model?: string;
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

export const DEFAULT_OLLAMA_BASE_URL = "http://127.0.0.1:11434";
export const DEFAULT_LM_STUDIO_BASE_URL = "http://localhost:1234/v1";
export const DEFAULT_WEBLLM_MODEL = "Llama-3.2-1B-Instruct-q4f16_1-MLC";
export const DEFAULT_WASM_NMT_REGISTRY_URL = "https://bergamot.s3.amazonaws.com/models/index.json";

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
  if (providerId === "ollama") {
    return {
      enabled: true,
      transport: "http-api",
      baseUrl: DEFAULT_OLLAMA_BASE_URL,
      model: "",
      loadPolicy: "on-select",
    };
  }

  if (providerId === "webllm") {
    return {
      enabled: true,
      transport: "browser-direct",
      model: DEFAULT_WEBLLM_MODEL,
      loadPolicy: "manual",
    };
  }

  if (providerId === "wasm-nmt") {
    return {
      enabled: true,
      transport: "local-runtime",
      loadPolicy: "on-select",
      registryUrl: DEFAULT_WASM_NMT_REGISTRY_URL,
    };
  }

  if (providerId === "gateway") {
    return {
      enabled: false,
      transport: "http-api",
      baseUrl: "",
      model: "",
    };
  }

  if (providerId === "lmstudio") {
    return {
      enabled: false,
      transport: "http-api",
      baseUrl: DEFAULT_LM_STUDIO_BASE_URL,
      model: "",
    };
  }

  const provider = getRegisteredTranslationProviders().find(
    (candidate) => candidate.id === providerId,
  );
  return {
    enabled: provider?.meta.capabilities?.defaultEnabled !== false,
    transport: normalizeTransportSelection(providerId, provider?.meta.transport),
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
    loadPolicy: config?.loadPolicy ?? defaults.loadPolicy,
    registryUrl: normalizeConfiguredValue(config?.registryUrl) ?? defaults.registryUrl,
  };

  if (providerId === "ollama") {
    normalized.transport = "http-api";
    normalized.baseUrl = normalized.baseUrl ?? DEFAULT_OLLAMA_BASE_URL;
    normalized.model = normalized.model ?? "";
    normalized.loadPolicy = normalized.loadPolicy ?? "on-select";
  }

  if (providerId === "webllm") {
    normalized.transport = "browser-direct";
    normalized.model = normalized.model ?? DEFAULT_WEBLLM_MODEL;
    normalized.loadPolicy = normalized.loadPolicy ?? "manual";
  }

  if (providerId === "wasm-nmt") {
    normalized.transport = "local-runtime";
    normalized.loadPolicy = normalized.loadPolicy ?? "on-select";
    normalized.registryUrl = normalized.registryUrl ?? DEFAULT_WASM_NMT_REGISTRY_URL;
  }

  if (providerId === "gateway") {
    normalized.transport = "http-api";
    normalized.baseUrl = normalized.baseUrl ?? "";
    normalized.model = normalized.model ?? "";
  }

  if (providerId === "lmstudio") {
    normalized.transport = "http-api";
    normalized.baseUrl = normalized.baseUrl ?? DEFAULT_LM_STUDIO_BASE_URL;
    normalized.model = normalized.model ?? "";
  }

  return normalized;
}

function createDefaultProviderConfigs(): FallbackTranslationSettings["providerConfigs"] {
  return Object.fromEntries(
    getRuntimeTranslationProviderIds().map((providerId) => [
      providerId,
      getDefaultFallbackProviderConfig(providerId),
    ]),
  ) as FallbackTranslationSettings["providerConfigs"];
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
    mode: "auto-fallback",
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
  const providerConfigs = Object.fromEntries(
    getRuntimeTranslationProviderIds().map((providerId) => [
      providerId,
      normalizeProviderConfig(providerId, settings?.providerConfigs?.[providerId]),
    ]),
  ) as FallbackTranslationSettings["providerConfigs"];

  return {
    mode:
      settings?.mode === "strict-selected-provider" ? "strict-selected-provider" : "auto-fallback",
    selection: normalizeSelection(settings?.selection),
    providerConfigs,
  };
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

  return [selectedProviderId, ...getRuntimeTranslationProviderIds()].filter(
    (providerId, index, collection) =>
      enabledProviderIds.includes(providerId) && collection.indexOf(providerId) === index,
  );
}
