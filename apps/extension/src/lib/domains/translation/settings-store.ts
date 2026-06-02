import { getSettingsDocument, updateSettingsDocument } from "~/lib/domains/settings/document-store";
import { normalizeProviderString } from "~/lib/domains/settings/index";
import {
  createExclusiveFallbackTranslationSettings,
  DEFAULT_FALLBACK_TRANSLATION_SETTINGS,
  getFallbackProviderConfig,
  getFallbackProviderPriority,
  normalizeFallbackTranslationSettings,
  type FallbackTranslationSettings,
  type TranslationProviderUserConfig,
} from "~/lib/domains/translation/selection";
import {
  DEFAULT_OLLAMA_BASE_URL,
  DEFAULT_WEBLLM_MODEL,
} from "~/lib/domains/translation/provider-definitions";
import {
  type TranslationProviderId,
  type TranslationTransport,
} from "~/lib/domains/translation-runtime/index.js";

export type ProviderSettingsEntry = TranslationProviderUserConfig;

export interface TranslationSettings {
  fallbackTranslation: FallbackTranslationSettings;
  ollamaBaseUrl: string;
  preferredOllamaModel: string;
  ollamaAutoDetect: boolean;
  webllmEnabled: boolean;
  webllmAutoWarmup: boolean;
  preferredWebllmModel: string;
  wasmNmtEnabled: boolean;
  wasmNmtAutoInitialize: boolean;
}

export const DEFAULT_TRANSLATION_SETTINGS: TranslationSettings = {
  fallbackTranslation: DEFAULT_FALLBACK_TRANSLATION_SETTINGS,
  ollamaBaseUrl: DEFAULT_OLLAMA_BASE_URL,
  preferredOllamaModel: "",
  ollamaAutoDetect: true,
  webllmEnabled: true,
  webllmAutoWarmup: false,
  preferredWebllmModel: DEFAULT_WEBLLM_MODEL,
  wasmNmtEnabled: true,
  wasmNmtAutoInitialize: false,
};

export type FallbackTranslationPatch = Omit<
  Partial<FallbackTranslationSettings>,
  "selection" | "providerConfigs"
> & {
  selection?: Partial<FallbackTranslationSettings["selection"]>;
  providerConfigs?: Partial<Record<string, Partial<TranslationProviderUserConfig>>>;
};

function mergeFallbackTranslationPatch(
  current: FallbackTranslationSettings,
  patch: FallbackTranslationPatch | undefined,
): FallbackTranslationSettings {
  if (!patch) {
    return current;
  }

  return normalizeFallbackTranslationSettings({
    ...current,
    ...patch,
    selection: patch.selection
      ? {
          ...current.selection,
          ...patch.selection,
        }
      : current.selection,
    providerConfigs: patch.providerConfigs
      ? (Object.fromEntries(
          Object.entries({
            ...current.providerConfigs,
            ...Object.fromEntries(
              Object.entries(patch.providerConfigs).map(([providerId, providerConfig]) => [
                providerId,
                {
                  ...current.providerConfigs[providerId],
                  ...providerConfig,
                },
              ]),
            ),
          }),
        ) as FallbackTranslationSettings["providerConfigs"])
      : current.providerConfigs,
  });
}

function normalizeContextWindow(value: number | undefined): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return undefined;
  }

  const contextWindow = Math.floor(value);
  return contextWindow >= 512 ? contextWindow : undefined;
}

function normalizeProviderBaseUrl(
  providerId: TranslationProviderId,
  baseUrl: string,
): string | undefined {
  const normalizedBaseUrl = normalizeProviderString(baseUrl);
  if (!normalizedBaseUrl || providerId !== "ollama") {
    return normalizedBaseUrl;
  }

  const rootBaseUrl = normalizedBaseUrl.replace(/\/+$/, "");
  return rootBaseUrl.endsWith("/api") ? rootBaseUrl.slice(0, -"/api".length) : rootBaseUrl;
}

export function normalizeTranslationSettings(
  storedSettings: Partial<TranslationSettings> | undefined,
): TranslationSettings {
  const fallbackTranslation = normalizeFallbackTranslationSettings(
    storedSettings?.fallbackTranslation,
  );
  const ollamaConfig = getFallbackProviderConfig(fallbackTranslation, "ollama");
  const webllmConfig = getFallbackProviderConfig(fallbackTranslation, "webllm");
  const wasmNmtConfig = getFallbackProviderConfig(fallbackTranslation, "wasm-nmt");

  return {
    ...DEFAULT_TRANSLATION_SETTINGS,
    ...storedSettings,
    fallbackTranslation,
    ollamaBaseUrl: ollamaConfig.baseUrl ?? DEFAULT_OLLAMA_BASE_URL,
    preferredOllamaModel: ollamaConfig.model ?? "",
    webllmEnabled: webllmConfig.enabled !== false,
    webllmAutoWarmup: webllmConfig.loadPolicy === "eager",
    preferredWebllmModel: webllmConfig.model ?? DEFAULT_WEBLLM_MODEL,
    wasmNmtEnabled: wasmNmtConfig.enabled !== false,
    wasmNmtAutoInitialize: wasmNmtConfig.loadPolicy === "eager",
  };
}

export async function getTranslationSettings(): Promise<TranslationSettings> {
  return normalizeTranslationSettings(await getSettingsDocument());
}

export async function updateTranslationSettings(
  patch: Partial<Omit<TranslationSettings, "fallbackTranslation">> & {
    fallbackTranslation?: FallbackTranslationPatch;
  },
): Promise<TranslationSettings> {
  return updateSettingsDocument((document) => {
    const currentSettings = normalizeTranslationSettings(document);
    const nextSettings = normalizeTranslationSettings({
      ...currentSettings,
      ...patch,
      fallbackTranslation: mergeFallbackTranslationPatch(
        currentSettings.fallbackTranslation,
        patch.fallbackTranslation,
      ),
    });

    return {
      settings: {
        ...document,
        ...nextSettings,
      },
      result: nextSettings,
    };
  });
}

export async function resetTranslationSettings(): Promise<TranslationSettings> {
  return updateSettingsDocument((document) => {
    const nextSettings = normalizeTranslationSettings(undefined);

    return {
      settings: {
        ...document,
        ...nextSettings,
      },
      result: nextSettings,
    };
  });
}

export async function getFallbackTranslationSettings(): Promise<FallbackTranslationSettings> {
  return (await getTranslationSettings()).fallbackTranslation;
}

export function getProviderSettingsEntry(
  settings: Pick<TranslationSettings, "fallbackTranslation">,
  providerId: TranslationProviderId,
): ProviderSettingsEntry {
  return getFallbackProviderConfig(settings.fallbackTranslation, providerId);
}

export function getFallbackTranslationProviderIds(
  settings: Pick<TranslationSettings, "fallbackTranslation">,
): TranslationProviderId[] {
  return getFallbackProviderPriority(settings.fallbackTranslation);
}

export function getSelectedFallbackProviderId(
  settings: Pick<TranslationSettings, "fallbackTranslation">,
): TranslationProviderId {
  return settings.fallbackTranslation.selection.selectedProviderId;
}

export async function setSelectedFallbackProvider(
  providerId: TranslationProviderId,
): Promise<TranslationSettings> {
  return setExclusiveFallbackProvider(providerId);
}

export async function setExclusiveFallbackProvider(
  providerId: TranslationProviderId,
): Promise<TranslationSettings> {
  const settings = await getTranslationSettings();
  const nextFallback = createExclusiveFallbackTranslationSettings(
    settings.fallbackTranslation,
    providerId,
  );

  return updateTranslationSettings({
    fallbackTranslation: {
      selection: nextFallback.selection,
      providerConfigs: nextFallback.providerConfigs,
    },
  });
}

export async function setSelectedFallbackModel(model: string): Promise<TranslationSettings> {
  return updateTranslationSettings({
    fallbackTranslation: {
      selection: {
        selectedModel: normalizeProviderString(model),
      },
    },
  });
}

export async function setFallbackProviderConfig(
  providerId: TranslationProviderId,
  patch: Partial<TranslationProviderUserConfig>,
): Promise<TranslationSettings> {
  return updateTranslationSettings({
    fallbackTranslation: {
      providerConfigs: {
        [providerId]: patch,
      },
    },
  });
}

export async function setOllamaBaseUrl(ollamaBaseUrl: string): Promise<TranslationSettings> {
  const normalizedBaseUrl = normalizeProviderString(ollamaBaseUrl) ?? DEFAULT_OLLAMA_BASE_URL;
  return updateTranslationSettings({
    ollamaBaseUrl: normalizedBaseUrl,
    fallbackTranslation: {
      providerConfigs: {
        ollama: {
          baseUrl: normalizedBaseUrl,
        },
      },
    },
  });
}

export async function setOllamaAutoDetect(ollamaAutoDetect: boolean): Promise<TranslationSettings> {
  return updateTranslationSettings({
    ollamaAutoDetect,
  });
}

export async function setPreferredOllamaModel(
  preferredOllamaModel: string,
): Promise<TranslationSettings> {
  const normalizedModel = normalizeProviderString(preferredOllamaModel) ?? "";
  return updateTranslationSettings({
    preferredOllamaModel: normalizedModel,
    fallbackTranslation: {
      providerConfigs: {
        ollama: {
          model: normalizedModel,
        },
      },
    },
  });
}

export async function setWebllmEnabled(webllmEnabled: boolean): Promise<TranslationSettings> {
  return updateTranslationSettings({
    webllmEnabled,
    fallbackTranslation: {
      providerConfigs: {
        webllm: {
          enabled: webllmEnabled,
        },
      },
    },
  });
}

export async function setWebllmAutoWarmup(webllmAutoWarmup: boolean): Promise<TranslationSettings> {
  return updateTranslationSettings({
    webllmAutoWarmup,
    fallbackTranslation: {
      providerConfigs: {
        webllm: {
          loadPolicy: webllmAutoWarmup ? "eager" : "manual",
        },
      },
    },
  });
}

export async function setPreferredWebllmModel(
  preferredWebllmModel: string,
): Promise<TranslationSettings> {
  const normalizedModel = normalizeProviderString(preferredWebllmModel) ?? DEFAULT_WEBLLM_MODEL;
  return updateTranslationSettings({
    preferredWebllmModel: normalizedModel,
    fallbackTranslation: {
      providerConfigs: {
        webllm: {
          model: normalizedModel,
        },
      },
    },
  });
}

export async function setWasmNmtEnabled(wasmNmtEnabled: boolean): Promise<TranslationSettings> {
  return updateTranslationSettings({
    wasmNmtEnabled,
    fallbackTranslation: {
      providerConfigs: {
        "wasm-nmt": {
          enabled: wasmNmtEnabled,
        },
      },
    },
  });
}

export async function setWasmNmtAutoInitialize(
  wasmNmtAutoInitialize: boolean,
): Promise<TranslationSettings> {
  return updateTranslationSettings({
    wasmNmtAutoInitialize,
    fallbackTranslation: {
      providerConfigs: {
        "wasm-nmt": {
          loadPolicy: wasmNmtAutoInitialize ? "eager" : "on-select",
        },
      },
    },
  });
}

export async function setProviderEnabled(
  providerId: TranslationProviderId,
  enabled: boolean,
): Promise<TranslationSettings> {
  return setFallbackProviderConfig(providerId, {
    enabled,
  });
}

export async function setProviderTransport(
  providerId: TranslationProviderId,
  transport: TranslationTransport,
): Promise<TranslationSettings> {
  return setFallbackProviderConfig(providerId, {
    transport,
  });
}

export async function setProviderBaseUrl(
  providerId: TranslationProviderId,
  baseUrl: string,
): Promise<TranslationSettings> {
  const normalizedBaseUrl = normalizeProviderBaseUrl(providerId, baseUrl);
  return updateTranslationSettings({
    ...(providerId === "ollama"
      ? {
          ollamaBaseUrl: normalizedBaseUrl ?? DEFAULT_OLLAMA_BASE_URL,
        }
      : {}),
    fallbackTranslation: {
      providerConfigs: {
        [providerId]: {
          baseUrl: normalizedBaseUrl,
        },
      },
    },
  });
}

export async function setProviderContextWindow(
  providerId: TranslationProviderId,
  contextWindow: number | undefined,
): Promise<TranslationSettings> {
  return setFallbackProviderConfig(providerId, {
    contextWindow: normalizeContextWindow(contextWindow),
  });
}

export async function setProviderModel(
  providerId: TranslationProviderId,
  model: string,
): Promise<TranslationSettings> {
  const normalizedModel = normalizeProviderString(model);
  return updateTranslationSettings({
    ...(providerId === "ollama"
      ? {
          preferredOllamaModel: normalizedModel ?? "",
        }
      : providerId === "webllm"
        ? {
            preferredWebllmModel: normalizedModel ?? DEFAULT_WEBLLM_MODEL,
          }
        : {}),
    fallbackTranslation: {
      providerConfigs: {
        [providerId]: {
          model: normalizedModel,
        },
      },
    },
  });
}

export async function setFallbackProviderConfigField(
  providerId: TranslationProviderId,
  fieldKey: string,
  value: string | boolean | number,
): Promise<TranslationSettings> {
  switch (fieldKey) {
    case "enabled":
      return setProviderEnabled(providerId, Boolean(value));
    case "transport":
      return setProviderTransport(providerId, value as TranslationTransport);
    case "baseUrl":
      return setProviderBaseUrl(providerId, String(value));
    case "contextWindow":
      return setProviderContextWindow(providerId, Number(value));
    case "contextWindowEnabled":
      return setProviderContextWindow(providerId, value ? 8192 : undefined);
    case "model": {
      const normalizedModel = normalizeProviderString(String(value));
      return updateTranslationSettings({
        ...(providerId === "ollama"
          ? {
              preferredOllamaModel: normalizedModel ?? "",
            }
          : providerId === "webllm"
            ? {
                preferredWebllmModel: normalizedModel ?? DEFAULT_WEBLLM_MODEL,
              }
            : {}),
        fallbackTranslation: {
          selection: {
            selectedModel: normalizedModel,
          },
          providerConfigs: {
            [providerId]: {
              model: normalizedModel,
            },
          },
        },
      });
    }
    case "loadPolicy":
      return setFallbackProviderConfig(providerId, {
        loadPolicy: (String(value) || undefined) as TranslationProviderUserConfig["loadPolicy"],
      });
    case "prompt":
      return setFallbackProviderConfig(providerId, {
        prompt: normalizeProviderString(String(value)),
      });
    case "registryUrl":
      return setFallbackProviderConfig(providerId, {
        registryUrl: normalizeProviderString(String(value)),
      });
    case "apiKeyRef":
      return setFallbackProviderConfig(providerId, {
        apiKeyRef: normalizeProviderString(String(value)),
      });
    case "region":
      return setFallbackProviderConfig(providerId, {
        region: normalizeProviderString(String(value)),
      });
    default:
      return getTranslationSettings();
  }
}
