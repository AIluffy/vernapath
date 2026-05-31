import { refreshAiCatalog } from "~/lib/domains/ai/catalog";
import {
  clearAiProviderCredentials,
  getAiProviderCredentials,
  setAiProviderCredentials,
} from "~/lib/domains/ai/credentials";
import { refreshAiGatewayProviderHealth } from "~/lib/domains/ai/gateway";
import {
  completeOpenAiDeviceAuthorization,
  connectOpenAiOAuthWithPopup,
  OPENAI_OAUTH_PROVIDER_ID,
  requestOpenAiDeviceAuthorization,
  type OpenAiOAuthDeviceAuthorization,
} from "~/lib/domains/ai/openai-oauth";
import type {
  AiProviderCredentialEntry,
  OpenAiCompatibleProviderConfig,
} from "~/lib/domains/ai/types";
import {
  getAiSettings,
  removeAiCustomProvider,
  setAiCatalogMaxAgeHours,
  setAiCustomProvider,
  setAiDisabledProviders,
  setAiEnabledProviders,
  setAiProviderOverride,
  setAiRetryCount,
  setAiSmallModel,
  setAiTimeout,
} from "~/lib/domains/ai/settings-store";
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
    const settings = await getAiSettings();
    const enabledProviders = enabled
      ? settings.enabledProviders.length > 0
        ? dedupeStrings([...settings.enabledProviders, providerId])
        : settings.enabledProviders
      : settings.enabledProviders.filter((value) => value !== providerId);
    const disabledProviders = enabled
      ? settings.disabledProviders.filter((value) => value !== providerId)
      : dedupeStrings([...settings.disabledProviders, providerId]);

    await setAiEnabledProviders(enabledProviders);
    await setAiDisabledProviders(disabledProviders);
  });
}

export async function saveAiProviderBaseUrlValue(
  providerId: string,
  baseUrl: string,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    const settings = await getAiSettings();
    const currentOverride = settings.providerOverrides[providerId];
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
    const settings = await getAiSettings();
    const currentOverride = settings.providerOverrides[providerId];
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
    await saveAiProviderApiKeyCredential(providerId, apiKey, {
      preferApiKey: true,
    });
  });
}

export async function connectAiProviderApiKeyValue(
  providerId: string,
  apiKey: string,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    const saved = await saveAiProviderApiKeyCredential(providerId, apiKey, {
      preferApiKey: true,
    });
    if (saved) {
      await refreshAiGatewayProviderHealth(providerId);
    }
  });
}

export async function clearAiProviderApiKeyAction(providerId: string): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await clearAiProviderCredentials(providerId);
  });
}

async function saveAiProviderApiKeyCredential(
  providerId: string,
  apiKey: string,
  options: { preferApiKey: boolean },
): Promise<boolean> {
  const normalizedApiKey = apiKey.trim();
  const current = await getAiProviderCredentials(providerId);
  const nextCredential: AiProviderCredentialEntry = {
    ...current,
    apiKey: normalizedApiKey || undefined,
    authMode: normalizedApiKey && options.preferApiKey ? "api-key" : current?.authMode,
  };

  if (normalizedApiKey) {
    await setAiProviderCredentials(providerId, nextCredential);
    return true;
  }

  if (current?.oauth || current?.headers) {
    await setAiProviderCredentials(providerId, {
      ...nextCredential,
      authMode: current.oauth ? "oauth" : undefined,
    });
    return false;
  }

  await clearAiProviderCredentials(providerId);
  return false;
}

export async function connectOpenAiOAuthValue(): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await connectOpenAiOAuthWithPopup();
    await refreshAiGatewayProviderHealth(OPENAI_OAUTH_PROVIDER_ID);
  });
}

export async function requestOpenAiOAuthDeviceCodeAction(): Promise<OpenAiOAuthDeviceAuthorization> {
  return requestOpenAiDeviceAuthorization();
}

export async function connectOpenAiOAuthDeviceCodeValue(
  authorization: OpenAiOAuthDeviceAuthorization,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await completeOpenAiDeviceAuthorization(authorization);
    await refreshAiGatewayProviderHealth(OPENAI_OAUTH_PROVIDER_ID);
  });
}

export async function disconnectAiProviderAction(providerId: string): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    const current = await getAiProviderCredentials(providerId);
    if (providerId !== OPENAI_OAUTH_PROVIDER_ID) {
      await clearAiProviderCredentials(providerId);
      return;
    }

    if (current?.authMode === "oauth" && current.oauth) {
      await setAiProviderCredentials(providerId, {
        apiKey: current.apiKey,
        headers: current.headers,
        authMode: current.apiKey ? "api-key" : undefined,
      });
      return;
    }

    if (current?.authMode === "api-key" && current.apiKey) {
      await setAiProviderCredentials(providerId, {
        headers: current.headers,
        oauth: current.oauth,
        authMode: current.oauth ? "oauth" : undefined,
      });
      return;
    }

    await clearAiProviderCredentials(providerId);
  });
}

export async function refreshAiCatalogAction(): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await refreshAiCatalog(await getAiSettings());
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
