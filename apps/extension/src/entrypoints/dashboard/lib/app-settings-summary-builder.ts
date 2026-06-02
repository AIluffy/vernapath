import {
  getAiCatalogSnapshot,
  listAiCatalogModels,
  listAiCatalogProviders,
} from "~/lib/domains/ai/catalog";
import { getAiCredentialStore, getMaskedAiCredentialState } from "~/lib/domains/ai/credentials";
import { getAiHealthStore } from "~/lib/domains/ai/health";
import type { AiCatalogProvider } from "~/lib/domains/ai/types";
import { DEFAULT_OLLAMA_BASE_URL } from "~/lib/domains/ai/providers/ollama";
import { resolveRuntimePolicy } from "~/lib/support/runtime-policy";
import { inferTranslationProviderDefinition } from "~/lib/domains/translation/provider-definitions";
import type { TranslationProviderConfigField } from "~/lib/domains/translation/provider-config-schema";
import { getRegisteredTranslationProviders } from "~/lib/domains/translation/providers/base";
import { getFallbackProviderConfig } from "~/lib/domains/translation/selection";
import { getProviderSettingsEntry } from "~/lib/domains/translation/settings-store";
import {
  getAppSettingsSnapshot,
  type AppSettingsSnapshot,
} from "~/lib/support/app-settings-snapshot";
import { buildDiagnosticsSummary } from "~/lib/support/diagnostics/diagnostics-contract";
import {
  getRuntimeSummary,
  type ProviderSummary,
  type RuntimeSummary,
} from "~/lib/support/observability/runtime-summary";
import {
  type AppSettingsAiModelOption,
  type AppSettingsAiProviderSummary,
  type AppSettingsAiSummary,
  type AppSettingsSummary,
} from "./app-settings-types";
import { dedupeStrings, parseOllamaBaseUrl } from "./app-settings-parsers";
import {
  clearLocalServerInspectionCache,
  getCachedLmStudioEndpointInspection,
  getCachedOllamaEndpointInspection,
  getLocalServerInspectionCacheTtlMs,
} from "./app-settings-local-server-inspections";

export { clearLocalServerInspectionCache };

function resolveAiProviderBaseUrl(
  settings: AppSettingsSnapshot,
  provider: AiCatalogProvider,
): string | undefined {
  const providerOverride = settings.ai.providerOverrides[provider.id];
  const customProvider = settings.ai.customProviders[provider.id];

  return (
    providerOverride?.options?.baseUrl ??
    customProvider?.options?.baseUrl ??
    customProvider?.baseUrl ??
    providerOverride?.apiUrl ??
    provider.apiUrl
  );
}

function isAiProviderEnabled(settings: AppSettingsSnapshot, providerId: string): boolean {
  if (settings.ai.disabledProviders.includes(providerId)) {
    return false;
  }

  if (settings.ai.enabledProviders.length === 0) {
    return true;
  }

  return settings.ai.enabledProviders.includes(providerId);
}

function createSyntheticAiModelOption(
  provider: AiCatalogProvider,
  modelId: string,
  settings: AppSettingsSnapshot,
): AppSettingsAiModelOption {
  const customProvider = settings.ai.customProviders[provider.id];
  const providerOverride = settings.ai.providerOverrides[provider.id];
  const disabled = Boolean(
    customProvider?.models?.[modelId]?.disabled ||
    providerOverride?.modelOptions?.[modelId]?.disabled,
  );

  return {
    value: provider.models[modelId]?.modelRef ?? `${provider.id}/${modelId}`,
    label: `${provider.label} / ${provider.models[modelId]?.name ?? modelId}`,
    providerId: provider.id,
    providerLabel: provider.label,
    disabled,
    catalogSource: provider.models[modelId]?.catalogSource ?? provider.catalogSource,
  };
}

function buildAiSummary(input: {
  settings: AppSettingsSnapshot;
  catalogProviders: AiCatalogProvider[];
  modelOptions: AppSettingsAiModelOption[];
  credentialStore: Awaited<ReturnType<typeof getAiCredentialStore>>;
  healthStore: Awaited<ReturnType<typeof getAiHealthStore>>;
  catalogSource: "network" | "cache" | "fallback";
  catalogUpdatedAt: string;
}): AppSettingsAiSummary {
  const providers = input.catalogProviders.map((provider) => {
    const health = input.healthStore.providers[provider.id];
    const customProvider = input.settings.ai.customProviders[provider.id];
    const availableModels = dedupeStrings([
      ...(health?.availableModels ?? []),
      ...Object.keys(provider.models),
    ]).sort((left, right) => left.localeCompare(right));
    const models = availableModels
      .map((modelId) => createSyntheticAiModelOption(provider, modelId, input.settings))
      .sort((left, right) => left.label.localeCompare(right.label));

    return {
      id: provider.id,
      label: provider.label,
      transport: provider.transport,
      catalogSource: provider.catalogSource,
      logoUrl: provider.logoUrl,
      apiUrl: provider.apiUrl,
      baseUrl: resolveAiProviderBaseUrl(input.settings, provider),
      resolvedBaseUrl: health?.resolvedBaseUrl,
      defaultModel: input.settings.ai.providerOverrides[provider.id]?.defaultModel
        ? `${provider.id}/${input.settings.ai.providerOverrides[provider.id]?.defaultModel}`
        : provider.defaultModel,
      enabled: isAiProviderEnabled(input.settings, provider.id),
      explicitlyDisabled: input.settings.ai.disabledProviders.includes(provider.id),
      selectedAsSmall: input.settings.ai.smallModel?.startsWith(`${provider.id}/`) ?? false,
      isCustom: Boolean(customProvider),
      preset: customProvider?.preset,
      availableModels,
      models,
      credential: getMaskedAiCredentialState(input.credentialStore.providers[provider.id] ?? null),
      healthStatus:
        health?.status ??
        (input.settings.ai.disabledProviders.includes(provider.id) ? "disabled" : "checking"),
      healthCheckedAt: health?.checkedAt,
      healthLatencyMs: health?.latencyMs,
      healthError: health?.error,
    } satisfies AppSettingsAiProviderSummary;
  });

  return {
    smallModel: input.settings.ai.smallModel,
    enabledProviders: input.settings.ai.enabledProviders,
    disabledProviders: input.settings.ai.disabledProviders,
    retryCount: input.settings.ai.retryCount,
    timeoutMs: input.settings.ai.timeoutMs,
    catalogMaxAgeHours: input.settings.ai.catalogMaxAgeHours,
    catalog: {
      source: input.catalogSource,
      updatedAt: input.catalogUpdatedAt,
      providerCount: input.catalogProviders.length,
      modelCount: input.modelOptions.length,
    },
    modelOptions: input.modelOptions,
    providers,
  };
}

function createDiagnostics(summary: RuntimeSummary): AppSettingsSummary["diagnostics"] {
  return buildDiagnosticsSummary({
    recentErrors: summary.recentLogs,
    providers: summary.providers,
    latestRoute: summary.latestRoute,
    runtimeMode: summary.runtimeMode,
    startupMode: summary.startupMode,
    browserFamily: summary.browserTarget.family,
    currentPageUrl: summary.currentPageSummary.url,
    permissionStatus: summary.permissionSummary.blockedReason ?? "Ready",
    cacheStats: {
      capabilityEntries: summary.cacheSummary.capability.entries,
      recipeEntries: summary.cacheSummary.recipe.entries,
      translationEntries: summary.cacheSummary.translation.entries,
    },
  });
}

function getConfigFieldValue(
  fieldKey: TranslationProviderConfigField["key"],
  providerConfig: ReturnType<typeof getFallbackProviderConfig>,
): string | boolean | number {
  switch (fieldKey) {
    case "enabled":
      return providerConfig.enabled ?? false;
    case "transport":
      return providerConfig.transport ?? "";
    case "baseUrl":
      return providerConfig.baseUrl ?? "";
    case "model":
      return providerConfig.model ?? "";
    case "prompt":
      return providerConfig.prompt ?? "";
    case "contextWindow":
      return providerConfig.contextWindow ?? "";
    case "loadPolicy":
      return providerConfig.loadPolicy ?? "";
    case "registryUrl":
      return providerConfig.registryUrl ?? "";
    case "apiKeyRef":
      return providerConfig.apiKeyRef ?? "";
    case "region":
      return providerConfig.region ?? "";
    default:
      return "";
  }
}

function buildFallbackProviderDefinition(
  settings: AppSettingsSnapshot,
  providers: ProviderSummary[],
): AppSettingsSummary["fallbackProviderDefinition"] {
  const selectedProviderId = settings.fallbackTranslation.selection.selectedProviderId;
  const provider = getRegisteredTranslationProviders().find(
    (candidate) => candidate.id === selectedProviderId,
  );
  const providerSummary = providers.find((candidate) => candidate.id === selectedProviderId);
  if (!provider || !providerSummary) {
    return null;
  }

  const definition = inferTranslationProviderDefinition(provider);

  return {
    id: selectedProviderId,
    name: providerSummary.name,
    role: providerSummary.role,
    description: providerSummary.description,
    providerClass: providerSummary.providerClass,
    badges: providerSummary.badges,
    configSchema: definition.configSchema ?? [],
  };
}

function buildFallbackProviderConfigFields(
  settings: AppSettingsSnapshot,
  ollamaModelOptions: string[],
  lmstudioModelOptions: string[],
): AppSettingsSummary["fallbackProviderConfigFields"] {
  const selectedProviderId = settings.fallbackTranslation.selection.selectedProviderId;
  const provider = getRegisteredTranslationProviders().find(
    (candidate) => candidate.id === selectedProviderId,
  );
  if (!provider) {
    return [];
  }

  const definition = inferTranslationProviderDefinition(provider);
  const providerConfig = getFallbackProviderConfig(
    settings.fallbackTranslation,
    selectedProviderId,
  );

  return (definition.configSchema ?? []).map((field) => ({
    ...field,
    value: getConfigFieldValue(field.key, providerConfig),
    suggestions:
      field.key === "model"
        ? selectedProviderId === "ollama"
          ? ollamaModelOptions
          : selectedProviderId === "lmstudio"
            ? lmstudioModelOptions
            : undefined
        : undefined,
  }));
}

export async function getAppSettingsSummary(): Promise<AppSettingsSummary> {
  const settings = await getAppSettingsSnapshot();
  const policy = resolveRuntimePolicy(settings);
  const runtime = await getRuntimeSummary();
  const [catalog, credentialStore, healthStore] = await Promise.all([
    getAiCatalogSnapshot(settings.ai),
    getAiCredentialStore(),
    getAiHealthStore(),
  ]);
  const ollamaSettings = getProviderSettingsEntry(settings, "ollama");
  const ollamaBaseUrl = ollamaSettings.baseUrl ?? DEFAULT_OLLAMA_BASE_URL;
  const lmstudioSettings = getProviderSettingsEntry(settings, "lmstudio");
  const localServerInspectionCacheTtlMs = getLocalServerInspectionCacheTtlMs(
    settings.ollamaHealthCheckIntervalMinutes,
  );
  const [ollamaInspection, lmstudioInspection] = await Promise.all([
    getCachedOllamaEndpointInspection(ollamaBaseUrl, {
      cacheTtlMs: localServerInspectionCacheTtlMs,
    }),
    getCachedLmStudioEndpointInspection(lmstudioSettings.baseUrl, {
      cacheTtlMs: localServerInspectionCacheTtlMs,
    }),
  ]);
  const parsedBaseUrl = parseOllamaBaseUrl(ollamaBaseUrl);
  const providers = runtime.providers;
  const catalogProviders = listAiCatalogProviders(catalog);
  const modelOptions = listAiCatalogModels(catalog)
    .map((model) => {
      const provider = catalog.providers[model.providerId];
      if (!provider) {
        return null;
      }

      return createSyntheticAiModelOption(provider, model.id, settings);
    })
    .filter((model): model is AppSettingsAiModelOption => Boolean(model));
  const fallbackProviderDefinition = buildFallbackProviderDefinition(settings, providers);
  const fallbackProviderConfigFields = buildFallbackProviderConfigFields(
    settings,
    ollamaInspection.models,
    lmstudioInspection.models,
  );

  return {
    settings,
    runtime,
    providers,
    fallbackProviderDefinition,
    fallbackProviderConfigFields,
    ai: buildAiSummary({
      settings,
      catalogProviders,
      modelOptions,
      credentialStore,
      healthStore,
      catalogSource: catalog.source,
      catalogUpdatedAt: catalog.updatedAt,
    }),
    ollama: {
      baseUrl: parsedBaseUrl.baseUrl,
      port: parsedBaseUrl.port,
      autoDetect: policy.providerRuntime.ollama.autoDetect,
      reachable: ollamaInspection.available,
      modelOptions: ollamaInspection.models,
      downloadedModels: ollamaInspection.downloadedModels,
      runningModels: ollamaInspection.runningModels,
      selectedModel: ollamaSettings.model || "",
      detectedModel: ollamaInspection.detectedModel,
      message: ollamaInspection.message,
    },
    lmstudio: {
      baseUrl: lmstudioInspection.baseUrl,
      reachable: lmstudioInspection.available,
      modelOptions: lmstudioInspection.models,
      selectedModel: lmstudioSettings.model || lmstudioInspection.detectedModel || "",
      detectedModel: lmstudioInspection.detectedModel,
      message: lmstudioInspection.message,
    },
    webllmCachedModels: runtime.webllmCachedModels,
    diagnostics: createDiagnostics(runtime),
  };
}
