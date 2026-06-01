import {
  COMMON_LANGUAGE_OPTIONS,
  START_BEHAVIOR_OPTIONS,
  THEME_OPTIONS,
  type AppSettingsSummary,
} from "./app-settings-summary";
import type { SearchableSelectOption } from "../components/controls/SearchableSelect.types";
import type { WebLlmModelOption } from "~/lib/domains/ai/webllm-catalog";
import type { StoredWebLlmRuntimeState } from "~/lib/domains/ai/types";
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
  getTranslationProviderDefinition,
  getTranslationProviderPresentation,
  TRANSLATION_PROVIDER_GROUPS,
  type TranslationProviderGroupId,
} from "~/lib/domains/translation/provider-definitions";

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
    control: "input" | "select" | "switch";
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
  selectable: boolean;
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

function formatWebLlmSizeLabel(vramMb: number): string {
  if (!Number.isFinite(vramMb) || vramMb <= 0) {
    return "Size unavailable";
  }

  if (vramMb >= 1024) {
    const value = vramMb / 1024;
    return `${value >= 10 ? value.toFixed(0) : value.toFixed(1)} GB`;
  }

  return `${Math.round(vramMb)} MB`;
}

function formatWebLlmContextLabel(contextWindow: number): string {
  if (!Number.isFinite(contextWindow) || contextWindow <= 0) {
    return "Context unavailable";
  }

  return `${contextWindow.toLocaleString("en-US")} token context`;
}

function resolveWebLlmConnectionModelOptions(input: {
  selectedModel: string;
  runtimeModel: string;
  cachedModels: readonly string[];
  options: BuildSettingsPageModelOptions;
}): WebLlmModelOption[] {
  const modelMap = new Map<string, WebLlmModelOption>();

  for (const option of input.options.webllmModelOptions ?? []) {
    modelMap.set(option.value, option);
  }

  for (const model of [input.selectedModel, input.runtimeModel, ...input.cachedModels]) {
    const normalizedModel = model.trim();
    if (normalizedModel && !modelMap.has(normalizedModel)) {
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
): "input" | "select" | "switch" {
  if (field.type === "boolean") {
    return "switch";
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
    hint: getProviderConfigFieldHint(fieldWithValue),
    placeholder: getProviderConfigFieldPlaceholder(fieldWithValue),
    selectOptions,
  };
}

function createProviderConfigFieldModels(
  providerId: TranslationProviderId,
  summary: AppSettingsSummary,
  options: BuildSettingsPageModelOptions,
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

function createBasicSettingsModel(
  summary: AppSettingsSummary,
  sourceLanguageOptions: Array<{ code: string; label: string }>,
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
      targetLanguageOptions: COMMON_LANGUAGE_OPTIONS,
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
        selectedProvider?.name ?? summary.fallbackProviderDefinition?.name ?? "Not selected",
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

function createWebLlmConnectionModel(
  providerId: string,
  summary: AppSettingsSummary,
  options: BuildSettingsPageModelOptions,
  runtimeLoad: WebLlmFallbackModelLoad | null,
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
  const modelOptions = resolveWebLlmConnectionModelOptions({
    selectedModel,
    runtimeModel,
    cachedModels,
    options,
  });

  return {
    selectedModel,
    runtimeModel,
    discoverUrl: WEBLLM_DISCOVER_URL,
    models: modelOptions.map((option) => ({
      value: option.value,
      label: option.label,
      sizeLabel: formatWebLlmSizeLabel(option.vram),
      contextLabel: formatWebLlmContextLabel(option.contextWindow),
      cached: cachedModelSet.has(option.value),
      selected: option.value === selectedModel,
      runtimeSelected: option.value === runtimeModel,
      selectable: runtimeLoad?.busy !== true,
      ...getWebLlmConnectionAction(option, runtimeLoad),
    })),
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
    configFields: createProviderConfigFieldModels(providerId, summary, options),
    webllmModelLoad: createProviderWebLlmModelLoad(providerId, summary),
    wasmNmtModelLoad: createProviderWasmNmtModelLoad(providerId, summary),
  };
}

function createFallbackProviderGroups(
  summary: AppSettingsSummary,
  options: BuildSettingsPageModelOptions,
): FallbackProviderGroupModel[] {
  const providers = summary.providers
    .map((provider) => createFallbackProviderCardModel(provider, summary, options))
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
      label: group.groupLabel,
      description: group.groupDescription,
      providers: groupsById.get(group.groupId) ?? [],
    }))
    .filter((group) => group.providers.length > 0);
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
): string {
  if (fallbackProvider) {
    return fallbackProvider.state.replace(/-/g, " ");
  }

  if (aiProvider) {
    return aiProvider.healthStatus.replace(/-/g, " ");
  }

  return "unknown";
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
    apiEndpointDescription:
      "Ollama server API endpoint. The extension stores the server root internally.",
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
        label: "Running models",
        icon: "bot",
        models: summary.ollama.runningModels.map((model) =>
          normalizeOllamaConnectionItem(model, selectedModel, selectable),
        ),
        emptyWhenReachable: "Ollama is connected, but no models are currently running.",
        emptyWhenUnavailable: "Start Ollama and refresh status to inspect running models.",
        showDeleteAction: false,
      },
      {
        id: "downloaded",
        label: "Downloaded models",
        icon: "hard-drive",
        models: summary.ollama.downloadedModels.map((model) =>
          normalizeOllamaConnectionItem(model, selectedModel, selectable),
        ),
        emptyWhenReachable: "No downloaded models were reported by Ollama.",
        emptyWhenUnavailable: "Start Ollama and refresh status to inspect downloaded models.",
        showDeleteAction: true,
      },
    ],
    discoverUrl: "https://ollama.com/library",
  };
}

function createLmStudioConnectionModel(
  providerId: string,
  summary: AppSettingsSummary,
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
    apiEndpointDescription:
      "LM Studio native v1 REST API endpoint. The extension stores the server root internally.",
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
        label: "Available models",
        icon: "hard-drive",
        models,
        emptyWhenReachable: "LM Studio is connected, but no models were reported by the v1 API.",
        emptyWhenUnavailable:
          "Start LM Studio, enable the Local Server switch, and refresh status to inspect models.",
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
}): ProviderWorkspaceConnectModel {
  const fallbackApiKeyField = getFallbackApiKeyField(input.fallbackProvider);
  const fallbackApiKeyValue = String(fallbackApiKeyField?.value ?? "");

  if (isLocalServerProvider(input.providerId) && hasConfigurableEndpoint(input.fallbackProvider)) {
    return {
      kind: "local-server",
      title: `Connect ${input.label}`,
      description: `${input.label} is connected by checking whether its local server is running. Start ${input.label} locally, then check again.`,
      primaryLabel: "Check local server",
      hasCredential: input.localServerConnected,
    };
  }

  if (input.aiProvider?.transport === "http-api") {
    const credential = input.aiProvider.credential;
    const supportsOAuth = input.aiProvider.id === "openai";
    return {
      kind: "ai-api-key",
      title: `Connect ${input.label}`,
      description: supportsOAuth
        ? `${input.label} can connect with OpenAI OAuth or a provider-specific API key.`
        : `${input.label} uses a provider-specific API key for model gateway requests.`,
      primaryLabel: supportsOAuth ? "Continue with OpenAI" : "Continue",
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
      title: `Connect ${input.label}`,
      description: `${input.label} requires an API key before it can run as a translation provider.`,
      primaryLabel: "Continue",
      hasCredential: Boolean(fallbackApiKeyValue.trim()),
      fallbackApiKeyValue,
    };
  }

  if (input.fallbackProvider?.webllmModelLoad || input.fallbackProvider?.wasmNmtModelLoad) {
    return {
      kind: "runtime",
      title: `Connect ${input.label}`,
      description: `${input.label} loads its local runtime script when you connect it. Model download is available after the provider is connected.`,
      primaryLabel: "Connect",
      hasCredential: input.runtimeConnected,
    };
  }

  if (hasConfigurableEndpoint(input.fallbackProvider)) {
    return {
      kind: "endpoint",
      title: `Connect ${input.label}`,
      description: `${input.label} connects through endpoint and model settings in the provider configuration.`,
      primaryLabel: "Continue",
      hasCredential: input.localServerConnected || input.fallbackProvider?.state === "ready",
    };
  }

  return {
    kind: "none",
    title: input.label,
    description: `${input.label} does not require a separate connection flow.`,
    primaryLabel: "Continue",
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

function createProviderWorkspace(
  summary: AppSettingsSummary,
  fallbackProviderGroups: FallbackProviderGroupModel[],
  options: BuildSettingsPageModelOptions,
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
      (aiProvider ? `Catalog-backed provider ${aiProvider.label}.` : providerId);
    const badges = [
      ...(fallbackProvider?.badges ?? []),
      aiProvider?.catalogSource,
      aiProvider?.transport,
      aiProvider?.credential.authMode === "oauth" || aiProvider?.credential.hasOAuth
        ? "OAuth"
        : undefined,
      aiProvider?.credential.hasApiKey ? "API key" : undefined,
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
    });

    return {
      providerId,
      label,
      description,
      badges,
      statusLabel: getProviderWorkspaceStatusLabel(fallbackProvider, aiProvider),
      statusTone: getProviderWorkspaceTone(fallbackProvider, aiProvider),
      fallbackProvider,
      aiProvider,
      connect,
      ollamaConnection: createOllamaConnectionModel(providerId, summary),
      lmstudioConnection: createLmStudioConnectionModel(providerId, summary),
      webllmConnection: createWebLlmConnectionModel(
        providerId,
        summary,
        options,
        fallbackProvider?.webllmModelLoad ?? null,
      ),
    } satisfies ProviderWorkspaceConfigItemModel;
  });

  const cards = configItems.map((item) => {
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
      connectLabel: connected ? "Connected" : "Connect",
      disconnectLabel: "Disconnect",
      connectKind: item.connect.kind,
      connected,
      isSelectedFallback: item.fallbackProvider?.isSelected ?? false,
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
  const themeOptions: SearchableSelectOption[] = THEME_OPTIONS.map((option) => ({
    value: option.value,
    label: option.label,
    keywords:
      option.value === "system" ? ["auto", "os", "appearance"] : [option.value, "appearance"],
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
  const providerGroups = createFallbackProviderGroups(summary, options);
  const providerWorkspace = createProviderWorkspace(summary, providerGroups, options);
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
      hint: getProviderConfigFieldHint(field),
      placeholder: getProviderConfigFieldPlaceholder(field),
      selectOptions,
    };
  });

  return {
    readinessLabel: getReadinessLabel(summary),
    basic: createBasicSettingsModel(summary, sourceLanguageOptions),
    general: {
      defaultTargetLanguage: summary.settings.defaultTargetLanguage,
      themePreference: summary.settings.themePreference,
      startupMode: summary.settings.startupMode,
      nativeFirst: summary.settings.nativeFirst,
      autoSwitchToDefaultLanguage: summary.settings.autoSwitchToDefaultLanguage,
      themeOptions,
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
      selectedProviderName:
        selectedFallbackProvider?.name ??
        summary.fallbackProviderDefinition?.name ??
        "Not selected",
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
