import {
  COMMON_LANGUAGE_OPTIONS,
  START_BEHAVIOR_OPTIONS,
  THEME_OPTIONS,
  type AppSettingsSummary,
} from "./app-settings-summary";
import type { SearchableSelectOption } from "../components/controls/SearchableSelect.types";
import type { WebLlmModelOption } from "~/lib/domains/ai/webllm-catalog";
import {
  isWebLlmTranslationModelId,
  isWebLlmTranslationModelSizeAllowed,
} from "~/lib/domains/ai/webllm-model-filters";
import type { StoredWebLlmRuntimeState } from "~/lib/domains/ai/types";
import { createTranslationSystemPrompt } from "~/lib/domains/ai/providers/translation-prompt";
import {
  createWasmNmtRuntimeLoadModel,
  createWebLlmRuntimeLoadModel,
  type WasmNmtRuntimeLoadModel,
  type WebLlmRuntimeLoadModel,
} from "~/lib/support/observability/runtime-load-models";
import type {
  DefaultPageBehavior,
  DetectionStrictness,
  LocaleNormalizationStrategy,
  StartupMode,
  ThemePreference,
} from "~/lib/domains/settings/store";
import type { AppSettingsSnapshot } from "~/lib/support/app-settings-snapshot";
import type { TranslationProviderId } from "~/lib/domains/translation/providers/base";
import type { TranslationProviderConfigField } from "~/lib/domains/translation/provider-config-schema";
import {
  DEFAULT_OLLAMA_CONTEXT_WINDOW,
  MIN_OLLAMA_CONTEXT_WINDOW,
  toOllamaApiEndpoint,
  type OllamaModelMetadata,
  type OllamaRunningModelMetadata,
} from "~/lib/domains/ai/providers/ollama";
import { getLmStudioApiBaseUrl } from "~/lib/domains/ai/providers/lmstudio-models";
import {
  DEFAULT_LM_STUDIO_BASE_URL,
  DEFAULT_WEBLLM_TRANSLATION_PROMPT,
  GEMINI_NANO_WEBLLM_MODEL,
  getTranslationProviderDefinition,
  getTranslationProviderPresentation,
  TRANSLATION_PROVIDER_GROUPS,
  type TranslationProviderGroupId,
} from "~/lib/domains/translation/provider-definitions";
import {
  TARTU_NLP_PROVIDER_ID,
  resolveTartuNlpPairSupport,
} from "~/lib/domains/translation/providers/tartu-nlp-language-pairs";
import {
  DEFAULT_DASHBOARD_TRANSLATOR,
  type DashboardMessageKey,
  type DashboardTranslator,
} from "./dashboard-i18n";

export interface SettingsPageModel {
  readinessLabel?: string;
  basic: BasicSettingsModel;
  general: GeneralSettingsModel;
  language: LanguageBehaviorModel;
  fallback: FallbackSettingsModel;
  webllm: WebLlmSettingsModel;
  diagnostics: DiagnosticsSettingsModel;
  providerWorkspace: ProviderWorkspaceModel;
  providersExperimental: ProvidersExperimentalModel;
  cacheExperimental: CacheExperimentalModel;
}

export interface BasicSettingsModel {
  language: BasicLanguageSettingsModel;
  behavior: BasicBehaviorSettingsModel;
  privacy: BasicPrivacySettingsModel;
}

export interface BasicLanguageSettingsModel {
  defaultTargetLanguage: string;
  sourceLanguage: string;
  targetLanguageOptions: Array<{ code: string; label: string }>;
  sourceLanguageOptions: Array<{ code: string; label: string }>;
}

export interface BasicBehaviorSettingsModel {
  showPageLanguageButton: boolean;
  offerSwitchWhenSiteSupportsTargetLanguage: boolean;
  useSiteLanguageWhenAvailable: boolean;
}

export interface BasicPrivacySettingsModel {
  preferLocalTranslation: boolean;
  askBeforeUsingRemoteProviders: boolean;
  selectedTranslationEngineLabel: string;
  localTranslationEngineId: TranslationProviderId | null;
  remoteTranslationEngineId: TranslationProviderId | null;
}

export interface GeneralSettingsModel {
  defaultTargetLanguage: string;
  themePreference: ThemePreference;
  startupMode: StartupMode;
  nativeFirst: boolean;
  autoSwitchToDefaultLanguage: boolean;
  themeOptions: SearchableSelectOption[];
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
  selectedProviderName: string;
  fallbackProviderOptions: SearchableSelectOption[];
  providerGroups: FallbackProviderGroupModel[];
  fallbackProviderDefinition: AppSettingsSummary["fallbackProviderDefinition"];
  fallbackProviderConfigFields: FallbackProviderConfigFieldModel[];
  webllmModelLoad: WebLlmFallbackModelLoad | null;
  wasmNmtModelLoad: WasmNmtFallbackModelLoad | null;
}

export type FallbackProviderConfigFieldModel =
  AppSettingsSummary["fallbackProviderConfigFields"][number] & {
    control: "input" | "select" | "switch" | "textarea";
    hint: string;
    placeholder: string;
    selectOptions?: readonly { value: string; label: string }[];
  };

export interface FallbackProviderCardModel {
  id: TranslationProviderId;
  groupId: TranslationProviderGroupId;
  name: string;
  role: string;
  description: string;
  providerClass: string;
  state: AppSettingsSummary["providers"][number]["state"];
  detail: string;
  actionLabel: string;
  badges: string[];
  isSelected: boolean;
  isRemote: boolean;
  isEnabled: boolean;
  transport?: AppSettingsSummary["providers"][number]["transport"];
  baseUrl?: string;
  model?: string;
  loadPolicy?: AppSettingsSummary["providers"][number]["configuration"]["loadPolicy"];
  configFields: FallbackProviderConfigFieldModel[];
  webllmModelLoad: WebLlmFallbackModelLoad | null;
  wasmNmtModelLoad: WasmNmtFallbackModelLoad | null;
}

export interface FallbackProviderGroupModel {
  id: TranslationProviderGroupId;
  label: string;
  description: string;
  providers: FallbackProviderCardModel[];
}

export type ProviderWorkspaceTone = "neutral" | "accent" | "success";

export type ProviderWorkspaceConnectKind =
  | "ai-api-key"
  | "fallback-api-key"
  | "local-server"
  | "endpoint"
  | "runtime"
  | "none";

export interface ProviderWorkspaceConnectModel {
  kind: ProviderWorkspaceConnectKind;
  title: string;
  description: string;
  primaryLabel: string;
  hasCredential: boolean;
  hasOAuthCredential?: boolean;
  authMode?: "api-key" | "oauth";
  oauthExpiresAt?: string;
  credentialMasked?: string;
  fallbackApiKeyValue?: string;
}

export interface ProviderWorkspaceCardModel {
  providerId: string;
  label: string;
  description: string;
  badges: string[];
  statusLabel: string;
  statusTone: ProviderWorkspaceTone;
  connectLabel: string;
  disconnectLabel: string;
  connectKind: ProviderWorkspaceConnectKind;
  connected: boolean;
  isSelectedFallback: boolean;
  selectable: boolean;
  disabledReason?: string;
  hasFallbackConfig: boolean;
  hasAiConfig: boolean;
}

export interface ProviderWorkspaceConfigItemModel {
  providerId: string;
  label: string;
  description: string;
  badges: string[];
  statusLabel: string;
  statusTone: ProviderWorkspaceTone;
  fallbackProvider: FallbackProviderCardModel | null;
  aiProvider: AppSettingsSummary["ai"]["providers"][number] | null;
  connect: ProviderWorkspaceConnectModel;
  ollamaConnection?: OllamaConnectionModel;
  lmstudioConnection?: LocalServerConnectionModel;
  webllmConnection?: WebLlmConnectionModel;
}

export interface ProviderWorkspaceModel {
  selectedProviderId: string;
  cards: ProviderWorkspaceCardModel[];
  configItems: ProviderWorkspaceConfigItemModel[];
}

export interface OllamaConnectionModel {
  providerId: "ollama";
  providerLabel: string;
  apiEndpoint: string;
  apiEndpointDescription: string;
  apiEndpointPlaceholder: string;
  rootBaseUrl: string;
  reachable: boolean;
  message: string;
  selectedModel: string;
  contextWindowEnabled: boolean;
  contextWindowValue: number;
  contextWindowMin: number;
  runningModels: OllamaConnectionModelItem[];
  downloadedModels: OllamaConnectionModelItem[];
  modelSections: LocalServerConnectionModelSection[];
  discoverUrl: string;
}

export interface LmStudioConnectionModel {
  providerId: "lmstudio";
  providerLabel: string;
  apiEndpoint: string;
  apiEndpointDescription: string;
  apiEndpointPlaceholder: string;
  rootBaseUrl: string;
  reachable: boolean;
  message: string;
  selectedModel: string;
  contextWindowEnabled: boolean;
  contextWindowValue: number;
  contextWindowMin: number;
  runningModels: OllamaConnectionModelItem[];
  downloadedModels: OllamaConnectionModelItem[];
  modelSections: LocalServerConnectionModelSection[];
  discoverUrl: string;
}

export type LocalServerConnectionModel = OllamaConnectionModel | LmStudioConnectionModel;

export interface LocalServerConnectionModelSection {
  id: "running" | "downloaded" | "available";
  label: string;
  icon: "bot" | "hard-drive";
  models: OllamaConnectionModelItem[];
  emptyWhenReachable: string;
  emptyWhenUnavailable: string;
  showDeleteAction: boolean;
}

export interface OllamaConnectionModelItem {
  name: string;
  sizeLabel?: string;
  sizeVramLabel?: string;
  digest?: string;
  modifiedAt?: string;
  expiresAt?: string;
  selected: boolean;
  selectable: boolean;
  deleteDisabled: true;
}

export interface WebLlmConnectionModel {
  selectedModel: string;
  runtimeModel: string;
  effectiveSystemPrompt: string;
  models: WebLlmConnectionModelItem[];
  discoverUrl: string;
}

export interface WebLlmConnectionModelItem {
  value: string;
  label: string;
  sizeLabel: string;
  contextLabel: string;
  cached: boolean;
  selected: boolean;
  runtimeSelected: boolean;
  browserEmbedded: boolean;
  icon: "hard-drive" | "sparkles";
  detailLabel: string;
  statusLabel: string;
  selectable: boolean;
  disabledReason?: string;
  disabledHelp?: string;
  action: "download" | "initialize" | "retry" | null;
  actionLabel?: string;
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

export type WebLlmFallbackModelLoad = WebLlmRuntimeLoadModel;

export type WasmNmtFallbackModelLoad = WasmNmtRuntimeLoadModel;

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
  startupMode: StartupMode;
  startupBehaviorOptions: SearchableSelectOption[];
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
  | "basic"
  | "general"
  | "language"
  | "fallback"
  | "webllm"
  | "diagnostics"
  | "experimental";

export interface BuildSettingsPageModelOptions {
  webllmModelOptions?: WebLlmModelOption[];
  i18n?: DashboardTranslator;
}

type ProviderConfigField = AppSettingsSummary["fallbackProviderConfigFields"][number];

const HIDDEN_PROVIDER_CONFIG_FIELD_KEYS = new Set(["transport"]);
const WEBLLM_DISCOVER_URL = "https://webllm.mlc.ai/docs/user/";

const SECTION_FIELD_ALLOWLIST = {
  basic: [
    "defaultTargetLanguage",
    "sourceLanguage",
    "nativeFirst",
    "defaultPageBehavior",
    "showFloatingSwitcher",
    "autoFallback",
    "fallbackTranslation",
  ],
  general: [
    "defaultTargetLanguage",
    "themePreference",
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
    "startupMode",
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
} satisfies Record<SettingsLogicalSection, readonly (keyof AppSettingsSnapshot)[]>;

export function applySettingsSectionPatch(
  settings: AppSettingsSnapshot,
  section: SettingsLogicalSection,
  patch: Partial<AppSettingsSnapshot>,
): AppSettingsSnapshot {
  const allowedFields = new Set<keyof AppSettingsSnapshot>(SECTION_FIELD_ALLOWLIST[section]);
  const filteredPatch = Object.fromEntries(
    Object.entries(patch).filter(([key]) => allowedFields.has(key as keyof AppSettingsSnapshot)),
  ) as Partial<AppSettingsSnapshot>;

  return {
    ...settings,
    ...filteredPatch,
  };
}

function getProviderConfigFieldHint(field: ProviderConfigField, i18n: DashboardTranslator): string {
  return field.required
    ? i18n.t("settings.provider.fieldRequiredHint", { description: field.description })
    : field.description;
}

function getProviderConfigFieldPlaceholder(
  field: ProviderConfigField,
  i18n: DashboardTranslator,
): string {
  if (field.placeholder) {
    return field.placeholder;
  }

  if (field.key === "model") {
    return i18n.t("settings.provider.modelPlaceholder");
  }

  if (field.key === "prompt") {
    return i18n.t("settings.provider.prompt.placeholder");
  }

  return field.type === "url" ? "https://example.com" : "";
}

function getReadinessLabel(
  summary: AppSettingsSummary,
  i18n: DashboardTranslator,
): string | undefined {
  const blockedCount = summary.runtime.releaseChecklist.filter(
    (item) => item.status === "blocked",
  ).length;
  if (blockedCount > 0) {
    return i18n.t(
      blockedCount === 1
        ? "settings.readiness.environmentIssue"
        : "settings.readiness.environmentIssues",
      { count: blockedCount },
    );
  }

  const reviewCount = summary.runtime.releaseChecklist.filter(
    (item) => item.status === "needs-review",
  ).length;
  if (reviewCount > 0) {
    return i18n.t(
      reviewCount === 1 ? "settings.readiness.runtimeCheck" : "settings.readiness.runtimeChecks",
      { count: reviewCount },
    );
  }

  const readyProviders = summary.providers.filter((provider) => provider.state === "ready").length;
  return readyProviders > 0
    ? i18n.t(
        readyProviders === 1
          ? "settings.readiness.providerReady"
          : "settings.readiness.providersReady",
        { count: readyProviders },
      )
    : undefined;
}

function getConfiguredFallbackWebLlmModel(summary: AppSettingsSummary): string {
  const modelField = summary.fallbackProviderConfigFields.find((field) => field.key === "model");
  const configuredModel = typeof modelField?.value === "string" ? modelField.value.trim() : "";

  return configuredModel || summary.settings.preferredWebllmModel || "";
}

function createWebLlmFallbackModelLoad(
  summary: AppSettingsSummary,
): WebLlmFallbackModelLoad | null {
  return createWebLlmRuntimeLoadModel({
    selectedProviderId: summary.settings.fallbackTranslation.selection.selectedProviderId,
    model: getConfiguredFallbackWebLlmModel(summary),
    runtimeState: summary.runtime.webllmRuntimeState,
    cachedModels: summary.webllmCachedModels,
    fallbackState: "checking",
  });
}

function createWasmNmtFallbackModelLoad(
  summary: AppSettingsSummary,
): WasmNmtFallbackModelLoad | null {
  const selectedProviderId = summary.settings.fallbackTranslation.selection.selectedProviderId;
  if (selectedProviderId !== "wasm-nmt") {
    return null;
  }

  return createWasmNmtRuntimeLoadModel({
    selectedProviderId,
    runtimeState: summary.runtime.wasmNmtRuntimeState,
    sourceLanguage:
      summary.runtime.currentLanguagePair.source || summary.settings.sourceLanguage || "auto",
    targetLanguage:
      summary.runtime.currentLanguagePair.target || summary.settings.defaultTargetLanguage,
  });
}

function createFallbackWebLlmModelOption(model: string): WebLlmModelOption {
  if (model === GEMINI_NANO_WEBLLM_MODEL) {
    return {
      value: GEMINI_NANO_WEBLLM_MODEL,
      label: "Gemini Nano",
      vram: 0,
      contextWindow: 0,
      lowResource: true,
      family: "Chrome",
      browserEmbedded: true,
      pinned: true,
      sourceLabel: "Chrome embedded model",
    };
  }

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

function formatWebLlmSizeLabel(vramMb: number, i18n: DashboardTranslator): string {
  if (!Number.isFinite(vramMb) || vramMb <= 0) {
    return i18n.t("settings.provider.sizeUnavailable");
  }

  if (vramMb >= 1024) {
    const value = vramMb / 1024;
    return `${value >= 10 ? value.toFixed(0) : value.toFixed(1)} GB`;
  }

  return `${Math.round(vramMb)} MB`;
}

function formatWebLlmContextLabel(contextWindow: number, i18n: DashboardTranslator): string {
  if (!Number.isFinite(contextWindow) || contextWindow <= 0) {
    return i18n.t("settings.provider.contextUnavailable");
  }

  return i18n.t("settings.provider.tokenContext", {
    count: contextWindow.toLocaleString(i18n.locale),
  });
}

function resolveWebLlmConnectionModelOptions(input: {
  selectedModel: string;
  runtimeModel: string;
  cachedModels: readonly string[];
  options: BuildSettingsPageModelOptions;
}): WebLlmModelOption[] {
  const modelMap = new Map<string, WebLlmModelOption>();
  const catalogLoaded = (input.options.webllmModelOptions?.length ?? 0) > 0;
  modelMap.set(GEMINI_NANO_WEBLLM_MODEL, createFallbackWebLlmModelOption(GEMINI_NANO_WEBLLM_MODEL));

  for (const option of (input.options.webllmModelOptions ?? []).filter(
    isWebLlmTranslationModelSizeAllowed,
  )) {
    modelMap.set(option.value, option);
  }

  for (const model of [input.selectedModel, input.runtimeModel, ...input.cachedModels]) {
    const normalizedModel = model.trim();
    if (normalizedModel && !modelMap.has(normalizedModel)) {
      if (catalogLoaded && isWebLlmTranslationModelId(normalizedModel)) {
        continue;
      }
      modelMap.set(normalizedModel, createFallbackWebLlmModelOption(normalizedModel));
    }
  }

  return [...modelMap.values()];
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
  providerId: TranslationProviderId,
  summary: AppSettingsSummary,
  options: BuildSettingsPageModelOptions,
): readonly { value: string; label: string }[] | undefined {
  if (field.options?.length) {
    return field.options;
  }

  if (field.key !== "model") {
    return undefined;
  }

  if (providerId === "webllm") {
    return resolveWebLlmModelOptions(String(field.value ?? ""), options).map((option) => ({
      value: option.value,
      label: option.label,
    }));
  }

  if (providerId === "ollama") {
    return createStringSelectOptions(summary.ollama.modelOptions);
  }

  if (providerId === "lmstudio") {
    return createStringSelectOptions(summary.lmstudio.modelOptions);
  }

  return createStringSelectOptions(field.suggestions);
}

function getProviderConfigFieldControl(
  field: ProviderConfigField,
  selectOptions: readonly { value: string; label: string }[] | undefined,
): "input" | "select" | "switch" | "textarea" {
  if (field.type === "boolean") {
    return "switch";
  }

  if (field.type === "textarea") {
    return "textarea";
  }

  return selectOptions?.length ? "select" : "input";
}

function getConfiguredProviderValue(
  summary: AppSettingsSummary,
  providerId: TranslationProviderId,
  fieldKey: TranslationProviderConfigField["key"],
): string | boolean | number {
  const providerConfig = summary.settings.fallbackTranslation.providerConfigs?.[providerId];

  switch (fieldKey) {
    case "enabled":
      return providerConfig?.enabled ?? false;
    case "transport":
      return providerConfig?.transport ?? "";
    case "baseUrl":
      return providerConfig?.baseUrl ?? "";
    case "model":
      return providerConfig?.model ?? "";
    case "prompt":
      return providerConfig?.prompt ?? "";
    case "contextWindow":
      return providerConfig?.contextWindow ?? "";
    case "loadPolicy":
      return providerConfig?.loadPolicy ?? "";
    case "registryUrl":
      return providerConfig?.registryUrl ?? "";
    case "apiKeyRef":
      return providerConfig?.apiKeyRef ?? "";
    case "region":
      return providerConfig?.region ?? "";
    default:
      return "";
  }
}

function createProviderConfigFieldModel(
  field: TranslationProviderConfigField,
  providerId: TranslationProviderId,
  summary: AppSettingsSummary,
  options: BuildSettingsPageModelOptions,
  i18n: DashboardTranslator,
  selectedField?: ProviderConfigField,
): FallbackProviderConfigFieldModel {
  const value = selectedField?.value ?? getConfiguredProviderValue(summary, providerId, field.key);
  const fieldWithValue = {
    ...field,
    value,
    suggestions: selectedField?.suggestions,
  };
  const selectOptions = getProviderConfigFieldSelectOptions(
    fieldWithValue,
    providerId,
    summary,
    options,
  );

  return {
    ...fieldWithValue,
    control: getProviderConfigFieldControl(fieldWithValue, selectOptions),
    hint: getProviderConfigFieldHint(fieldWithValue, i18n),
    placeholder: getProviderConfigFieldPlaceholder(fieldWithValue, i18n),
    selectOptions,
  };
}

function createProviderConfigFieldModels(
  providerId: TranslationProviderId,
  summary: AppSettingsSummary,
  options: BuildSettingsPageModelOptions,
  i18n: DashboardTranslator,
): FallbackProviderConfigFieldModel[] {
  const definition = getTranslationProviderDefinition(providerId);
  const configSchema =
    definition?.configSchema ??
    (summary.fallbackProviderDefinition?.id === providerId
      ? summary.fallbackProviderDefinition.configSchema
      : []);
  const selectedFieldsByKey = new Map(
    summary.fallbackProviderDefinition?.id === providerId
      ? summary.fallbackProviderConfigFields.map((field) => [field.key, field])
      : [],
  );

  return configSchema
    .filter(
      (field) =>
        !HIDDEN_PROVIDER_CONFIG_FIELD_KEYS.has(field.key) &&
        !(providerId === "webllm" && field.key === "model"),
    )
    .map((field) =>
      createProviderConfigFieldModel(
        field,
        providerId,
        summary,
        options,
        i18n,
        selectedFieldsByKey.get(field.key),
      ),
    );
}

function createWebLlmSettingsRuntimeStateFallback(model: string): StoredWebLlmRuntimeState {
  return {
    state: "checking",
    model,
    supported: true,
    host: "none",
    transport: "none",
    updatedAt: new Date().toISOString(),
  };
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
    state: summary.runtime.webllmRuntimeState ?? createWebLlmSettingsRuntimeStateFallback(model),
    cachedModels: summary.webllmCachedModels,
  };
}

function isLocalTranslationEngine(provider: AppSettingsSummary["providers"][number]): boolean {
  return provider.kind === "provider" && provider.isRemote !== true;
}

function isRemoteTranslationEngine(provider: AppSettingsSummary["providers"][number]): boolean {
  return provider.kind === "provider" && provider.isRemote === true;
}

function getLocalizedCommonLanguageOptions(
  i18n: DashboardTranslator,
): Array<{ code: string; label: string }> {
  return COMMON_LANGUAGE_OPTIONS.map((option) => ({
    code: option.code,
    label: i18n.languageLabel(option.code),
  }));
}

function createBasicSettingsModel(
  summary: AppSettingsSummary,
  sourceLanguageOptions: Array<{ code: string; label: string }>,
  targetLanguageOptions: Array<{ code: string; label: string }>,
  i18n: DashboardTranslator,
): BasicSettingsModel {
  const selectedProviderId = summary.settings.fallbackTranslation.selection.selectedProviderId;
  const managedProviders = summary.providers.filter((provider) => provider.kind === "provider");
  const selectedProvider =
    managedProviders.find((provider) => provider.id === selectedProviderId) ?? null;
  const selectedProviderIsRemote = selectedProvider?.isRemote === true;
  const localTranslationEngine =
    managedProviders.find(
      (provider) => provider.id === selectedProviderId && isLocalTranslationEngine(provider),
    ) ?? managedProviders.find(isLocalTranslationEngine);
  const remoteTranslationEngine =
    managedProviders.find(
      (provider) => provider.id === selectedProviderId && isRemoteTranslationEngine(provider),
    ) ?? managedProviders.find(isRemoteTranslationEngine);

  return {
    language: {
      defaultTargetLanguage: summary.settings.defaultTargetLanguage,
      sourceLanguage: summary.settings.sourceLanguage,
      targetLanguageOptions,
      sourceLanguageOptions,
    },
    behavior: {
      showPageLanguageButton: summary.settings.showFloatingSwitcher,
      offerSwitchWhenSiteSupportsTargetLanguage:
        summary.settings.defaultPageBehavior !== "manual-only",
      useSiteLanguageWhenAvailable: summary.settings.nativeFirst,
    },
    privacy: {
      preferLocalTranslation: !selectedProviderIsRemote,
      askBeforeUsingRemoteProviders: !summary.settings.autoFallback,
      selectedTranslationEngineLabel:
        selectedProvider?.name ??
        summary.fallbackProviderDefinition?.name ??
        i18n.t("settings.provider.notSelected"),
      localTranslationEngineId:
        (localTranslationEngine?.id as TranslationProviderId | undefined) ?? null,
      remoteTranslationEngineId:
        (remoteTranslationEngine?.id as TranslationProviderId | undefined) ?? null,
    },
  };
}

function createProviderWebLlmModelLoad(
  providerId: TranslationProviderId,
  summary: AppSettingsSummary,
): WebLlmFallbackModelLoad | null {
  if (providerId !== "webllm") {
    return null;
  }

  const providerConfig = summary.settings.fallbackTranslation.providerConfigs?.webllm;
  return createWebLlmRuntimeLoadModel({
    selectedProviderId: "webllm",
    model: providerConfig?.model || summary.settings.preferredWebllmModel,
    runtimeState: summary.runtime.webllmRuntimeState,
    cachedModels: summary.webllmCachedModels,
    fallbackState: "checking",
  });
}

function getWebLlmConnectionAction(
  option: WebLlmModelOption,
  runtimeLoad: WebLlmFallbackModelLoad | null,
): Pick<WebLlmConnectionModelItem, "action" | "actionLabel"> {
  if (option.browserEmbedded) {
    return { action: null };
  }

  if (!runtimeLoad || runtimeLoad.model !== option.value || !runtimeLoad.action) {
    return { action: null };
  }

  if (runtimeLoad.action === "retry") {
    return { action: "retry", actionLabel: runtimeLoad.actionLabel };
  }

  return {
    action: runtimeLoad.cached ? "initialize" : "download",
    actionLabel: runtimeLoad.actionLabel,
  };
}

function getGeminiNanoSupportBlock(
  summary: AppSettingsSummary,
  i18n: DashboardTranslator,
): Pick<WebLlmConnectionModelItem, "disabledReason" | "disabledHelp" | "selectable"> | null {
  const state = summary.runtime.webllmRuntimeState;

  if (
    state?.model !== GEMINI_NANO_WEBLLM_MODEL ||
    (state.state !== "unsupported" && state.supported !== false)
  ) {
    return null;
  }

  return {
    selectable: false,
    disabledReason: state.lastError ?? i18n.t("settings.provider.geminiNanoUnsupported.reason"),
    disabledHelp: i18n.t("settings.provider.geminiNanoUnsupported.help"),
  };
}

function createWebLlmConnectionModel(
  providerId: string,
  summary: AppSettingsSummary,
  options: BuildSettingsPageModelOptions,
  runtimeLoad: WebLlmFallbackModelLoad | null,
  i18n: DashboardTranslator,
): WebLlmConnectionModel | undefined {
  if (providerId !== "webllm") {
    return undefined;
  }

  const providerConfig = summary.settings.fallbackTranslation.providerConfigs?.webllm;
  const selectedModel =
    providerConfig?.model ||
    summary.settings.preferredWebllmModel ||
    runtimeLoad?.model ||
    summary.runtime.webllmRuntimeState?.model ||
    "";
  const runtimeModel = runtimeLoad?.runtimeModel || summary.runtime.webllmRuntimeState?.model || "";
  const cachedModels = summary.webllmCachedModels;
  const cachedModelSet = new Set(cachedModels);
  const sourceLang =
    summary.settings.sourceLanguage && summary.settings.sourceLanguage !== "auto"
      ? summary.settings.sourceLanguage
      : summary.runtime.currentLanguagePair?.source;
  const targetLang =
    summary.runtime.currentLanguagePair?.target || summary.settings.defaultTargetLanguage;
  const modelOptions = resolveWebLlmConnectionModelOptions({
    selectedModel,
    runtimeModel,
    cachedModels,
    options,
  });

  return {
    selectedModel,
    runtimeModel,
    effectiveSystemPrompt: createTranslationSystemPrompt(
      {
        sourceLang,
        targetLang,
        text: "",
        prompt: providerConfig?.prompt,
      },
      DEFAULT_WEBLLM_TRANSLATION_PROMPT,
    ),
    discoverUrl: WEBLLM_DISCOVER_URL,
    models: modelOptions.map((option) => {
      const browserEmbedded = option.browserEmbedded === true;
      const supportBlock = browserEmbedded ? getGeminiNanoSupportBlock(summary, i18n) : null;
      const sizeLabel = browserEmbedded
        ? (option.sourceLabel ?? i18n.t("settings.provider.browserEmbeddedModel"))
        : formatWebLlmSizeLabel(option.vram, i18n);
      const contextLabel = browserEmbedded
        ? ""
        : formatWebLlmContextLabel(option.contextWindow, i18n);
      const cached = browserEmbedded || cachedModelSet.has(option.value);
      const statusLabel = browserEmbedded
        ? i18n.t("settings.provider.downloaded")
        : cached
          ? i18n.t("settings.provider.cached")
          : i18n.t("settings.provider.notLoaded");

      return {
        value: option.value,
        label: option.label,
        sizeLabel,
        contextLabel,
        cached,
        selected: option.value === selectedModel,
        runtimeSelected: option.value === runtimeModel,
        browserEmbedded,
        icon: browserEmbedded ? "sparkles" : "hard-drive",
        detailLabel: browserEmbedded
          ? sizeLabel
          : `${sizeLabel} · ${contextLabel} · ${statusLabel}`,
        statusLabel,
        selectable: supportBlock?.selectable ?? (browserEmbedded || runtimeLoad?.busy !== true),
        disabledReason: supportBlock?.disabledReason,
        disabledHelp: supportBlock?.disabledHelp,
        ...getWebLlmConnectionAction(option, runtimeLoad),
      };
    }),
  };
}

function createProviderWasmNmtModelLoad(
  providerId: TranslationProviderId,
  summary: AppSettingsSummary,
): WasmNmtFallbackModelLoad | null {
  if (providerId !== "wasm-nmt") {
    return null;
  }

  return createWasmNmtRuntimeLoadModel({
    selectedProviderId: "wasm-nmt",
    runtimeState: summary.runtime.wasmNmtRuntimeState,
    sourceLanguage:
      summary.runtime.currentLanguagePair?.source || summary.settings.sourceLanguage || "auto",
    targetLanguage:
      summary.runtime.currentLanguagePair?.target || summary.settings.defaultTargetLanguage,
    registryUrl: summary.settings.fallbackTranslation.providerConfigs?.["wasm-nmt"]?.registryUrl,
  });
}

function createFallbackProviderCardModel(
  provider: AppSettingsSummary["providers"][number],
  summary: AppSettingsSummary,
  options: BuildSettingsPageModelOptions,
  i18n: DashboardTranslator,
): FallbackProviderCardModel | null {
  if (provider.kind !== "provider") {
    return null;
  }

  const providerId = provider.id as TranslationProviderId;
  const definition = getTranslationProviderDefinition(providerId);
  const presentation = getTranslationProviderPresentation(definition);
  if (!presentation) {
    return null;
  }

  const providerConfig = summary.settings.fallbackTranslation.providerConfigs?.[providerId];
  return {
    id: providerId,
    groupId: presentation.groupId,
    name: provider.name,
    role: provider.role,
    description: provider.description,
    providerClass: provider.providerClass,
    state: provider.state,
    detail: provider.detail,
    actionLabel: provider.actionLabel,
    badges: provider.badges,
    isSelected: summary.settings.fallbackTranslation.selection.selectedProviderId === providerId,
    isRemote: provider.isRemote === true,
    isEnabled: provider.isEnabled ?? providerConfig?.enabled !== false,
    transport: providerConfig?.transport ?? provider.transport,
    baseUrl: providerConfig?.baseUrl,
    model: providerConfig?.model,
    loadPolicy: providerConfig?.loadPolicy,
    configFields: createProviderConfigFieldModels(providerId, summary, options, i18n),
    webllmModelLoad: createProviderWebLlmModelLoad(providerId, summary),
    wasmNmtModelLoad: createProviderWasmNmtModelLoad(providerId, summary),
  };
}

function createFallbackProviderGroups(
  summary: AppSettingsSummary,
  options: BuildSettingsPageModelOptions,
  i18n: DashboardTranslator,
): FallbackProviderGroupModel[] {
  const providers = summary.providers
    .map((provider) => createFallbackProviderCardModel(provider, summary, options, i18n))
    .filter((provider): provider is FallbackProviderCardModel => Boolean(provider))
    .sort((left, right) => {
      const leftPresentation = getTranslationProviderPresentation(
        getTranslationProviderDefinition(left.id),
      );
      const rightPresentation = getTranslationProviderPresentation(
        getTranslationProviderDefinition(right.id),
      );
      return (
        (leftPresentation?.sortOrder ?? 0) - (rightPresentation?.sortOrder ?? 0) ||
        left.name.localeCompare(right.name)
      );
    });
  const groupsById = new Map<TranslationProviderGroupId, FallbackProviderCardModel[]>();

  for (const provider of providers) {
    groupsById.set(provider.groupId, [...(groupsById.get(provider.groupId) ?? []), provider]);
  }

  return Object.values(TRANSLATION_PROVIDER_GROUPS)
    .sort((left, right) => left.sortOrder - right.sortOrder)
    .map((group) => ({
      id: group.groupId,
      label: i18n.t(getProviderGroupMessageKey(group.groupId, "label")),
      description: i18n.t(getProviderGroupMessageKey(group.groupId, "description")),
      providers: groupsById.get(group.groupId) ?? [],
    }))
    .filter((group) => group.providers.length > 0);
}

function getProviderGroupMessageKey(
  groupId: TranslationProviderGroupId,
  field: "label" | "description",
): DashboardMessageKey {
  const keyByGroupId: Record<
    TranslationProviderGroupId,
    { label: DashboardMessageKey; description: DashboardMessageKey }
  > = {
    "local-llm": {
      label: "settings.provider.group.localLlm.label",
      description: "settings.provider.group.localLlm.description",
    },
    offline: {
      label: "settings.provider.group.offline.label",
      description: "settings.provider.group.offline.description",
    },
    "remote-api": {
      label: "settings.provider.group.remoteApi.label",
      description: "settings.provider.group.remoteApi.description",
    },
    "remote-llm": {
      label: "settings.provider.group.remoteLlm.label",
      description: "settings.provider.group.remoteLlm.description",
    },
    developer: {
      label: "settings.provider.group.developer.label",
      description: "settings.provider.group.developer.description",
    },
  };

  return keyByGroupId[groupId][field];
}

function getProviderWorkspaceTone(
  fallbackProvider: FallbackProviderCardModel | null,
  aiProvider: AppSettingsSummary["ai"]["providers"][number] | null,
): ProviderWorkspaceTone {
  if (fallbackProvider?.state === "ready" || aiProvider?.healthStatus === "ready") {
    return "success";
  }

  if (
    fallbackProvider?.state === "checking" ||
    fallbackProvider?.state === "initializing" ||
    fallbackProvider?.state === "download-required" ||
    aiProvider?.healthStatus === "checking"
  ) {
    return "accent";
  }

  return "neutral";
}

function getProviderWorkspaceStatusLabel(
  fallbackProvider: FallbackProviderCardModel | null,
  aiProvider: AppSettingsSummary["ai"]["providers"][number] | null,
  i18n: DashboardTranslator,
): string {
  if (fallbackProvider) {
    return i18n.statusLabel(fallbackProvider.state);
  }

  if (aiProvider) {
    return i18n.statusLabel(aiProvider.healthStatus);
  }

  return i18n.t("provider.state.unknown");
}

function getFallbackApiKeyField(
  fallbackProvider: FallbackProviderCardModel | null,
): FallbackProviderConfigFieldModel | undefined {
  return fallbackProvider?.configFields.find((field) => field.key === "apiKeyRef");
}

function hasConfiguredFallbackApiKey(fallbackProvider: FallbackProviderCardModel | null): boolean {
  return Boolean(String(getFallbackApiKeyField(fallbackProvider)?.value ?? "").trim());
}

function hasConfigurableEndpoint(fallbackProvider: FallbackProviderCardModel | null): boolean {
  return Boolean(
    fallbackProvider?.configFields.some(
      (field) => field.key === "baseUrl" || field.key === "model",
    ),
  );
}

function isLocalServerProvider(providerId: string): boolean {
  return providerId === "ollama" || providerId === "lmstudio";
}

function hasWebLlmRuntimeConnection(
  runtimeState: AppSettingsSummary["runtime"]["webllmRuntimeState"],
): boolean {
  return Boolean(
    runtimeState &&
    runtimeState.state !== "unsupported" &&
    runtimeState.host === "offscreen" &&
    runtimeState.hostCheckedAt,
  );
}

function hasWasmNmtRuntimeConnection(
  runtimeState: AppSettingsSummary["runtime"]["wasmNmtRuntimeState"],
): boolean {
  if (!runtimeState || runtimeState.state === "unsupported") {
    return false;
  }

  return (
    runtimeState.supportedLanguagePairs.length > 0 ||
    runtimeState.cachedLanguagePairs.length > 0 ||
    (runtimeState.loadedLanguagePairs?.length ?? 0) > 0 ||
    runtimeState.state === "checking" ||
    runtimeState.state === "downloading" ||
    runtimeState.state === "initializing" ||
    runtimeState.state === "warming-up" ||
    runtimeState.state === "ready"
  );
}

function hasRuntimeConnection(providerId: string, summary: AppSettingsSummary): boolean {
  if (providerId === "webllm") {
    return hasWebLlmRuntimeConnection(summary.runtime.webllmRuntimeState);
  }

  if (providerId === "wasm-nmt") {
    return hasWasmNmtRuntimeConnection(summary.runtime.wasmNmtRuntimeState);
  }

  return false;
}

function hasLocalServerConnection(providerId: string, summary: AppSettingsSummary): boolean {
  if (providerId === "ollama") {
    return summary.ollama.reachable;
  }

  if (providerId === "lmstudio") {
    return summary.lmstudio.reachable;
  }

  return false;
}

function normalizeOllamaConnectionItem(
  model: OllamaModelMetadata | OllamaRunningModelMetadata,
  selectedModel: string,
  selectable: boolean,
): OllamaConnectionModelItem {
  const runningModel = model as OllamaRunningModelMetadata;
  return {
    name: model.name,
    sizeLabel: model.sizeLabel,
    sizeVramLabel: runningModel.sizeVramLabel,
    digest: model.digest,
    modifiedAt: model.modifiedAt,
    expiresAt: runningModel.expiresAt,
    selected: model.name === selectedModel,
    selectable,
    deleteDisabled: true,
  };
}

function normalizeLocalServerModelItem(
  modelName: string,
  selectedModel: string,
  selectable: boolean,
): OllamaConnectionModelItem {
  return {
    name: modelName,
    selected: modelName === selectedModel,
    selectable,
    deleteDisabled: true,
  };
}

function createOllamaConnectionModel(
  providerId: string,
  summary: AppSettingsSummary,
  i18n: DashboardTranslator,
): OllamaConnectionModel | undefined {
  if (providerId !== "ollama") {
    return undefined;
  }

  const providerConfig = summary.settings.fallbackTranslation.providerConfigs?.ollama;
  const contextWindow = providerConfig?.contextWindow;
  const selectedModel = summary.ollama.selectedModel;
  const selectable = summary.ollama.reachable;

  return {
    providerId: "ollama",
    providerLabel: "Ollama",
    apiEndpoint: toOllamaApiEndpoint(providerConfig?.baseUrl ?? summary.ollama.baseUrl),
    apiEndpointDescription: i18n.t("settings.provider.ollamaEndpoint.description"),
    apiEndpointPlaceholder: "http://localhost:11434/api",
    rootBaseUrl: providerConfig?.baseUrl ?? summary.ollama.baseUrl,
    reachable: summary.ollama.reachable,
    message: summary.ollama.message,
    selectedModel,
    contextWindowEnabled: typeof contextWindow === "number",
    contextWindowValue: contextWindow ?? DEFAULT_OLLAMA_CONTEXT_WINDOW,
    contextWindowMin: MIN_OLLAMA_CONTEXT_WINDOW,
    runningModels: summary.ollama.runningModels.map((model) =>
      normalizeOllamaConnectionItem(model, selectedModel, selectable),
    ),
    downloadedModels: summary.ollama.downloadedModels.map((model) =>
      normalizeOllamaConnectionItem(model, selectedModel, selectable),
    ),
    modelSections: [
      {
        id: "running",
        label: i18n.t("settings.provider.runningModels"),
        icon: "bot",
        models: summary.ollama.runningModels.map((model) =>
          normalizeOllamaConnectionItem(model, selectedModel, selectable),
        ),
        emptyWhenReachable: i18n.t("settings.provider.ollamaRunningEmpty"),
        emptyWhenUnavailable: i18n.t("settings.provider.ollamaRunningUnavailable"),
        showDeleteAction: false,
      },
      {
        id: "downloaded",
        label: i18n.t("settings.provider.downloadedModels"),
        icon: "hard-drive",
        models: summary.ollama.downloadedModels.map((model) =>
          normalizeOllamaConnectionItem(model, selectedModel, selectable),
        ),
        emptyWhenReachable: i18n.t("settings.provider.ollamaDownloadedEmpty"),
        emptyWhenUnavailable: i18n.t("settings.provider.ollamaDownloadedUnavailable"),
        showDeleteAction: true,
      },
    ],
    discoverUrl: "https://ollama.com/library",
  };
}

function createLmStudioConnectionModel(
  providerId: string,
  summary: AppSettingsSummary,
  i18n: DashboardTranslator,
): LmStudioConnectionModel | undefined {
  if (providerId !== "lmstudio") {
    return undefined;
  }

  const providerConfig = summary.settings.fallbackTranslation.providerConfigs?.lmstudio;
  const contextWindow = providerConfig?.contextWindow;
  const rootBaseUrl = providerConfig?.baseUrl ?? summary.lmstudio.baseUrl;
  const selectedModel = summary.lmstudio.selectedModel;
  const selectable = summary.lmstudio.reachable;
  const models = summary.lmstudio.modelOptions.map((modelName) =>
    normalizeLocalServerModelItem(modelName, selectedModel, selectable),
  );

  return {
    providerId: "lmstudio",
    providerLabel: "LM Studio",
    apiEndpoint: getLmStudioApiBaseUrl(rootBaseUrl),
    apiEndpointDescription: i18n.t("settings.provider.lmstudioEndpoint.description"),
    apiEndpointPlaceholder: DEFAULT_LM_STUDIO_BASE_URL,
    rootBaseUrl,
    reachable: summary.lmstudio.reachable,
    message: summary.lmstudio.message,
    selectedModel,
    contextWindowEnabled: typeof contextWindow === "number",
    contextWindowValue: contextWindow ?? DEFAULT_OLLAMA_CONTEXT_WINDOW,
    contextWindowMin: MIN_OLLAMA_CONTEXT_WINDOW,
    runningModels: [],
    downloadedModels: models,
    modelSections: [
      {
        id: "available",
        label: i18n.t("settings.provider.availableModels"),
        icon: "hard-drive",
        models,
        emptyWhenReachable: i18n.t("settings.provider.lmstudioModelsEmpty"),
        emptyWhenUnavailable: i18n.t("settings.provider.lmstudioModelsUnavailable"),
        showDeleteAction: true,
      },
    ],
    discoverUrl: "https://lmstudio.ai/docs/developer/rest",
  };
}

function createProviderWorkspaceConnectModel(input: {
  providerId: string;
  label: string;
  fallbackProvider: FallbackProviderCardModel | null;
  aiProvider: AppSettingsSummary["ai"]["providers"][number] | null;
  runtimeConnected: boolean;
  localServerConnected: boolean;
  i18n: DashboardTranslator;
}): ProviderWorkspaceConnectModel {
  const fallbackApiKeyField = getFallbackApiKeyField(input.fallbackProvider);
  const fallbackApiKeyValue = String(fallbackApiKeyField?.value ?? "");

  if (isLocalServerProvider(input.providerId) && hasConfigurableEndpoint(input.fallbackProvider)) {
    return {
      kind: "local-server",
      title: input.i18n.t("settings.provider.connect.localServer.title", { label: input.label }),
      description: input.i18n.t("settings.provider.connect.localServer.description", {
        label: input.label,
      }),
      primaryLabel: input.i18n.t("settings.provider.connect.localServer.primary"),
      hasCredential: input.localServerConnected,
    };
  }

  if (input.aiProvider?.transport === "http-api") {
    const credential = input.aiProvider.credential;
    const supportsOAuth = input.aiProvider.id === "openai";
    return {
      kind: "ai-api-key",
      title: input.i18n.t("settings.provider.connect.localServer.title", { label: input.label }),
      description: supportsOAuth
        ? input.i18n.t("settings.provider.connect.ai.description.oauth", { label: input.label })
        : input.i18n.t("settings.provider.connect.ai.description", { label: input.label }),
      primaryLabel: supportsOAuth
        ? input.i18n.t("settings.provider.connect.openAi")
        : input.i18n.t("settings.provider.connect.continue"),
      hasCredential: credential.hasApiKey || credential.hasOAuth,
      hasOAuthCredential: credential.hasOAuth,
      authMode: credential.authMode,
      oauthExpiresAt: credential.oauthExpiresAt,
      credentialMasked: credential.apiKeyMasked,
    };
  }

  if (fallbackApiKeyField) {
    return {
      kind: "fallback-api-key",
      title: input.i18n.t("settings.provider.connect.localServer.title", { label: input.label }),
      description: input.i18n.t("settings.provider.connect.fallback.description", {
        label: input.label,
      }),
      primaryLabel: input.i18n.t("settings.provider.connect.continue"),
      hasCredential: Boolean(fallbackApiKeyValue.trim()),
      fallbackApiKeyValue,
    };
  }

  if (input.fallbackProvider?.webllmModelLoad || input.fallbackProvider?.wasmNmtModelLoad) {
    return {
      kind: "runtime",
      title: input.i18n.t("settings.provider.connect.localServer.title", { label: input.label }),
      description: input.i18n.t("settings.provider.connect.runtime.description", {
        label: input.label,
      }),
      primaryLabel: input.i18n.t("provider.connection.connect"),
      hasCredential: input.runtimeConnected,
    };
  }

  if (hasConfigurableEndpoint(input.fallbackProvider)) {
    return {
      kind: "endpoint",
      title: input.i18n.t("settings.provider.connect.localServer.title", { label: input.label }),
      description: input.i18n.t("settings.provider.connect.endpoint.description", {
        label: input.label,
      }),
      primaryLabel: input.i18n.t("settings.provider.connect.continue"),
      hasCredential: input.localServerConnected || input.fallbackProvider?.state === "ready",
    };
  }

  return {
    kind: "none",
    title: input.label,
    description: input.i18n.t("settings.provider.connect.none.description", {
      label: input.label,
    }),
    primaryLabel: input.i18n.t("settings.provider.connect.continue"),
    hasCredential: true,
  };
}

function isProviderConnected(input: {
  fallbackProvider: FallbackProviderCardModel | null;
  aiProvider: AppSettingsSummary["ai"]["providers"][number] | null;
  connect: ProviderWorkspaceConnectModel;
}): boolean {
  if (input.connect.kind === "none") {
    return true;
  }

  if (input.connect.kind === "ai-api-key") {
    return Boolean(input.aiProvider?.credential.hasApiKey || input.aiProvider?.credential.hasOAuth);
  }

  if (input.connect.kind === "fallback-api-key") {
    return hasConfiguredFallbackApiKey(input.fallbackProvider);
  }

  if (input.connect.kind === "runtime") {
    return input.connect.hasCredential;
  }

  if (input.connect.kind === "local-server") {
    return input.connect.hasCredential;
  }

  if (input.connect.kind === "endpoint") {
    return input.connect.hasCredential;
  }

  return input.fallbackProvider?.state === "ready" || input.aiProvider?.healthStatus === "ready";
}

const HIDDEN_PROVIDER_WORKSPACE_PROVIDER_IDS = new Set<string>(["gateway"]);
const FIRST_PROVIDER_WORKSPACE_PROVIDER_ID = "wasm-nmt";

function getProviderWorkspaceSelectionBlock(input: {
  providerId: string;
  summary: AppSettingsSummary;
}): Pick<ProviderWorkspaceCardModel, "selectable" | "disabledReason"> {
  if (input.providerId !== TARTU_NLP_PROVIDER_ID) {
    return { selectable: true };
  }

  const pairSupport = resolveTartuNlpPairSupport(
    input.summary.runtime.currentLanguagePair?.source ?? input.summary.settings.sourceLanguage,
    input.summary.settings.defaultTargetLanguage,
  );
  if (!pairSupport || pairSupport.supported) {
    return { selectable: true };
  }

  return {
    selectable: false,
    disabledReason: pairSupport.reason,
  };
}

function createProviderWorkspace(
  summary: AppSettingsSummary,
  fallbackProviderGroups: FallbackProviderGroupModel[],
  options: BuildSettingsPageModelOptions,
  i18n: DashboardTranslator,
): ProviderWorkspaceModel {
  const fallbackProviders = fallbackProviderGroups.flatMap((group) => group.providers);
  const fallbackById = new Map(fallbackProviders.map((provider) => [provider.id, provider]));
  const aiById = new Map(summary.ai.providers.map((provider) => [provider.id, provider]));
  const visibleProviderIds = [
    ...fallbackProviders.map((provider) => provider.id),
    ...summary.ai.providers
      .map((provider) => provider.id)
      .filter((providerId) => !fallbackById.has(providerId as TranslationProviderId)),
  ].filter((providerId) => !HIDDEN_PROVIDER_WORKSPACE_PROVIDER_IDS.has(providerId));
  const providerIds = [
    ...visibleProviderIds.filter(
      (providerId) => providerId === FIRST_PROVIDER_WORKSPACE_PROVIDER_ID,
    ),
    ...visibleProviderIds.filter(
      (providerId) => providerId !== FIRST_PROVIDER_WORKSPACE_PROVIDER_ID,
    ),
  ];

  const configItems = providerIds.map((providerId) => {
    const fallbackProvider = fallbackById.get(providerId as TranslationProviderId) ?? null;
    const aiProvider = aiById.get(providerId) ?? null;
    const label = fallbackProvider?.name ?? aiProvider?.label ?? providerId;
    const description =
      fallbackProvider?.description ??
      (aiProvider
        ? i18n.t("settings.provider.catalogBackedDescription", { label: aiProvider.label })
        : providerId);
    const badges = [
      ...(fallbackProvider?.badges ?? []),
      aiProvider?.catalogSource,
      aiProvider?.transport,
      aiProvider?.credential.authMode === "oauth" || aiProvider?.credential.hasOAuth
        ? "OAuth"
        : undefined,
      aiProvider?.credential.hasApiKey ? i18n.t("settings.provider.apiKeyBadge") : undefined,
    ].filter((badge, index, collection): badge is string =>
      Boolean(badge && collection.indexOf(badge) === index),
    );
    const connect = createProviderWorkspaceConnectModel({
      providerId,
      label,
      fallbackProvider,
      aiProvider,
      runtimeConnected: hasRuntimeConnection(providerId, summary),
      localServerConnected: hasLocalServerConnection(providerId, summary),
      i18n,
    });

    return {
      providerId,
      label,
      description,
      badges,
      statusLabel: getProviderWorkspaceStatusLabel(fallbackProvider, aiProvider, i18n),
      statusTone: getProviderWorkspaceTone(fallbackProvider, aiProvider),
      fallbackProvider,
      aiProvider,
      connect,
      ollamaConnection: createOllamaConnectionModel(providerId, summary, i18n),
      lmstudioConnection: createLmStudioConnectionModel(providerId, summary, i18n),
      webllmConnection: createWebLlmConnectionModel(
        providerId,
        summary,
        options,
        fallbackProvider?.webllmModelLoad ?? null,
        i18n,
      ),
    } satisfies ProviderWorkspaceConfigItemModel;
  });

  const cards = configItems.map((item) => {
    const selectionBlock = getProviderWorkspaceSelectionBlock({
      providerId: item.providerId,
      summary,
    });
    const connected = isProviderConnected({
      fallbackProvider: item.fallbackProvider,
      aiProvider: item.aiProvider,
      connect: item.connect,
    });

    return {
      providerId: item.providerId,
      label: item.label,
      description: item.description,
      badges: item.badges,
      statusLabel: item.statusLabel,
      statusTone: item.statusTone,
      connectLabel: connected
        ? i18n.t("provider.connection.connected")
        : i18n.t("provider.connection.connect"),
      disconnectLabel: i18n.t("provider.connection.disconnect"),
      connectKind: item.connect.kind,
      connected,
      isSelectedFallback: item.fallbackProvider?.isSelected ?? false,
      selectable: selectionBlock.selectable,
      disabledReason: selectionBlock.disabledReason,
      hasFallbackConfig: Boolean(item.fallbackProvider),
      hasAiConfig: Boolean(item.aiProvider),
    } satisfies ProviderWorkspaceCardModel;
  });

  return {
    selectedProviderId:
      cards.find((card) => card.isSelectedFallback)?.providerId ?? cards[0]?.providerId ?? "",
    cards,
    configItems,
  };
}

export function buildSettingsPageModel(
  summary: AppSettingsSummary,
  options: BuildSettingsPageModelOptions = {},
): SettingsPageModel {
  const i18n = options.i18n ?? DEFAULT_DASHBOARD_TRANSLATOR;
  const themeOptions: SearchableSelectOption[] = THEME_OPTIONS.map((option) => ({
    value: option.value,
    label: i18n.t(
      option.value === "system"
        ? "settings.option.theme.system"
        : option.value === "light"
          ? "settings.option.theme.light"
          : "settings.option.theme.dark",
    ),
    keywords:
      option.value === "system" ? ["auto", "os", "appearance"] : [option.value, "appearance"],
  }));

  const startupBehaviorOptions: SearchableSelectOption[] = START_BEHAVIOR_OPTIONS.map((option) => ({
    value: option.value,
    label: i18n.t(
      option.value === "lite"
        ? "settings.option.startup.lite"
        : option.value === "auto"
          ? "settings.option.startup.auto"
          : "settings.option.startup.enhanced",
    ),
    keywords:
      option.value === "lite"
        ? ["minimal", "lightweight"]
        : option.value === "auto"
          ? ["adaptive", "balanced"]
          : ["eager", "warmup", "quality"],
  }));

  const detectionOptions: SearchableSelectOption[] = [
    {
      value: "relaxed",
      label: i18n.t("settings.option.detection.relaxed"),
      keywords: ["faster", "lenient"],
    },
    {
      value: "balanced",
      label: i18n.t("settings.option.detection.balanced"),
      keywords: ["default", "recommended"],
    },
    {
      value: "strict",
      label: i18n.t("settings.option.detection.strict"),
      keywords: ["conservative", "careful"],
    },
  ];

  const normalizationOptions: SearchableSelectOption[] = [
    {
      value: "smart",
      label: i18n.t("settings.option.normalization.smart"),
      keywords: ["recommended", "normalized"],
    },
    {
      value: "exact",
      label: i18n.t("settings.option.normalization.exact"),
      keywords: ["strict", "full locale"],
    },
    {
      value: "base-locale",
      label: i18n.t("settings.option.normalization.base"),
      keywords: ["language only", "variants"],
    },
  ];

  const defaultPageBehaviorOptions: SearchableSelectOption[] = [
    {
      value: "unavailable-only",
      label: i18n.t("settings.option.behavior.unavailable"),
      keywords: ["recommended", "native-first"],
    },
    {
      value: "ask-first",
      label: i18n.t("settings.option.behavior.ask"),
      keywords: ["confirm", "prompt"],
    },
    {
      value: "always-switch",
      label: i18n.t("settings.option.behavior.always"),
      keywords: ["automatic", "aggressive"],
    },
    {
      value: "manual-only",
      label: i18n.t("settings.option.behavior.manual"),
      keywords: ["never auto", "hands-on"],
    },
  ];

  const targetLanguageOptions = getLocalizedCommonLanguageOptions(i18n);
  const sourceLanguageOptions = [
    { code: "auto", label: i18n.t("language.auto") },
    ...targetLanguageOptions,
  ];
  const systemProviders = summary.providers.filter((provider) => provider.kind === "system");
  const managedProviders = summary.providers.filter((provider) => provider.kind === "provider");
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
  const providerGroups = createFallbackProviderGroups(summary, options, i18n);
  const providerWorkspace = createProviderWorkspace(summary, providerGroups, options, i18n);
  const blockingChecklistItems = summary.runtime.releaseChecklist.filter(
    (item) => item.status === "blocked",
  );
  const reviewChecklistItems = summary.runtime.releaseChecklist.filter(
    (item) => item.status === "needs-review",
  );
  const fallbackProviderConfigFields = summary.fallbackProviderConfigFields.map((field) => {
    const selectOptions = getProviderConfigFieldSelectOptions(
      field,
      summary.settings.fallbackTranslation.selection.selectedProviderId,
      summary,
      options,
    );

    return {
      ...field,
      control: getProviderConfigFieldControl(field, selectOptions),
      hint: getProviderConfigFieldHint(field, i18n),
      placeholder: getProviderConfigFieldPlaceholder(field, i18n),
      selectOptions,
    };
  });

  return {
    readinessLabel: getReadinessLabel(summary, i18n),
    basic: createBasicSettingsModel(summary, sourceLanguageOptions, targetLanguageOptions, i18n),
    general: {
      defaultTargetLanguage: summary.settings.defaultTargetLanguage,
      themePreference: summary.settings.themePreference,
      startupMode: summary.settings.startupMode,
      nativeFirst: summary.settings.nativeFirst,
      autoSwitchToDefaultLanguage: summary.settings.autoSwitchToDefaultLanguage,
      themeOptions,
      startupBehaviorOptions,
      languageOptions: targetLanguageOptions,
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
      selectedProviderName:
        selectedFallbackProvider?.name ??
        summary.fallbackProviderDefinition?.name ??
        i18n.t("settings.provider.notSelected"),
      fallbackProviderOptions,
      providerGroups,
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
    providerWorkspace,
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
      startupMode: summary.settings.startupMode,
      startupBehaviorOptions,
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
