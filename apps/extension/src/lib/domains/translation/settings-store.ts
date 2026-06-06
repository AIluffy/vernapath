import {
  getSettingsDocument,
  updateSettingsDocument,
  type SettingsDocument,
} from "~/lib/domains/settings/document-store";
import { normalizeProviderString } from "~/lib/domains/settings/index";
import {
  createActiveTranslationProviderSettings,
  DEFAULT_TRANSLATION_PROVIDER_SETTINGS,
  getExecutableTranslationProviderIds,
  getTranslationProviderConfig,
  normalizeTranslationProviderSettings,
  type TranslationProviderSettings,
  type TranslationProviderUserConfig,
} from "~/lib/domains/translation/selection";
import {
  type TranslationProviderId,
  type TranslationTransport,
} from "~/lib/domains/translation-runtime/index.js";
import { isTranslationProviderConfigFieldKey } from "./provider-config-fields";

export type ProviderSettingsEntry = TranslationProviderUserConfig;

export interface TranslationSettings {
  translationProvider: TranslationProviderSettings;
}

export const DEFAULT_TRANSLATION_SETTINGS: TranslationSettings = {
  translationProvider: DEFAULT_TRANSLATION_PROVIDER_SETTINGS,
};

export type LegacyTranslationSettings = Partial<TranslationSettings> & {
  fallbackTranslation?: TranslationProviderSettings;
};

type TranslationProviderPatch = Omit<
  Partial<TranslationProviderSettings>,
  "selection" | "providerConfigs"
> & {
  selection?: Partial<TranslationProviderSettings["selection"]>;
  providerConfigs?: Partial<Record<string, Partial<TranslationProviderUserConfig>>>;
};

function mergeTranslationProviderPatch(
  current: TranslationProviderSettings,
  patch: TranslationProviderPatch | undefined,
): TranslationProviderSettings {
  if (!patch) {
    return current;
  }

  return normalizeTranslationProviderSettings({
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
        ) as TranslationProviderSettings["providerConfigs"])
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
    fallbackTranslation: _fallbackTranslation,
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

export function sanitizeTranslationSettingsDocument(document: SettingsDocument): SettingsDocument {
  return {
    ...removeLegacyTranslationSettingsFields(document),
    ...normalizeTranslationSettings(document as LegacyTranslationSettings),
  };
}

export function normalizeTranslationSettings(
  storedSettings: LegacyTranslationSettings | undefined,
): TranslationSettings {
  const translationProvider =
    storedSettings?.translationProvider ?? storedSettings?.fallbackTranslation;

  return {
    translationProvider: normalizeTranslationProviderSettings(translationProvider),
  };
}

export async function getTranslationSettings(): Promise<TranslationSettings> {
  return normalizeTranslationSettings(await getSettingsDocument());
}

async function updateTranslationSettings(patch: {
  translationProvider?: TranslationProviderPatch;
}): Promise<TranslationSettings> {
  return updateSettingsDocument((document) => {
    const currentSettings = normalizeTranslationSettings(document);
    const nextSettings = normalizeTranslationSettings({
      ...currentSettings,
      ...patch,
      translationProvider: mergeTranslationProviderPatch(
        currentSettings.translationProvider,
        patch.translationProvider,
      ),
    });

    return {
      settings: {
        ...sanitizeTranslationSettingsDocument(document),
        ...nextSettings,
      },
      result: nextSettings,
    };
  });
}

export function getProviderSettingsEntry(
  settings: Pick<TranslationSettings, "translationProvider">,
  providerId: TranslationProviderId,
): ProviderSettingsEntry {
  return getTranslationProviderConfig(settings.translationProvider, providerId);
}

export function getActiveTranslationProviderExecutionIds(
  settings: Pick<TranslationSettings, "translationProvider">,
): TranslationProviderId[] {
  return getExecutableTranslationProviderIds(settings.translationProvider);
}

export function getActiveTranslationProviderId(
  settings: Pick<TranslationSettings, "translationProvider">,
): TranslationProviderId {
  return settings.translationProvider.selection.activeProviderId;
}

export async function setActiveTranslationProvider(
  providerId: TranslationProviderId,
): Promise<TranslationSettings> {
  const settings = await getTranslationSettings();
  const nextTranslationProvider = createActiveTranslationProviderSettings(
    settings.translationProvider,
    providerId,
  );

  return updateTranslationSettings({
    translationProvider: {
      selection: nextTranslationProvider.selection,
      providerConfigs: nextTranslationProvider.providerConfigs,
    },
  });
}

export async function setActiveTranslationProviderModel(
  model: string,
): Promise<TranslationSettings> {
  return updateTranslationSettings({
    translationProvider: {
      selection: {
        selectedModel: normalizeProviderString(model),
      },
    },
  });
}

export async function setTranslationProviderConfig(
  providerId: TranslationProviderId,
  patch: Partial<TranslationProviderUserConfig>,
): Promise<TranslationSettings> {
  return updateTranslationSettings({
    translationProvider: {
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
  return setTranslationProviderConfig(providerId, {
    enabled,
  });
}

export async function setProviderTransport(
  providerId: TranslationProviderId,
  transport: TranslationTransport,
): Promise<TranslationSettings> {
  return setTranslationProviderConfig(providerId, {
    transport,
  });
}

export async function setProviderBaseUrl(
  providerId: TranslationProviderId,
  baseUrl: string,
): Promise<TranslationSettings> {
  const normalizedBaseUrl = normalizeProviderBaseUrl(providerId, baseUrl);
  return updateTranslationSettings({
    translationProvider: {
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
  return setTranslationProviderConfig(providerId, {
    contextWindow: normalizeContextWindow(contextWindow),
  });
}

export async function setProviderModel(
  providerId: TranslationProviderId,
  model: string,
): Promise<TranslationSettings> {
  const normalizedModel = normalizeProviderString(model);
  return updateTranslationSettings({
    translationProvider: {
      providerConfigs: {
        [providerId]: {
          model: normalizedModel,
        },
      },
    },
  });
}

export async function setTranslationProviderConfigField(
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
        translationProvider: {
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
      return setTranslationProviderConfig(providerId, {
        loadPolicy: (String(value) || undefined) as TranslationProviderUserConfig["loadPolicy"],
      });
    case "prompt":
      return setTranslationProviderConfig(providerId, {
        prompt: normalizeProviderString(String(value)),
      });
    case "registryUrl":
      return setTranslationProviderConfig(providerId, {
        registryUrl: normalizeProviderString(String(value)),
      });
    case "apiKeyRef":
      return setTranslationProviderConfig(providerId, {
        apiKeyRef: normalizeProviderString(String(value)),
      });
    case "region":
      return setTranslationProviderConfig(providerId, {
        region: normalizeProviderString(String(value)),
      });
    default:
      return getTranslationSettings();
  }
}

export const getFallbackTranslationProviderIds = getActiveTranslationProviderExecutionIds;
export const getSelectedFallbackProviderId = getActiveTranslationProviderId;
export const setSelectedFallbackProvider = setActiveTranslationProvider;
export const setExclusiveFallbackProvider = setActiveTranslationProvider;
export const setSelectedFallbackModel = setActiveTranslationProviderModel;
export const setFallbackProviderConfig = setTranslationProviderConfig;
export const setFallbackProviderConfigField = setTranslationProviderConfigField;
