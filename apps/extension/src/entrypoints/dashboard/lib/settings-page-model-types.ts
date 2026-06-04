import type { SearchableSelectOption } from "../components/controls/SearchableSelect.types";
import type { WebLlmModelOption } from "~/lib/domains/ai/webllm-catalog";
import type { StoredWebLlmRuntimeState } from "~/lib/domains/ai/types";
import type {
  WasmNmtRuntimeLoadModel,
  WebLlmRuntimeLoadModel,
} from "~/lib/support/observability/runtime-load-models";
import type {
  DefaultPageBehavior,
  DetectionStrictness,
  LocaleNormalizationStrategy,
  StartupMode,
  ThemePreference,
} from "~/lib/domains/settings/store";
import type { AppSettingsSummary } from "./app-settings-summary";
import type { TranslationProviderId } from "~/lib/domains/translation/providers/base";
import type { TranslationProviderGroupId } from "~/lib/domains/translation/provider-definitions";
import type { DashboardTranslator } from "./dashboard-i18n";
import type { StatusTone } from "./status-display";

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

export type ProviderWorkspaceTone = StatusTone;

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
  health: DiagnosticsHealthModel;
  debug: boolean;
  diagnosticsEnabled: boolean;
  performanceTracingEnabled: boolean;
  maxRecentLogs: number;
}

export type DiagnosticsHealthState = "ok" | "issue" | "checking";

export interface DiagnosticsHealthModel {
  state: DiagnosticsHealthState;
  statusLabel: string;
  issueCount: number;
  issueLabel: string;
  checks: DiagnosticsCheckItemModel[];
  issues: DiagnosticsIssueModel[];
  recentLogs: DiagnosticsLogItemModel[];
}

export interface DiagnosticsCheckItemModel {
  id: string;
  title: string;
  description: string;
  statusLabel: string;
  statusTone: StatusTone;
  actionLabel?: string;
  detail?: string;
}

export interface DiagnosticsIssueModel {
  id: string;
  title: string;
  description: string;
  statusLabel: string;
  statusTone: StatusTone;
  primaryActionLabel?: string;
  detail?: string;
}

export interface DiagnosticsLogItemModel {
  id: string;
  title: string;
  description: string;
  level: string;
  createdAt: string;
  detail?: string;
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
  cacheStats: {
    capabilityEntries?: number;
    recipeEntries?: number;
    translationEntries?: number;
    lastClearedAt?: string;
  };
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
