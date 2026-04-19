import { inspectOllamaEndpoint, DEFAULT_OLLAMA_BASE_URL } from "~/lib/domains/ai/providers/ollama";
import {
  getAiCatalogSnapshot,
  listAiCatalogModels,
  listAiCatalogProviders,
  refreshAiCatalog,
} from "~/lib/domains/ai/catalog";
import {
  clearAiProviderCredentials,
  getAiCredentialStore,
  getMaskedAiCredentialState,
  setAiProviderCredentials,
} from "~/lib/domains/ai/credentials";
import { refreshAiGatewayProviderHealth } from "~/lib/domains/ai/gateway";
import { getAiHealthStore } from "~/lib/domains/ai/health";
import {
  buildDiagnosticsSummary,
  type DashboardDiagnosticsSummary,
} from "~/lib/support/diagnostics/diagnostics-contract";
import {
  getRuntimeSummary,
  clearWasmNmtCaches,
  initializeWasmNmt,
  initializeWebLlm,
  retryWasmNmt,
  retryWebLlm,
  runResetAllSettings,
  runResetCapabilityCache,
  runResetProviderStates,
  runResetRecipeCache,
  runResetTranslationCache,
  savePreferredWebllmModel,
  warmupWebLlm,
  type ProviderSummary,
  type RuntimeSummary,
} from "~/lib/support/observability/runtime-summary";
import { openCurrentPageLanguageSwitcherHint } from "~/lib/support/observability/runtime-summary";
import { clearRuntimeModeOverride, type RuntimeMode } from "~/lib/platform/runtime/mode-manager";
import { getStrategyOption, type OnboardingStrategyId } from "./onboarding";
import {
  getProviderSettingsEntry,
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
  setAutoFallback,
  setAutoSwitchToDefaultLanguage,
  setAutoVerify,
  setCacheEnabled,
  setDebug,
  setDefaultMode,
  setDefaultPageBehavior,
  setDefaultTargetLanguage,
  setDetectionStrictness,
  setDiagnosticsEnabled,
  setFallbackTranslationMode,
  setLlmRecipeAssistEnabled,
  setLocaleNormalizationStrategy,
  setMaxCacheEntries,
  setMaxRecentLogs,
  setMaxRetry,
  setMinConfidenceForSkippingLlm,
  setNativeFirst,
  setOllamaAutoDetect,
  setOllamaBaseUrl,
  setOllamaHealthCheckIntervalMinutes,
  setPerformanceTracingEnabled,
  setProviderBaseUrl,
  setProviderEnabled,
  setProviderModel,
  setPreferredOllamaModel,
  setProviderTransport,
  setQualityStrategy,
  setRecipeCacheEnabled,
  setRecipeCacheTtlHours,
  setShowFloatingSwitcher,
  setSourceLanguage,
  setStartupMode,
  setSelectedFallbackModel,
  setSelectedFallbackProvider,
  setThemePreference,
  setTranslationCacheEnabled,
  setWasmNmtAutoInitialize,
  setWasmNmtEnabled,
  setWebllmAutoWarmup,
  updateSettings,
  type DefaultMode,
  type DefaultPageBehavior,
  type DetectionStrictness,
  type ExtensionSettings,
  type LocaleNormalizationStrategy,
  type QualityStrategy,
  type StartupMode,
  type ThemePreference,
} from "~/lib/platform/storage/settings";
import { resolveRuntimePolicy } from "~/lib/domains/settings/index";
import { setLightweightMode } from "~/lib/platform/storage/state";
import type { AiCatalogProvider, OpenAiCompatibleProviderConfig } from "~/lib/domains/ai/types";
import { inferTranslationProviderDefinition } from "~/lib/domains/translation/provider-definitions";
import type { TranslationProviderConfigField } from "~/lib/domains/translation/provider-config-schema";
import {
  getRegisteredTranslationProviders,
  normalizeRegisteredTranslationProviderId,
  type TranslationProviderId,
} from "~/lib/domains/translation/providers/base";
import {
  getFallbackProviderConfig,
  type FallbackTranslationMode,
} from "~/lib/domains/translation/selection";
export { COMMON_LANGUAGE_OPTIONS } from "~/lib/domains/language/common-language-options";

export interface LanguageOption {
  code: string;
  label: string;
}

export interface ThemeOption {
  value: ThemePreference;
  label: string;
}

export interface ModePresetSummary {
  id: DefaultMode;
  title: string;
  description: string;
  useCase: string;
  strategy: string;
}

export interface WebLlmModelPreset {
  id: "lite" | "balanced" | "quality";
  label: string;
  model: string;
  description: string;
}

export interface AppSettingsSummary {
  settings: ExtensionSettings;
  runtime: RuntimeSummary;
  providers: ProviderSummary[];
  fallbackTranslationMode: FallbackTranslationMode;
  fallbackProviderDefinition: AppSettingsFallbackProviderDefinition | null;
  fallbackProviderConfigFields: AppSettingsFallbackProviderConfigField[];
  ai: AppSettingsAiSummary;
  ollama: {
    baseUrl: string;
    port: string;
    autoDetect: boolean;
    reachable: boolean;
    modelOptions: string[];
    selectedModel: string;
    detectedModel?: string;
    message: string;
  };
  onboarding: {
    currentMode: DefaultMode;
    connectedProviders: string[];
    webllmOptional: boolean;
    completion: number;
  };
  diagnostics: {
    recentErrors: DashboardDiagnosticsSummary["recentErrors"];
    providerSummary: DashboardDiagnosticsSummary["providerSummary"];
    runtimeSummary: DashboardDiagnosticsSummary["runtimeSummary"];
    cacheStats: Array<{ key: string; value: string }>;
  };
}

export interface AppSettingsFallbackProviderDefinition {
  id: TranslationProviderId;
  name: string;
  role: string;
  description: string;
  providerClass: string;
  badges: string[];
  configSchema: readonly TranslationProviderConfigField[];
}

export interface AppSettingsFallbackProviderConfigField extends TranslationProviderConfigField {
  value: string | boolean;
  suggestions?: string[];
}

export interface AppSettingsAiModelOption {
  value: string;
  label: string;
  providerId: string;
  providerLabel: string;
  disabled: boolean;
  catalogSource: AiCatalogProvider["catalogSource"];
}

export interface AppSettingsAiProviderSummary {
  id: string;
  label: string;
  transport: AiCatalogProvider["transport"];
  catalogSource: AiCatalogProvider["catalogSource"];
  logoUrl?: string;
  apiUrl?: string;
  baseUrl?: string;
  resolvedBaseUrl?: string;
  defaultModel?: string;
  enabled: boolean;
  explicitlyDisabled: boolean;
  selectedAsSmall: boolean;
  isCustom: boolean;
  preset?: OpenAiCompatibleProviderConfig["preset"];
  availableModels: string[];
  models: AppSettingsAiModelOption[];
  credential: ReturnType<typeof getMaskedAiCredentialState>;
  healthStatus: string;
  healthCheckedAt?: string;
  healthLatencyMs?: number;
  healthError?: string;
}

export interface AppSettingsAiSummary {
  smallModel?: string;
  enabledProviders: string[];
  disabledProviders: string[];
  retryCount: number;
  timeoutMs: number | false;
  catalogMaxAgeHours: number;
  catalog: {
    source: "network" | "cache" | "fallback";
    updatedAt: string;
    providerCount: number;
    modelCount: number;
  };
  modelOptions: AppSettingsAiModelOption[];
  providers: AppSettingsAiProviderSummary[];
}

export const MODE_PRESETS: Record<DefaultMode, ModePresetSummary> = {
  lite: {
    id: "lite",
    title: "Lite",
    description: "Fastest path to a usable setup with native switching first and minimal fallback.",
    useCase: "Best for quick setup and browser-first use.",
    strategy: "Native site switch, WASM NMT first, browser/runtime support paths when available.",
  },
  balanced: {
    id: "balanced",
    title: "Balanced",
    description:
      "Recommended default that favors local AI quality without adding too much setup friction.",
    useCase: "Best for daily browsing with Ollama preferred and browser/runtime backup.",
    strategy: "Native site switch, Ollama first, then browser built-in and WebLLM support paths.",
  },
  quality: {
    id: "quality",
    title: "Quality",
    description: "Highest-quality path for users willing to spend more time on local models.",
    useCase: "Best when you prefer richer local inference and can wait for warmup.",
    strategy: "Native site switch, Ollama and WebLLM preferred, browser built-in as backup.",
  },
};

export const WEBLLM_MODEL_PRESETS: WebLlmModelPreset[] = [
  {
    id: "lite",
    label: "Lite",
    model: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
    description: "Lowest startup cost and smallest local footprint.",
  },
  {
    id: "balanced",
    label: "Balanced",
    model: "Llama-3.2-3B-Instruct-q4f16_1-MLC",
    description: "Recommended default for local quality and responsiveness.",
  },
  {
    id: "quality",
    label: "Quality",
    model: "Qwen2.5-7B-Instruct-q4f16_1-MLC",
    description: "Heavier local model tier for users prioritizing output quality.",
  },
];

export const START_BEHAVIOR_OPTIONS: Array<{ value: StartupMode; label: string }> = [
  { value: "lite", label: "Minimal" },
  { value: "auto", label: "Adaptive" },
  { value: "enhanced", label: "Eager" },
];

export const THEME_OPTIONS: ThemeOption[] = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

function parseOllamaBaseUrl(baseUrl: string): { baseUrl: string; port: string } {
  try {
    const url = new URL(baseUrl);
    return {
      baseUrl: `${url.protocol}//${url.hostname}`,
      port: url.port || (url.protocol === "https:" ? "443" : "80"),
    };
  } catch {
    return {
      baseUrl: DEFAULT_OLLAMA_BASE_URL,
      port: "11434",
    };
  }
}

function buildOllamaBaseUrl(baseUrl: string, port: string): string {
  const trimmedBase = baseUrl.trim() || "http://127.0.0.1";
  const trimmedPort = port.trim();
  try {
    const url = new URL(trimmedBase.includes("://") ? trimmedBase : `http://${trimmedBase}`);
    if (trimmedPort) {
      url.port = trimmedPort;
    }
    return url.toString().replace(/\/$/, "");
  } catch {
    return DEFAULT_OLLAMA_BASE_URL;
  }
}

function getConnectedProviderNames(providers: ProviderSummary[]): string[] {
  return providers
    .filter((provider) => provider.state === "ready")
    .map((provider) => provider.name);
}

function dedupeStrings(values: readonly string[]): string[] {
  return values.filter(
    (value, index, collection) => Boolean(value) && collection.indexOf(value) === index,
  );
}

function resolveAiProviderBaseUrl(
  settings: ExtensionSettings,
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

function isAiProviderEnabled(settings: ExtensionSettings, providerId: string): boolean {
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
  settings: ExtensionSettings,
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
  settings: ExtensionSettings;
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

function calculateOnboardingCompletion(
  policy: ReturnType<typeof resolveRuntimePolicy>,
  runtime: RuntimeSummary,
  ollamaReachable: boolean,
): number {
  const steps = [
    Boolean(policy.user.defaultTargetLanguage),
    Boolean(policy.user.defaultMode),
    ollamaReachable || runtime.webllmRuntimeState?.state === "ready",
    true,
  ];
  const completed = steps.filter(Boolean).length;
  return Math.round((completed / steps.length) * 100);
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
): string | boolean {
  switch (fieldKey) {
    case "enabled":
      return providerConfig.enabled ?? false;
    case "transport":
      return providerConfig.transport ?? "";
    case "baseUrl":
      return providerConfig.baseUrl ?? "";
    case "model":
      return providerConfig.model ?? "";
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
  settings: ExtensionSettings,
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
  settings: ExtensionSettings,
  ollamaModelOptions: string[],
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
      field.key === "model" && selectedProviderId === "ollama" ? ollamaModelOptions : undefined,
  }));
}

async function refreshAfter(action: () => Promise<void>): Promise<AppSettingsSummary> {
  await action();
  return getAppSettingsSummary();
}

export async function getAppSettingsSummary(): Promise<AppSettingsSummary> {
  const settings = await getSettings();
  const policy = resolveRuntimePolicy(settings);
  const runtime = await getRuntimeSummary();
  const [catalog, credentialStore, healthStore] = await Promise.all([
    getAiCatalogSnapshot(settings.ai),
    getAiCredentialStore(),
    getAiHealthStore(),
  ]);
  const ollamaSettings = getProviderSettingsEntry(settings, "ollama");
  const ollamaBaseUrl = ollamaSettings.baseUrl ?? DEFAULT_OLLAMA_BASE_URL;
  const ollamaInspection = await inspectOllamaEndpoint(ollamaBaseUrl);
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
  );

  return {
    settings,
    runtime,
    providers,
    fallbackTranslationMode: policy.translation.fallbackMode,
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
      selectedModel: ollamaSettings.model || ollamaInspection.detectedModel || "",
      detectedModel: ollamaInspection.detectedModel,
      message: ollamaInspection.message,
    },
    onboarding: {
      currentMode: policy.user.defaultMode,
      connectedProviders: getConnectedProviderNames(providers),
      webllmOptional: true,
      completion: calculateOnboardingCompletion(policy, runtime, ollamaInspection.available),
    },
    diagnostics: createDiagnostics(runtime),
  };
}

export async function saveDefaultLanguage(
  defaultTargetLanguage: string,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setDefaultTargetLanguage(defaultTargetLanguage);
  });
}

export async function saveSourceLanguageValue(sourceLanguage: string): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setSourceLanguage(sourceLanguage);
  });
}

export async function saveNativeFirstEnabled(nativeFirst: boolean): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setNativeFirst(nativeFirst);
  });
}

export async function saveAutoSwitchToDefaultLanguage(
  autoSwitchToDefaultLanguage: boolean,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setAutoSwitchToDefaultLanguage(autoSwitchToDefaultLanguage);
  });
}

export async function saveDefaultPageBehaviorValue(
  defaultPageBehavior: DefaultPageBehavior,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setDefaultPageBehavior(defaultPageBehavior);
  });
}

export async function saveShowFloatingSwitcherValue(
  showFloatingSwitcher: boolean,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setShowFloatingSwitcher(showFloatingSwitcher);
  });
}

export async function saveThemePreferenceValue(
  themePreference: ThemePreference,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setThemePreference(themePreference);
  });
}

export async function applyModePreset(defaultMode: DefaultMode): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setDefaultMode(defaultMode);

    if (defaultMode === "lite") {
      await updateSettings({
        startupMode: "lite",
        fallbackTranslation: {
          mode: "strict-selected-provider",
          selection: {
            selectedProviderId: "wasm-nmt",
          },
        },
      });
      await setLightweightMode(true);
    } else if (defaultMode === "balanced") {
      await updateSettings({
        startupMode: "auto",
        fallbackTranslation: {
          mode: "auto-fallback",
          selection: {
            selectedProviderId: "ollama",
          },
        },
      });
      await setLightweightMode(false);
    } else {
      await updateSettings({
        startupMode: "enhanced",
        fallbackTranslation: {
          mode: "auto-fallback",
          selection: {
            selectedProviderId: "ollama",
          },
        },
      });
      await setLightweightMode(false);
    }

    await clearRuntimeModeOverride();
  });
}

function getBehaviorPatch(defaultPageBehavior: DefaultPageBehavior): Partial<ExtensionSettings> {
  if (defaultPageBehavior === "ask-first") {
    return {
      autoSwitchToDefaultLanguage: false,
      autoFallback: false,
      nativeFirst: true,
    };
  }

  if (defaultPageBehavior === "manual-only") {
    return {
      autoSwitchToDefaultLanguage: false,
      autoFallback: false,
      nativeFirst: true,
    };
  }

  return {
    autoSwitchToDefaultLanguage: true,
    autoFallback: true,
    nativeFirst: true,
  };
}

export async function applyStrategySelection(
  strategyId: OnboardingStrategyId,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    const strategy = getStrategyOption(strategyId);
    await updateSettings(strategy.settingsPatch);
    await setLightweightMode(strategy.mode === "lite");
    await clearRuntimeModeOverride();
  });
}

export async function applyOnboardingDraft(input: {
  strategyId: OnboardingStrategyId;
  defaultTargetLanguage: string;
  sourceLanguage: string;
  defaultPageBehavior: DefaultPageBehavior;
  showFloatingSwitcher: boolean;
  translationCacheEnabled: boolean;
  ollamaBaseUrl: string;
  ollamaPort: string;
  preferredOllamaModel: string;
  maxCacheEntries: number;
  maxRetry: number;
}): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    const strategy = getStrategyOption(input.strategyId);
    await updateSettings({
      ...strategy.settingsPatch,
      ...getBehaviorPatch(input.defaultPageBehavior),
      defaultTargetLanguage: input.defaultTargetLanguage,
      sourceLanguage: input.sourceLanguage,
      defaultPageBehavior: input.defaultPageBehavior,
      showFloatingSwitcher: input.showFloatingSwitcher,
      translationCacheEnabled: input.translationCacheEnabled,
      cacheEnabled: input.translationCacheEnabled,
      fallbackTranslation: {
        ...strategy.settingsPatch.fallbackTranslation,
        providerConfigs: {
          ...strategy.settingsPatch.fallbackTranslation?.providerConfigs,
          ollama: {
            ...strategy.settingsPatch.fallbackTranslation?.providerConfigs?.ollama,
            baseUrl: buildOllamaBaseUrl(input.ollamaBaseUrl, input.ollamaPort),
            model: input.preferredOllamaModel,
          },
        },
      },
      maxCacheEntries: input.maxCacheEntries,
      maxRetry: input.maxRetry,
    });
    await setLightweightMode(strategy.mode === "lite");
    await clearRuntimeModeOverride();
  });
}

export async function saveAppStartBehavior(startupMode: StartupMode): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setStartupMode(startupMode);
    await clearRuntimeModeOverride();
  });
}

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
    await setSelectedFallbackProvider(providerId);
    await setProviderEnabled(providerId, true);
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
    default:
      return getAppSettingsSummary();
  }
}

function parseDelimitedProviderIds(value: string): string[] {
  return dedupeStrings(
    value
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean),
  );
}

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

export async function saveQualityStrategyValue(
  qualityStrategy: QualityStrategy,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setQualityStrategy(qualityStrategy);
  });
}

export async function saveMaxRetryCount(maxRetry: number): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setMaxRetry(maxRetry);
  });
}

export async function saveDetectionStrictnessValue(
  detectionStrictness: DetectionStrictness,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setDetectionStrictness(detectionStrictness);
  });
}

export async function saveLocaleNormalizationStrategyValue(
  localeNormalizationStrategy: LocaleNormalizationStrategy,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setLocaleNormalizationStrategy(localeNormalizationStrategy);
  });
}

export async function saveRecipeCacheEnabledValue(
  recipeCacheEnabled: boolean,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setRecipeCacheEnabled(recipeCacheEnabled);
  });
}

export async function saveLlmRecipeAssistValue(
  llmRecipeAssistEnabled: boolean,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setLlmRecipeAssistEnabled(llmRecipeAssistEnabled);
  });
}

export async function saveMinConfidenceValue(
  minConfidenceForSkippingLlm: number,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setMinConfidenceForSkippingLlm(minConfidenceForSkippingLlm);
  });
}

export async function saveAutoVerifyValue(autoVerify: boolean): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setAutoVerify(autoVerify);
  });
}

export async function saveAutoFallbackValue(autoFallback: boolean): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setAutoFallback(autoFallback);
  });
}

export async function saveCacheEnabledValue(cacheEnabled: boolean): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setCacheEnabled(cacheEnabled);
  });
}

export async function saveTranslationCacheEnabledValue(
  translationCacheEnabled: boolean,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setTranslationCacheEnabled(translationCacheEnabled);
  });
}

export async function saveRecipeCacheTtlValue(
  recipeCacheTtlHours: number,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setRecipeCacheTtlHours(recipeCacheTtlHours);
  });
}

export async function saveMaxCacheEntriesValue(
  maxCacheEntries: number,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setMaxCacheEntries(maxCacheEntries);
  });
}

export async function saveWebllmAutoWarmupValue(
  webllmAutoWarmup: boolean,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setWebllmAutoWarmup(webllmAutoWarmup);
  });
}

export async function saveWasmNmtEnabledValue(
  wasmNmtEnabled: boolean,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setWasmNmtEnabled(wasmNmtEnabled);
  });
}

export async function saveWasmNmtAutoInitializeValue(
  wasmNmtAutoInitialize: boolean,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setWasmNmtAutoInitialize(wasmNmtAutoInitialize);
  });
}

export async function saveDebugValue(debug: boolean): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setDebug(debug);
  });
}

export async function saveDiagnosticsEnabledValue(
  diagnosticsEnabled: boolean,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setDiagnosticsEnabled(diagnosticsEnabled);
  });
}

export async function savePerformanceTracingEnabledValue(
  performanceTracingEnabled: boolean,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setPerformanceTracingEnabled(performanceTracingEnabled);
  });
}

export async function saveMaxRecentLogsValue(maxRecentLogs: number): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setMaxRecentLogs(maxRecentLogs);
  });
}

export async function saveOllamaBaseUrlAndPort(
  baseUrl: string,
  port: string,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setOllamaBaseUrl(buildOllamaBaseUrl(baseUrl, port));
  });
}

export async function saveOllamaAutoDetectValue(
  ollamaAutoDetect: boolean,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setOllamaAutoDetect(ollamaAutoDetect);
  });
}

export async function savePreferredOllamaModelValue(
  preferredOllamaModel: string,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setPreferredOllamaModel(preferredOllamaModel);
  });
}

export async function saveOllamaHealthCheckIntervalValue(
  ollamaHealthCheckIntervalMinutes: number,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setOllamaHealthCheckIntervalMinutes(ollamaHealthCheckIntervalMinutes);
  });
}

export async function savePreferredWebllmModelValue(
  preferredWebllmModel: string,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await savePreferredWebllmModel(preferredWebllmModel);
  });
}

export async function testOllamaConnection(): Promise<AppSettingsSummary> {
  return getAppSettingsSummary();
}

export async function refreshOllamaModels(): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    const settings = await getSettings();
    const ollamaSettings = getProviderSettingsEntry(settings, "ollama");
    const inspection = await inspectOllamaEndpoint(
      ollamaSettings.baseUrl ?? DEFAULT_OLLAMA_BASE_URL,
    );
    const preferredModel = ollamaSettings.model || inspection.detectedModel;
    if (preferredModel) {
      await setPreferredOllamaModel(preferredModel);
    }
  });
}

export async function initializeWebLlmProvider(): Promise<AppSettingsSummary> {
  await initializeWebLlm();
  return getAppSettingsSummary();
}

export async function warmupWebLlmProvider(): Promise<AppSettingsSummary> {
  await warmupWebLlm();
  return getAppSettingsSummary();
}

export async function retryWebLlmProvider(): Promise<AppSettingsSummary> {
  await retryWebLlm();
  return getAppSettingsSummary();
}

export async function initializeWasmNmtProvider(): Promise<AppSettingsSummary> {
  await initializeWasmNmt();
  return getAppSettingsSummary();
}

export async function retryWasmNmtProvider(): Promise<AppSettingsSummary> {
  await retryWasmNmt();
  return getAppSettingsSummary();
}

export async function clearWasmNmtCachesAction(): Promise<AppSettingsSummary> {
  await clearWasmNmtCaches();
  return getAppSettingsSummary();
}

export async function resetCapabilityCacheAction(): Promise<AppSettingsSummary> {
  await runResetCapabilityCache();
  return getAppSettingsSummary();
}

export async function resetRecipeCacheAction(): Promise<AppSettingsSummary> {
  await runResetRecipeCache();
  return getAppSettingsSummary();
}

export async function resetTranslationCacheAction(): Promise<AppSettingsSummary> {
  await runResetTranslationCache();
  return getAppSettingsSummary();
}

export async function resetProviderStatesAction(): Promise<AppSettingsSummary> {
  await runResetProviderStates();
  return getAppSettingsSummary();
}

export async function resetAllSettingsAction(): Promise<AppSettingsSummary> {
  await runResetAllSettings();
  return getAppSettingsSummary();
}

export async function openCurrentPageLauncherHint(): Promise<{
  summary: AppSettingsSummary;
  message: string;
}> {
  const message = await openCurrentPageLanguageSwitcherHint();
  return {
    summary: await getAppSettingsSummary(),
    message,
  };
}

export function parseProviderPriorityOrderInput(value: string): TranslationProviderId[] {
  return value
    .split(",")
    .map((part) => normalizeRegisteredTranslationProviderId(part.trim()))
    .filter((providerId): providerId is TranslationProviderId => Boolean(providerId));
}

export function getStartBehaviorLabel(startupMode: StartupMode): string {
  return (
    START_BEHAVIOR_OPTIONS.find((option) => option.value === startupMode)?.label ?? startupMode
  );
}

export function getRuntimeModeLabel(runtimeMode: RuntimeMode): string {
  return runtimeMode;
}
