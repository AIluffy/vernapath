import { getFallbackProviderConfig } from "~/lib/domains/translation/selection";
import type { TranslationProviderId } from "~/lib/domains/translation/providers/base";
import {
  setExclusiveFallbackProvider,
  setFallbackTranslationMode,
  setProviderBaseUrl,
  setProviderEnabled,
  setProviderModel,
  setProviderTransport,
  setSelectedFallbackModel,
  updateSettings,
} from "~/lib/platform/storage/settings";
import type { RuntimeSummary } from "~/lib/support/observability/runtime-summary";
import type { AppSettingsSummary } from "./app-settings-types";
import { refreshAfter } from "./app-settings-action-refresh";
import { getAppSettingsSummary } from "./app-settings-summary-builder";

export async function saveFallbackTranslationModeValue(
  mode: "strict-selected-provider" | "auto-fallback",
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setFallbackTranslationMode(mode);
  });
}

export async function saveSelectedFallbackProviderValue(
  providerId: TranslationProviderId,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setExclusiveFallbackProvider(providerId);
  });
}

export async function saveSelectedFallbackModelValue(model: string): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setSelectedFallbackModel(model);
  });
}

export async function saveProviderEnabled(
  providerId: TranslationProviderId,
  enabled: boolean,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setProviderEnabled(providerId, enabled);
  });
}

export async function saveProviderTransport(
  providerId: TranslationProviderId,
  transport: RuntimeSummary["providers"][number]["transport"],
): Promise<AppSettingsSummary> {
  if (!transport) {
    return getAppSettingsSummary();
  }

  return refreshAfter(async () => {
    await setProviderTransport(providerId, transport);
  });
}

export async function saveProviderBaseUrl(
  providerId: TranslationProviderId,
  baseUrl: string,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setProviderBaseUrl(providerId, baseUrl);
  });
}

export async function saveProviderModel(
  providerId: TranslationProviderId,
  model: string,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setProviderModel(providerId, model);
  });
}

export async function saveSelectedFallbackProviderConfigFieldValue(
  providerId: TranslationProviderId,
  fieldKey: string,
  value: string | boolean,
): Promise<AppSettingsSummary> {
  switch (fieldKey) {
    case "enabled":
      return saveProviderEnabled(providerId, Boolean(value));
    case "transport":
      return saveProviderTransport(
        providerId,
        value as RuntimeSummary["providers"][number]["transport"],
      );
    case "baseUrl":
      return saveProviderBaseUrl(providerId, String(value));
    case "model":
      return saveSelectedFallbackModelValue(String(value));
    case "loadPolicy":
      return refreshAfter(async () => {
        await updateSettings({
          fallbackTranslation: {
            providerConfigs: {
              [providerId]: {
                loadPolicy: (String(value) || undefined) as ReturnType<
                  typeof getFallbackProviderConfig
                >["loadPolicy"],
              },
            },
          },
        });
      });
    case "registryUrl":
      return refreshAfter(async () => {
        await updateSettings({
          fallbackTranslation: {
            providerConfigs: {
              [providerId]: {
                registryUrl: String(value) || undefined,
              },
            },
          },
        });
      });
    case "apiKeyRef":
      return refreshAfter(async () => {
        await updateSettings({
          fallbackTranslation: {
            providerConfigs: {
              [providerId]: {
                apiKeyRef: String(value) || undefined,
              },
            },
          },
        });
      });
    case "region":
      return refreshAfter(async () => {
        await updateSettings({
          fallbackTranslation: {
            providerConfigs: {
              [providerId]: {
                region: String(value) || undefined,
              },
            },
          },
        });
      });
    default:
      return getAppSettingsSummary();
  }
}
