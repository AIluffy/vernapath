import {
  getSettingsDocument,
  updateSettingsDocument,
  type SettingsDocument,
} from "~/lib/domains/settings/document-store";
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
  type TranslationProviderId,
  type TranslationTransport,
} from "~/lib/domains/translation-runtime/index.js";
import { isTranslationProviderConfigFieldKey } from "./provider-config-fields";

export type ProviderSettingsEntry = TranslationProviderUserConfig;

export interface TranslationSettings {
  fallbackTranslation: FallbackTranslationSettings;
}

export const DEFAULT_TRANSLATION_SETTINGS: TranslationSettings = {
  fallbackTranslation: DEFAULT_FALLBACK_TRANSLATION_SETTINGS,
};

type FallbackTranslationPatch = Omit<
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

function removeLegacyTranslationSettingsFields(document: SettingsDocument): SettingsDocument {
  const {
    ollamaBaseUrl: _ollamaBaseUrl,
    preferredOllamaModel: _preferredOllamaModel,
    ollamaAutoDetect: _ollamaAutoDetect,
    webllmEnabled: _webllmEnabled,
    webllmAutoWarmup: _webllmAutoWarmup,
    preferredWebllmModel: _preferredWebllmModel,
    wasmNmtEnabled: _wasmNmtEnabled,
    wasmNmtAutoInitialize: _wasmNmtAutoInitialize,
    ...nextDocument
  } = document;

  return nextDocument;
}

export function normalizeTranslationSettings(
  storedSettings: Partial<TranslationSettings> | undefined,
): TranslationSettings {
  return {
    fallbackTranslation: normalizeFallbackTranslationSettings(storedSettings?.fallbackTranslation),
  };
}

export async function getTranslationSettings(): Promise<TranslationSettings> {
  return normalizeTranslationSettings(await getSettingsDocument());
}

async function updateTranslationSettings(patch: {
  fallbackTranslation?: FallbackTranslationPatch;
}): Promise<TranslationSettings> {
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
        ...removeLegacyTranslationSettingsFields(document),
        ...nextSettings,
      },
      result: nextSettings,
    };
  });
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
  if (!isTranslationProviderConfigFieldKey(fieldKey)) {
    return getTranslationSettings();
  }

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
