import { refreshAiCatalog } from "~/lib/domains/ai/catalog";
import { clearAiProviderCredentials, setAiProviderCredentials } from "~/lib/domains/ai/credentials";
import { refreshAiGatewayProviderHealth } from "~/lib/domains/ai/gateway";
import type { OpenAiCompatibleProviderConfig } from "~/lib/domains/ai/types";
import {
  getSettings,
  removeAiCustomProvider,
  setAiCatalogMaxAgeHours,
  setAiCustomProvider,
  setAiDisabledProviders,
  setAiEnabledProviders,
  setAiProviderOverride,
  setAiRetryCount,
  setAiSmallModel,
  setAiTimeout,
} from "~/lib/platform/storage/settings";
import type { AppSettingsSummary } from "./app-settings-types";
import { dedupeStrings, parseDelimitedProviderIds } from "./app-settings-parsers";
import { refreshAfter } from "./app-settings-action-refresh";

export async function saveAiSmallModelValue(
  smallModel: string | undefined,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setAiSmallModel(smallModel?.trim() || undefined);
  });
}

export async function saveAiEnabledProvidersValue(
  enabledProviders: string[] | string,
): Promise<AppSettingsSummary> {
  const nextEnabledProviders = Array.isArray(enabledProviders)
    ? enabledProviders
    : parseDelimitedProviderIds(enabledProviders);

  return refreshAfter(async () => {
    await setAiEnabledProviders(nextEnabledProviders);
  });
}

export async function saveAiDisabledProvidersValue(
  disabledProviders: string[] | string,
): Promise<AppSettingsSummary> {
  const nextDisabledProviders = Array.isArray(disabledProviders)
    ? disabledProviders
    : parseDelimitedProviderIds(disabledProviders);

  return refreshAfter(async () => {
    await setAiDisabledProviders(nextDisabledProviders);
  });
}

export async function saveAiRetryCountValue(retryCount: number): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setAiRetryCount(retryCount);
  });
}

export async function saveAiTimeoutValue(timeoutMs: number | false): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setAiTimeout(timeoutMs);
  });
}

export async function saveAiCatalogMaxAgeHoursValue(
  catalogMaxAgeHours: number,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setAiCatalogMaxAgeHours(catalogMaxAgeHours);
  });
}

export async function saveAiProviderEnabledValue(
  providerId: string,
  enabled: boolean,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    const settings = await getSettings();
    const enabledProviders = enabled
      ? settings.ai.enabledProviders.length > 0
        ? dedupeStrings([...settings.ai.enabledProviders, providerId])
        : settings.ai.enabledProviders
      : settings.ai.enabledProviders.filter((value) => value !== providerId);
    const disabledProviders = enabled
      ? settings.ai.disabledProviders.filter((value) => value !== providerId)
      : dedupeStrings([...settings.ai.disabledProviders, providerId]);

    await setAiEnabledProviders(enabledProviders);
    await setAiDisabledProviders(disabledProviders);
  });
}

export async function saveAiProviderBaseUrlValue(
  providerId: string,
  baseUrl: string,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    const settings = await getSettings();
    const currentOverride = settings.ai.providerOverrides[providerId];
    await setAiProviderOverride(providerId, {
      ...currentOverride,
      options: {
        ...currentOverride?.options,
        baseUrl: baseUrl.trim() || undefined,
      },
    });
  });
}

export async function saveAiProviderDefaultModelValue(
  providerId: string,
  modelRefOrId: string,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    const settings = await getSettings();
    const currentOverride = settings.ai.providerOverrides[providerId];
    const normalizedModelId = modelRefOrId.includes("/")
      ? modelRefOrId.slice(modelRefOrId.indexOf("/") + 1)
      : modelRefOrId.trim();

    await setAiProviderOverride(providerId, {
      ...currentOverride,
      defaultModel: normalizedModelId || undefined,
    });
  });
}

export async function saveAiProviderApiKeyValue(
  providerId: string,
  apiKey: string,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    if (apiKey.trim()) {
      await setAiProviderCredentials(providerId, {
        apiKey: apiKey.trim(),
      });
      return;
    }

    await clearAiProviderCredentials(providerId);
  });
}

export async function clearAiProviderApiKeyAction(providerId: string): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await clearAiProviderCredentials(providerId);
  });
}

export async function refreshAiCatalogAction(): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    const settings = await getSettings();
    await refreshAiCatalog(settings.ai);
  });
}

export async function refreshAiProviderHealthAction(
  providerId: string,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await refreshAiGatewayProviderHealth(providerId);
  });
}

export async function saveAiCustomProviderValue(
  config: OpenAiCompatibleProviderConfig,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setAiCustomProvider(config);
  });
}

export async function removeAiCustomProviderAction(
  providerId: string,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await removeAiCustomProvider(providerId);
    await clearAiProviderCredentials(providerId);
  });
}
