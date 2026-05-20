import {
  COMMON_LANGUAGE_OPTIONS,
  MODE_PRESETS,
  START_BEHAVIOR_OPTIONS,
  THEME_OPTIONS,
  type AppSettingsSummary,
} from "./app-settings-summary";
import type { SearchableSelectOption } from "../components/controls/SearchableSelect.types";
import type { WebLlmModelOption } from "~/lib/domains/ai/webllm-catalog";
import type { StoredWebLlmRuntimeState } from "~/lib/domains/ai/types";
import type { StoredWasmNmtRuntimeState } from "~/lib/domains/translation/providers/wasm-nmt-runtime";
import type { TranslationLanguagePair } from "~/lib/domains/translation-runtime/index.js";
import { areLocalesEquivalent } from "~/lib/domains/language/normalization/locale-matcher";
import type {
  DefaultMode,
  DefaultPageBehavior,
  DetectionStrictness,
  ExtensionSettings,
  LocaleNormalizationStrategy,
  StartupMode,
  ThemePreference,
} from "~/lib/platform/storage/settings";
import type { TranslationProviderId } from "~/lib/domains/translation/providers/base";

export interface SettingsPageModel {
  readinessLabel?: string;
  general: GeneralSettingsModel;
  language: LanguageBehaviorModel;
  fallback: FallbackSettingsModel;
  webllm: WebLlmSettingsModel;
  diagnostics: DiagnosticsSettingsModel;
  providersExperimental: ProvidersExperimentalModel;
  cacheExperimental: CacheExperimentalModel;
}

export interface GeneralSettingsModel {
  defaultTargetLanguage: string;
  themePreference: ThemePreference;
  defaultMode: DefaultMode;
  startupMode: StartupMode;
  nativeFirst: boolean;
  autoSwitchToDefaultLanguage: boolean;
  themeOptions: SearchableSelectOption[];
  modePresetOptions: SearchableSelectOption[];
  startupBehaviorOptions: SearchableSelectOption[];
  languageOptions: Array<{ code: string; label: string }>;
}

export interface LanguageBehaviorModel {
  sourceLanguage: string;
  defaultPageBehavior: DefaultPageBehavior;
  detectionStrictness: DetectionStrictness;
  localeNormalizationStrategy: LocaleNormalizationStrategy;
  minConfidenceForSkippingLlm: number;
  showFloatingSwitcher: boolean;
  llmRecipeAssistEnabled: boolean;
  sourceLanguageOptions: Array<{ code: string; label: string }>;
  defaultPageBehaviorOptions: SearchableSelectOption[];
  detectionOptions: SearchableSelectOption[];
  normalizationOptions: SearchableSelectOption[];
}

export interface FallbackSettingsModel {
  nativeFirst: boolean;
  selectedProviderId: TranslationProviderId;
  fallbackProviderOptions: SearchableSelectOption[];
  fallbackProviderDefinition: AppSettingsSummary["fallbackProviderDefinition"];
  fallbackProviderConfigFields: Array<
    AppSettingsSummary["fallbackProviderConfigFields"][number] & {
      control: "input" | "select" | "switch";
      hint: string;
      placeholder: string;
      selectOptions?: readonly { value: string; label: string }[];
    }
  >;
  webllmModelLoad: WebLlmFallbackModelLoad | null;
  wasmNmtModelLoad: WasmNmtFallbackModelLoad | null;
}

export interface DiagnosticsSettingsModel {
  debug: boolean;
  diagnosticsEnabled: boolean;
  performanceTracingEnabled: boolean;
  maxRecentLogs: number;
  providerSummary: AppSettingsSummary["diagnostics"]["providerSummary"];
  runtimeSummary: AppSettingsSummary["diagnostics"]["runtimeSummary"];
  recentErrors: AppSettingsSummary["diagnostics"]["recentErrors"];
  cacheStats: AppSettingsSummary["diagnostics"]["cacheStats"];
  blockingChecklistItems: AppSettingsSummary["runtime"]["releaseChecklist"];
  reviewChecklistItems: AppSettingsSummary["runtime"]["releaseChecklist"];
}

export interface WebLlmSettingsModel {
  enabled: boolean;
  selectedAsFallback: boolean;
  autoWarmup: boolean;
  model: string;
  modelOptions: WebLlmModelOption[];
  state: StoredWebLlmRuntimeState;
  cachedModels: string[];
}

export interface WebLlmFallbackModelLoad {
  model: string;
  runtimeModel: string;
  status: StoredWebLlmRuntimeState["state"];
  statusLabel: string;
  detail: string;
  cached: boolean;
  ready: boolean;
  busy: boolean;
  progressPercent: number;
  progressLabel?: string;
  elapsedLabel: string;
  action: "initialize" | "retry" | null;
  actionLabel?: string;
}

export interface WasmNmtFallbackModelLoad {
  sourceLanguage?: string;
  targetLanguage: string;
  pairLabel: string;
  runtimePairLabel?: string;
  status: StoredWasmNmtRuntimeState["state"];
  statusLabel: string;
  detail: string;
  cached: boolean;
  ready: boolean;
  busy: boolean;
  progressPercent: number;
  progressLabel?: string;
  action: "initialize" | "retry" | null;
  actionLabel?: string;
}

export interface ProvidersExperimentalModel {
  nativeFirst: boolean;
  systemProviders: AppSettingsSummary["providers"];
  managedProviders: AppSettingsSummary["providers"];
  selectedFallbackProvider: AppSettingsSummary["providers"][number] | null;
  fallbackProviderDefinition: AppSettingsSummary["fallbackProviderDefinition"];
  ai: AppSettingsSummary["ai"];
  ollama: AppSettingsSummary["ollama"];
  customProviders: AppSettingsSummary["settings"]["ai"]["customProviders"];
}

export interface CacheExperimentalModel {
  cacheEnabled: boolean;
  recipeCacheEnabled: boolean;
  translationCacheEnabled: boolean;
  recipeCacheTtlHours: number;
  maxCacheEntries: number;
  ollamaHealthCheckIntervalMinutes: number;
  wasmNmtEnabled: boolean;
  wasmNmtAutoInitialize: boolean;
}

export type SettingsLogicalSection =
  | "general"
  | "language"
  | "fallback"
  | "webllm"
  | "diagnostics"
  | "experimental";

export interface BuildSettingsPageModelOptions {
  webllmModelOptions?: WebLlmModelOption[];
}

type ProviderConfigField = AppSettingsSummary["fallbackProviderConfigFields"][number];

const SECTION_FIELD_ALLOWLIST = {
  general: [
    "defaultTargetLanguage",
    "themePreference",
    "defaultMode",
    "startupMode",
    "nativeFirst",
    "autoSwitchToDefaultLanguage",
  ],
  language: [
    "sourceLanguage",
    "defaultPageBehavior",
    "detectionStrictness",
    "localeNormalizationStrategy",
    "minConfidenceForSkippingLlm",
    "showFloatingSwitcher",
    "llmRecipeAssistEnabled",
  ],
  fallback: ["nativeFirst", "fallbackTranslation"],
  webllm: ["webllmEnabled", "webllmAutoWarmup", "preferredWebllmModel", "fallbackTranslation"],
  diagnostics: ["debug", "diagnosticsEnabled", "performanceTracingEnabled", "maxRecentLogs"],
  experimental: [
    "cacheEnabled",
    "recipeCacheEnabled",
    "translationCacheEnabled",
    "recipeCacheTtlHours",
    "maxCacheEntries",
    "ollamaHealthCheckIntervalMinutes",
    "wasmNmtEnabled",
    "wasmNmtAutoInitialize",
    "ai",
    "ollamaBaseUrl",
    "preferredOllamaModel",
    "ollamaAutoDetect",
  ],
} satisfies Record<SettingsLogicalSection, readonly (keyof ExtensionSettings)[]>;

export function applySettingsSectionPatch(
  settings: ExtensionSettings,
  section: SettingsLogicalSection,
  patch: Partial<ExtensionSettings>,
): ExtensionSettings {
  const allowedFields = new Set<keyof ExtensionSettings>(SECTION_FIELD_ALLOWLIST[section]);
  const filteredPatch = Object.fromEntries(
    Object.entries(patch).filter(([key]) => allowedFields.has(key as keyof ExtensionSettings)),
  ) as Partial<ExtensionSettings>;

  return {
    ...settings,
    ...filteredPatch,
  };
}

function getProviderConfigFieldHint(field: ProviderConfigField): string {
  return field.required ? `${field.description} Required.` : field.description;
}

function getProviderConfigFieldPlaceholder(field: ProviderConfigField): string {
  if (field.placeholder) {
    return field.placeholder;
  }

  if (field.key === "model") {
    return "Enter a model identifier";
  }

  return field.type === "url" ? "https://example.com" : "";
}

function getReadinessLabel(summary: AppSettingsSummary): string | undefined {
  const blockedCount = summary.runtime.releaseChecklist.filter(
    (item) => item.status === "blocked",
  ).length;
  if (blockedCount > 0) {
    return `${blockedCount} environment issue${blockedCount > 1 ? "s" : ""} need attention`;
  }

  const reviewCount = summary.runtime.releaseChecklist.filter(
    (item) => item.status === "needs-review",
  ).length;
  if (reviewCount > 0) {
    return `${reviewCount} runtime check${reviewCount > 1 ? "s" : ""} waiting for review`;
  }

  const readyProviders = summary.providers.filter((provider) => provider.state === "ready").length;
  return readyProviders > 0
    ? `${readyProviders} provider${readyProviders > 1 ? "s" : ""} ready`
    : undefined;
}

function createWebLlmRuntimeStateFallback(model: string): StoredWebLlmRuntimeState {
  return {
    state: "checking",
    model,
    supported: true,
    host: "none",
    transport: "none",
    updatedAt: new Date().toISOString(),
  };
}

function getProgressPercent(progress: number | undefined): number {
  if (typeof progress !== "number" || !Number.isFinite(progress)) {
    return 0;
  }

  return Math.max(0, Math.min(100, Math.round(progress * 100)));
}

function formatElapsed(milliseconds: number | undefined): string {
  if (!milliseconds || milliseconds < 1000) {
    return "";
  }

  return `${Math.round(milliseconds / 1000)}s elapsed`;
}

function getConfiguredFallbackWebLlmModel(summary: AppSettingsSummary): string {
  const modelField = summary.fallbackProviderConfigFields.find((field) => field.key === "model");
  const configuredModel = typeof modelField?.value === "string" ? modelField.value.trim() : "";

  return configuredModel || summary.settings.preferredWebllmModel || "";
}

function getWebLlmFallbackStatusLabel(
  status: StoredWebLlmRuntimeState["state"],
  cached: boolean,
): string {
  if (status === "ready") {
    return "Loaded";
  }

  if (status === "initializing") {
    return "Loading";
  }

  if (status === "warming-up") {
    return "Warming up";
  }

  if (status === "checking") {
    return "Checking";
  }

  if (status === "unsupported") {
    return "Unsupported";
  }

  if (status === "error") {
    return "Load failed";
  }

  return cached ? "Cached" : "Not loaded";
}

function getWebLlmFallbackAction(
  status: StoredWebLlmRuntimeState["state"],
  cached: boolean,
  ready: boolean,
  busy: boolean,
): Pick<WebLlmFallbackModelLoad, "action" | "actionLabel"> {
  if (ready || busy || status === "unsupported") {
    return { action: null };
  }

  if (status === "error") {
    return { action: "retry", actionLabel: "Retry load" };
  }

  return {
    action: "initialize",
    actionLabel: cached ? "Load model" : "Download model",
  };
}

function getWebLlmFallbackDetail(input: {
  cached: boolean;
  model: string;
  runtimeModel: string;
  state: StoredWebLlmRuntimeState;
  status: StoredWebLlmRuntimeState["state"];
}): string {
  const currentModelDetail =
    input.runtimeModel && input.runtimeModel !== input.model
      ? ` Current runtime model: ${input.runtimeModel}.`
      : "";

  if (input.status === "ready") {
    return `Model ${input.model} is loaded in the browser runtime.`;
  }

  if (input.status === "initializing" || input.status === "warming-up") {
    return input.state.progressLabel ?? `Loading WebLLM model ${input.model}.`;
  }

  if (input.status === "unsupported") {
    return "This browser context does not expose the WebGPU runtime WebLLM needs.";
  }

  if (input.status === "error") {
    return input.state.lastError ?? `WebLLM could not load model ${input.model}.`;
  }

  if (input.cached) {
    return `Model ${input.model} is cached but not attached to the current runtime.${currentModelDetail}`;
  }

  return `Model ${input.model} needs to be downloaded before WebLLM fallback translation can use it.${currentModelDetail}`;
}

function createWebLlmFallbackModelLoad(
  summary: AppSettingsSummary,
): WebLlmFallbackModelLoad | null {
  if (summary.settings.fallbackTranslation.selection.selectedProviderId !== "webllm") {
    return null;
  }

  const model = getConfiguredFallbackWebLlmModel(summary);
  if (!model) {
    return null;
  }

  const state = summary.runtime.webllmRuntimeState ?? createWebLlmRuntimeStateFallback(model);
  const modelMatchesRuntime = state.model === model;
  const status =
    modelMatchesRuntime || state.state === "unsupported" ? state.state : "download-required";
  const cached = summary.webllmCachedModels.includes(model);
  const ready = status === "ready";
  const busy = status === "checking" || status === "initializing" || status === "warming-up";
  const action = getWebLlmFallbackAction(status, cached, ready, busy);

  return {
    model,
    runtimeModel: state.model,
    status,
    statusLabel: getWebLlmFallbackStatusLabel(status, cached),
    detail: getWebLlmFallbackDetail({
      cached,
      model,
      runtimeModel: state.model,
      state,
      status,
    }),
    cached,
    ready,
    busy,
    progressPercent: modelMatchesRuntime ? getProgressPercent(state.progress) : 0,
    progressLabel: modelMatchesRuntime ? state.progressLabel : undefined,
    elapsedLabel: modelMatchesRuntime ? formatElapsed(state.progressElapsedMs) : "",
    ...action,
  };
}

function createWasmNmtRuntimeStateFallback(registryUrl = ""): StoredWasmNmtRuntimeState {
  return {
    state: "download-required",
    supportedLanguagePairs: [],
    cachedLanguagePairs: [],
    registryUrl,
    updatedAt: new Date().toISOString(),
  };
}

function areLanguagePairsEquivalent(
  left: TranslationLanguagePair | undefined,
  right: TranslationLanguagePair | undefined,
): boolean {
  return Boolean(
    left &&
    right &&
    areLocalesEquivalent(left.source, right.source) &&
    areLocalesEquivalent(left.target, right.target),
  );
}

function resolveRequestedWasmNmtPair(
  summary: AppSettingsSummary,
  state: StoredWasmNmtRuntimeState,
): TranslationLanguagePair {
  const sourceLanguage =
    summary.runtime.currentLanguagePair.source || summary.settings.sourceLanguage || "auto";
  const targetLanguage =
    summary.runtime.currentLanguagePair.target || summary.settings.defaultTargetLanguage;
  const supportedPair = state.supportedLanguagePairs.find(
    (pair) =>
      areLocalesEquivalent(pair.target, targetLanguage) &&
      (sourceLanguage === "auto" || areLocalesEquivalent(pair.source, sourceLanguage)),
  );

  return (
    supportedPair ?? {
      source: sourceLanguage,
      target: targetLanguage,
    }
  );
}

function formatWasmNmtPairLabel(pair: TranslationLanguagePair): string {
  return `${pair.source} -> ${pair.target}`;
}

function getWasmNmtStatusForPair(
  state: StoredWasmNmtRuntimeState,
  requestedPair: TranslationLanguagePair,
  cached: boolean,
): StoredWasmNmtRuntimeState["state"] {
  if (state.state === "unsupported" || state.state === "error") {
    return state.state;
  }

  const busy =
    state.state === "checking" ||
    state.state === "downloading" ||
    state.state === "initializing" ||
    state.state === "warming-up";
  if (busy) {
    return areLanguagePairsEquivalent(state.activePair, requestedPair)
      ? state.state
      : cached
        ? "ready"
        : "download-required";
  }

  return cached ? "ready" : "download-required";
}

function getWasmNmtFallbackStatusLabel(
  status: StoredWasmNmtRuntimeState["state"],
  cached: boolean,
): string {
  if (status === "ready") {
    return "Loaded";
  }

  if (status === "downloading") {
    return "Downloading";
  }

  if (status === "initializing" || status === "warming-up") {
    return "Loading";
  }

  if (status === "checking") {
    return "Checking";
  }

  if (status === "unsupported") {
    return "Unsupported";
  }

  if (status === "error") {
    return "Load failed";
  }

  return cached ? "Cached" : "Not loaded";
}

function getWasmNmtFallbackAction(
  status: StoredWasmNmtRuntimeState["state"],
  cached: boolean,
  ready: boolean,
  busy: boolean,
): Pick<WasmNmtFallbackModelLoad, "action" | "actionLabel"> {
  if (ready || busy || status === "unsupported") {
    return { action: null };
  }

  if (status === "error") {
    return { action: "retry", actionLabel: "Retry load" };
  }

  return {
    action: "initialize",
    actionLabel: cached ? "Load language pair" : "Download language pair",
  };
}

function getWasmNmtFallbackDetail(input: {
  cached: boolean;
  pairLabel: string;
  runtimePairLabel?: string;
  state: StoredWasmNmtRuntimeState;
  status: StoredWasmNmtRuntimeState["state"];
}): string {
  const runtimePairDetail =
    input.runtimePairLabel && input.runtimePairLabel !== input.pairLabel
      ? ` Current runtime pair: ${input.runtimePairLabel}.`
      : "";

  if (input.status === "ready") {
    return `Language pair ${input.pairLabel} is cached for offline translation.`;
  }

  if (
    input.status === "checking" ||
    input.status === "downloading" ||
    input.status === "initializing" ||
    input.status === "warming-up"
  ) {
    return input.state.progressLabel ?? `Loading WASM NMT language pair ${input.pairLabel}.`;
  }

  if (input.status === "unsupported") {
    return "This browser context does not expose the WebAssembly runtime WASM NMT needs.";
  }

  if (input.status === "error") {
    return input.state.lastError ?? `WASM NMT could not load ${input.pairLabel}.`;
  }

  if (input.cached) {
    return `Language pair ${input.pairLabel} is cached and can be attached to the runtime.${runtimePairDetail}`;
  }

  return `Language pair ${input.pairLabel} needs to be downloaded before WASM NMT fallback translation can use it.${runtimePairDetail}`;
}

function createWasmNmtFallbackModelLoad(
  summary: AppSettingsSummary,
): WasmNmtFallbackModelLoad | null {
  if (summary.settings.fallbackTranslation.selection.selectedProviderId !== "wasm-nmt") {
    return null;
  }

  const state = summary.runtime.wasmNmtRuntimeState ?? createWasmNmtRuntimeStateFallback();
  const requestedPair = resolveRequestedWasmNmtPair(summary, state);
  const cached = state.cachedLanguagePairs.some((pair) =>
    areLanguagePairsEquivalent(pair, requestedPair),
  );
  const status = getWasmNmtStatusForPair(state, requestedPair, cached);
  const ready = status === "ready";
  const busy =
    status === "checking" ||
    status === "downloading" ||
    status === "initializing" ||
    status === "warming-up";
  const pairLabel = formatWasmNmtPairLabel(requestedPair);
  const runtimePairLabel = state.activePair ? formatWasmNmtPairLabel(state.activePair) : undefined;
  const action = getWasmNmtFallbackAction(status, cached, ready, busy);
  const activePairMatches = areLanguagePairsEquivalent(state.activePair, requestedPair);

  return {
    sourceLanguage: requestedPair.source === "auto" ? undefined : requestedPair.source,
    targetLanguage: requestedPair.target,
    pairLabel,
    runtimePairLabel,
    status,
    statusLabel: getWasmNmtFallbackStatusLabel(status, cached),
    detail: getWasmNmtFallbackDetail({
      cached,
      pairLabel,
      runtimePairLabel,
      state,
      status,
    }),
    cached,
    ready,
    busy,
    progressPercent: activePairMatches ? getProgressPercent(state.progress) : 0,
    progressLabel: activePairMatches ? state.progressLabel : undefined,
    ...action,
  };
}

function createFallbackWebLlmModelOption(model: string): WebLlmModelOption {
  return {
    value: model,
    label: model,
    vram: 0,
    contextWindow: 4096,
    lowResource: false,
    family: "Other",
  };
}

function resolveWebLlmModelOptions(
  model: string,
  options: BuildSettingsPageModelOptions,
): WebLlmModelOption[] {
  if (options.webllmModelOptions && options.webllmModelOptions.length > 0) {
    return options.webllmModelOptions;
  }

  return model ? [createFallbackWebLlmModelOption(model)] : [];
}

function createStringSelectOptions(
  values: string[] | undefined,
): Array<{ value: string; label: string }> | undefined {
  const normalizedValues = values?.filter((value) => value.trim().length > 0);

  return normalizedValues?.length
    ? normalizedValues.map((value) => ({
        value,
        label: value,
      }))
    : undefined;
}

function getProviderConfigFieldSelectOptions(
  field: ProviderConfigField,
  summary: AppSettingsSummary,
  options: BuildSettingsPageModelOptions,
): readonly { value: string; label: string }[] | undefined {
  if (field.options?.length) {
    return field.options;
  }

  if (field.key !== "model") {
    return undefined;
  }

  if (summary.fallbackProviderDefinition?.id === "webllm") {
    return resolveWebLlmModelOptions(String(field.value ?? ""), options).map((option) => ({
      value: option.value,
      label: option.label,
    }));
  }

  return createStringSelectOptions(field.suggestions);
}

function getProviderConfigFieldControl(
  field: ProviderConfigField,
  selectOptions: readonly { value: string; label: string }[] | undefined,
): "input" | "select" | "switch" {
  if (field.type === "boolean") {
    return "switch";
  }

  return selectOptions?.length ? "select" : "input";
}

function createWebLlmSettingsModel(
  summary: AppSettingsSummary,
  options: BuildSettingsPageModelOptions,
): WebLlmSettingsModel {
  const model = summary.settings.preferredWebllmModel || "";

  return {
    enabled: summary.settings.webllmEnabled,
    selectedAsFallback:
      summary.settings.fallbackTranslation.selection.selectedProviderId === "webllm",
    autoWarmup: summary.settings.webllmAutoWarmup,
    model,
    modelOptions: resolveWebLlmModelOptions(model, options),
    state: summary.runtime.webllmRuntimeState ?? createWebLlmRuntimeStateFallback(model),
    cachedModels: summary.webllmCachedModels,
  };
}

export function buildSettingsPageModel(
  summary: AppSettingsSummary,
  options: BuildSettingsPageModelOptions = {},
): SettingsPageModel {
  const themeOptions: SearchableSelectOption[] = THEME_OPTIONS.map((option) => ({
    value: option.value,
    label: option.label,
    keywords:
      option.value === "system" ? ["auto", "os", "appearance"] : [option.value, "appearance"],
  }));

  const modePresetOptions: SearchableSelectOption[] = Object.values(MODE_PRESETS).map((preset) => ({
    value: preset.id,
    label: preset.title,
    keywords: [preset.useCase, preset.strategy, preset.description],
  }));

  const startupBehaviorOptions: SearchableSelectOption[] = START_BEHAVIOR_OPTIONS.map((option) => ({
    value: option.value,
    label: option.label,
    keywords:
      option.value === "lite"
        ? ["minimal", "lightweight"]
        : option.value === "auto"
          ? ["adaptive", "balanced"]
          : ["eager", "warmup", "quality"],
  }));

  const detectionOptions: SearchableSelectOption[] = [
    { value: "relaxed", label: "Relaxed", keywords: ["faster", "lenient"] },
    { value: "balanced", label: "Balanced", keywords: ["default", "recommended"] },
    { value: "strict", label: "Strict", keywords: ["conservative", "careful"] },
  ];

  const normalizationOptions: SearchableSelectOption[] = [
    { value: "smart", label: "Smart", keywords: ["recommended", "normalized"] },
    { value: "exact", label: "Exact", keywords: ["strict", "full locale"] },
    { value: "base-locale", label: "Base Locale", keywords: ["language only", "variants"] },
  ];

  const defaultPageBehaviorOptions: SearchableSelectOption[] = [
    {
      value: "unavailable-only",
      label: "Unavailable only",
      keywords: ["recommended", "native-first"],
    },
    { value: "ask-first", label: "Ask first", keywords: ["confirm", "prompt"] },
    { value: "always-switch", label: "Always switch", keywords: ["automatic", "aggressive"] },
    { value: "manual-only", label: "Manual only", keywords: ["never auto", "hands-on"] },
  ];

  const sourceLanguageOptions = [
    { code: "auto", label: "Auto detect" },
    ...COMMON_LANGUAGE_OPTIONS,
  ];
  const systemProviders = summary.providers.filter((provider) => provider.kind === "system");
  const managedProviders = summary.providers.filter(
    (provider) =>
      provider.kind === "provider" && provider.id !== "gateway" && provider.id !== "lmstudio",
  );
  const selectedFallbackProvider =
    managedProviders.find(
      (provider) =>
        provider.id === summary.settings.fallbackTranslation.selection.selectedProviderId,
    ) ?? null;
  const fallbackProviderOptions = managedProviders.map((provider) => ({
    value: provider.id as TranslationProviderId,
    label: provider.name,
    keywords: [provider.role, provider.providerClass, ...provider.badges],
  }));
  const blockingChecklistItems = summary.runtime.releaseChecklist.filter(
    (item) => item.status === "blocked",
  );
  const reviewChecklistItems = summary.runtime.releaseChecklist.filter(
    (item) => item.status === "needs-review",
  );
  const fallbackProviderConfigFields = summary.fallbackProviderConfigFields.map((field) => {
    const selectOptions = getProviderConfigFieldSelectOptions(field, summary, options);

    return {
      ...field,
      control: getProviderConfigFieldControl(field, selectOptions),
      hint: getProviderConfigFieldHint(field),
      placeholder: getProviderConfigFieldPlaceholder(field),
      selectOptions,
    };
  });

  return {
    readinessLabel: getReadinessLabel(summary),
    general: {
      defaultTargetLanguage: summary.settings.defaultTargetLanguage,
      themePreference: summary.settings.themePreference,
      defaultMode: summary.settings.defaultMode,
      startupMode: summary.settings.startupMode,
      nativeFirst: summary.settings.nativeFirst,
      autoSwitchToDefaultLanguage: summary.settings.autoSwitchToDefaultLanguage,
      themeOptions,
      modePresetOptions,
      startupBehaviorOptions,
      languageOptions: COMMON_LANGUAGE_OPTIONS,
    },
    language: {
      sourceLanguage: summary.settings.sourceLanguage,
      defaultPageBehavior: summary.settings.defaultPageBehavior,
      detectionStrictness: summary.settings.detectionStrictness,
      localeNormalizationStrategy: summary.settings.localeNormalizationStrategy,
      minConfidenceForSkippingLlm: summary.settings.minConfidenceForSkippingLlm,
      showFloatingSwitcher: summary.settings.showFloatingSwitcher,
      llmRecipeAssistEnabled: summary.settings.llmRecipeAssistEnabled,
      sourceLanguageOptions,
      defaultPageBehaviorOptions,
      detectionOptions,
      normalizationOptions,
    },
    fallback: {
      nativeFirst: summary.settings.nativeFirst,
      selectedProviderId: summary.settings.fallbackTranslation.selection.selectedProviderId,
      fallbackProviderOptions,
      fallbackProviderDefinition: summary.fallbackProviderDefinition,
      fallbackProviderConfigFields,
      webllmModelLoad: createWebLlmFallbackModelLoad(summary),
      wasmNmtModelLoad: createWasmNmtFallbackModelLoad(summary),
    },
    webllm: createWebLlmSettingsModel(summary, options),
    diagnostics: {
      debug: summary.settings.debug,
      diagnosticsEnabled: summary.settings.diagnosticsEnabled,
      performanceTracingEnabled: summary.settings.performanceTracingEnabled,
      maxRecentLogs: summary.settings.maxRecentLogs,
      providerSummary: summary.diagnostics.providerSummary,
      runtimeSummary: summary.diagnostics.runtimeSummary,
      recentErrors: summary.diagnostics.recentErrors,
      cacheStats: summary.diagnostics.cacheStats,
      blockingChecklistItems,
      reviewChecklistItems,
    },
    providersExperimental: {
      nativeFirst: summary.settings.nativeFirst,
      systemProviders,
      managedProviders,
      selectedFallbackProvider,
      fallbackProviderDefinition: summary.fallbackProviderDefinition,
      ai: summary.ai,
      ollama: summary.ollama,
      customProviders: summary.settings.ai.customProviders,
    },
    cacheExperimental: {
      cacheEnabled: summary.settings.cacheEnabled,
      recipeCacheEnabled: summary.settings.recipeCacheEnabled,
      translationCacheEnabled: summary.settings.translationCacheEnabled,
      recipeCacheTtlHours: summary.settings.recipeCacheTtlHours,
      maxCacheEntries: summary.settings.maxCacheEntries,
      ollamaHealthCheckIntervalMinutes: summary.settings.ollamaHealthCheckIntervalMinutes,
      wasmNmtEnabled: summary.settings.wasmNmtEnabled,
      wasmNmtAutoInitialize: summary.settings.wasmNmtAutoInitialize,
    },
  };
}
