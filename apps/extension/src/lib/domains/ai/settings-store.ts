import { getSettingsDocument, updateSettingsDocument } from "~/lib/domains/settings/document-store";
import { DEFAULT_LM_STUDIO_BASE_URL } from "~/lib/domains/ai/providers/lmstudio";
import { DEFAULT_OLLAMA_BASE_URL } from "~/lib/domains/ai/providers/ollama";
import { normalizeProviderString } from "~/lib/domains/settings/index";
import { createAiModelRef, normalizeAiModelRef } from "~/lib/domains/ai/model-ref";
import { DEFAULT_AI_REQUEST_TIMEOUT_MS } from "~/lib/domains/ai/runtime/constants";
import { DEFAULT_WEBLLM_MODEL } from "~/lib/domains/translation/provider-definitions";
import type {
  AiProviderOverride,
  AiSettings,
  OpenAiCompatibleProviderConfig,
} from "~/lib/domains/ai/types";

const DEFAULT_AI_CATALOG_MAX_AGE_HOURS = 24;

export function normalizeAiProviderIds(providerIds: readonly string[] | undefined): string[] {
  return (
    providerIds?.filter(
      (providerId, index, collection) =>
        Boolean(providerId?.trim()) && collection.indexOf(providerId) === index,
    ) ?? []
  );
}

export function normalizeAiProviderOverride(
  providerOverride: AiProviderOverride | undefined,
): AiProviderOverride | undefined {
  if (!providerOverride) {
    return undefined;
  }

  const normalized: AiProviderOverride = {
    label: normalizeProviderString(providerOverride.label),
    apiUrl: normalizeProviderString(providerOverride.apiUrl),
    defaultModel: normalizeProviderString(providerOverride.defaultModel),
    options: providerOverride.options
      ? {
          baseUrl: normalizeProviderString(providerOverride.options.baseUrl),
          timeoutMs: providerOverride.options.timeoutMs,
          chunkTimeoutMs: providerOverride.options.chunkTimeoutMs,
          healthcheckPath: normalizeProviderString(providerOverride.options.healthcheckPath),
          loadPolicy: providerOverride.options.loadPolicy,
          defaultHeaders:
            providerOverride.options.defaultHeaders &&
            Object.keys(providerOverride.options.defaultHeaders).length > 0
              ? Object.fromEntries(
                  Object.entries(providerOverride.options.defaultHeaders)
                    .map(([key, value]) => [key.trim(), value.trim()])
                    .filter(([key, value]) => Boolean(key) && Boolean(value)),
                )
              : undefined,
        }
      : undefined,
    modelOptions:
      providerOverride.modelOptions && Object.keys(providerOverride.modelOptions).length > 0
        ? providerOverride.modelOptions
        : undefined,
  };

  return normalized;
}

export function normalizeCustomProviderConfig(
  providerId: string,
  config: OpenAiCompatibleProviderConfig | undefined,
): OpenAiCompatibleProviderConfig | undefined {
  if (!config) {
    return undefined;
  }

  const normalizedProviderId = normalizeProviderString(config.providerId) ?? providerId;
  const normalizedBaseUrl = normalizeProviderString(config.baseUrl);
  if (!normalizedProviderId || !normalizedBaseUrl) {
    return undefined;
  }

  return {
    providerId: normalizedProviderId,
    label: normalizeProviderString(config.label) ?? normalizedProviderId,
    baseUrl: normalizedBaseUrl,
    apiKeyRef: normalizeProviderString(config.apiKeyRef),
    modelAllowlist: config.modelAllowlist?.map((modelId) => modelId.trim()).filter(Boolean),
    headers:
      config.headers && Object.keys(config.headers).length > 0
        ? Object.fromEntries(
            Object.entries(config.headers)
              .map(([key, value]) => [key.trim(), value.trim()])
              .filter(([key, value]) => Boolean(key) && Boolean(value)),
          )
        : undefined,
    options: normalizeAiProviderOverride({ options: config.options })?.options,
    defaultModel: normalizeProviderString(config.defaultModel),
    models: config.models && Object.keys(config.models).length > 0 ? config.models : undefined,
    preset: config.preset,
  };
}

function createDefaultAiCustomProviders(): AiSettings["customProviders"] {
  return {
    lmstudio: {
      providerId: "lmstudio",
      label: "LM Studio",
      baseUrl: DEFAULT_LM_STUDIO_BASE_URL,
      preset: "lmstudio",
    },
  };
}

export const DEFAULT_AI_SETTINGS: AiSettings = {
  smallModel: createAiModelRef("webllm", DEFAULT_WEBLLM_MODEL),
  enabledProviders: ["ollama", "webllm"],
  disabledProviders: ["gateway", "lmstudio"],
  providerOverrides: {
    ollama: {
      defaultModel: "llama3.2:3b",
      options: {
        baseUrl: DEFAULT_OLLAMA_BASE_URL,
        healthcheckPath: "/api/tags",
        loadPolicy: "on-select",
      },
    },
    webllm: {
      defaultModel: DEFAULT_WEBLLM_MODEL,
      options: {
        loadPolicy: "manual",
      },
    },
  },
  customProviders: createDefaultAiCustomProviders(),
  retryCount: 2,
  timeoutMs: DEFAULT_AI_REQUEST_TIMEOUT_MS,
  catalogMaxAgeHours: DEFAULT_AI_CATALOG_MAX_AGE_HOURS,
};

export function normalizeAiSettings(storedAi: Partial<AiSettings> | undefined): AiSettings {
  return {
    smallModel: normalizeAiModelRef(storedAi?.smallModel) ?? DEFAULT_AI_SETTINGS.smallModel,
    enabledProviders: normalizeAiProviderIds(
      storedAi?.enabledProviders ?? DEFAULT_AI_SETTINGS.enabledProviders,
    ),
    disabledProviders: normalizeAiProviderIds(
      storedAi?.disabledProviders ?? DEFAULT_AI_SETTINGS.disabledProviders,
    ),
    providerOverrides: {
      ...DEFAULT_AI_SETTINGS.providerOverrides,
      ...Object.fromEntries(
        Object.entries(storedAi?.providerOverrides ?? {})
          .map(([providerId, providerOverride]) => [
            providerId,
            normalizeAiProviderOverride(providerOverride),
          ])
          .filter(([, providerOverride]) => Boolean(providerOverride)),
      ),
    },
    customProviders: {
      ...createDefaultAiCustomProviders(),
      ...Object.fromEntries(
        Object.entries(storedAi?.customProviders ?? {})
          .map(([providerId, config]) => [
            providerId,
            normalizeCustomProviderConfig(providerId, config),
          ])
          .filter(([, config]) => Boolean(config)),
      ),
    } as AiSettings["customProviders"],
    retryCount: storedAi?.retryCount ?? DEFAULT_AI_SETTINGS.retryCount,
    timeoutMs: storedAi?.timeoutMs ?? DEFAULT_AI_SETTINGS.timeoutMs,
    catalogMaxAgeHours: storedAi?.catalogMaxAgeHours ?? DEFAULT_AI_SETTINGS.catalogMaxAgeHours,
  };
}

export async function getAiSettings(): Promise<AiSettings> {
  const document = await getSettingsDocument();
  return normalizeAiSettings(document.ai as Partial<AiSettings> | undefined);
}

async function updateAiSettings(patch: Partial<AiSettings>): Promise<AiSettings> {
  return updateSettingsDocument((document) => {
    const currentAi = normalizeAiSettings(document.ai as Partial<AiSettings> | undefined);
    const nextAi = normalizeAiSettings({
      ...currentAi,
      ...patch,
    });

    return {
      settings: {
        ...document,
        ai: nextAi,
      },
      result: nextAi,
    };
  });
}

export async function resetAiSettings(): Promise<AiSettings> {
  return updateSettingsDocument((document) => {
    const nextAi = normalizeAiSettings(undefined);

    return {
      settings: {
        ...document,
        ai: nextAi,
      },
      result: nextAi,
    };
  });
}

export async function setAiSmallModel(smallModel?: string): Promise<AiSettings> {
  return updateAiSettings({
    smallModel: normalizeAiModelRef(smallModel),
  });
}

export async function setAiEnabledProviders(enabledProviders: string[]): Promise<AiSettings> {
  return updateAiSettings({
    enabledProviders: normalizeAiProviderIds(enabledProviders),
  });
}

export async function setAiDisabledProviders(disabledProviders: string[]): Promise<AiSettings> {
  return updateAiSettings({
    disabledProviders: normalizeAiProviderIds(disabledProviders),
  });
}

export async function setAiProviderOverride(
  providerId: string,
  patch: Partial<AiProviderOverride>,
): Promise<AiSettings> {
  const settings = await getAiSettings();
  return updateAiSettings({
    providerOverrides: {
      ...settings.providerOverrides,
      [providerId]: {
        ...settings.providerOverrides[providerId],
        ...normalizeAiProviderOverride(patch as AiProviderOverride),
      },
    },
  });
}

export async function setAiCustomProvider(
  config: OpenAiCompatibleProviderConfig,
): Promise<AiSettings> {
  const settings = await getAiSettings();
  const normalized = normalizeCustomProviderConfig(config.providerId, config);
  if (!normalized) {
    return settings;
  }

  return updateAiSettings({
    customProviders: {
      ...settings.customProviders,
      [normalized.providerId]: normalized,
    },
  });
}

export async function removeAiCustomProvider(providerId: string): Promise<AiSettings> {
  const settings = await getAiSettings();
  const customProviders = { ...settings.customProviders };
  delete customProviders[providerId];

  return updateAiSettings({
    customProviders,
  });
}

export async function setAiRetryCount(retryCount: number): Promise<AiSettings> {
  return updateAiSettings({
    retryCount,
  });
}

export async function setAiTimeout(timeoutMs: number | false): Promise<AiSettings> {
  return updateAiSettings({
    timeoutMs,
  });
}

export async function setAiCatalogMaxAgeHours(catalogMaxAgeHours: number): Promise<AiSettings> {
  return updateAiSettings({
    catalogMaxAgeHours,
  });
}
