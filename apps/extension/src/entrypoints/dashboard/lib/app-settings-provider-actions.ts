import type { TranslationProviderId } from "~/lib/domains/translation/providers/base";
import {
  setExclusiveFallbackProvider,
  setFallbackProviderConfigField,
  setProviderBaseUrl,
  setProviderContextWindow,
  setProviderEnabled,
  setProviderModel,
  setProviderTransport,
  setSelectedFallbackModel,
} from "~/lib/domains/translation/settings-store";
import type { RuntimeSummary } from "~/lib/support/observability/runtime-summary";
import type { AppSettingsSummary } from "./app-settings-types";
import { refreshAfter } from "./app-settings-action-refresh";
import { getAppSettingsSummary } from "./app-settings-summary-builder";

type LocalServerProviderId = "ollama" | "lmstudio";

function isLocalServerProviderId(providerId: string): providerId is LocalServerProviderId {
  return providerId === "ollama" || providerId === "lmstudio";
}

function getLocalServerStartPrompt(providerId: LocalServerProviderId): string {
  if (providerId === "ollama") {
    return "Start Ollama local server and try again.";
  }

  return "Start LM Studio local server, enable the Local Server switch, then try again.";
}

function getLocalServerReachability(
  summary: AppSettingsSummary,
  providerId: LocalServerProviderId,
) {
  return providerId === "ollama" ? summary.ollama : summary.lmstudio;
}

export async function saveSelectedFallbackProviderValue(
  providerId: TranslationProviderId,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setExclusiveFallbackProvider(providerId);
  });
}

export async function connectLocalServerProvider(
  providerId: TranslationProviderId,
): Promise<AppSettingsSummary> {
  if (!isLocalServerProviderId(providerId)) {
    throw new Error(`${providerId} does not use a local server connection.`);
  }

  const summary = await getAppSettingsSummary();
  const reachability = getLocalServerReachability(summary, providerId);
  if (reachability.reachable) {
    return summary;
  }

  throw new Error(`${reachability.message} ${getLocalServerStartPrompt(providerId)}`);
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
  value: string | boolean | number,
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
    case "contextWindow":
      return refreshAfter(async () => {
        await setProviderContextWindow(providerId, Number(value));
      });
    case "contextWindowEnabled":
      return refreshAfter(async () => {
        await setProviderContextWindow(providerId, value ? 8192 : undefined);
      });
    case "model":
      return refreshAfter(async () => {
        await setFallbackProviderConfigField(providerId, fieldKey, value);
      });
    case "loadPolicy":
    case "registryUrl":
    case "apiKeyRef":
    case "region":
      return refreshAfter(async () => {
        await setFallbackProviderConfigField(providerId, fieldKey, value);
      });
    default:
      return getAppSettingsSummary();
  }
}
