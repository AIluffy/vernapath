import type { AiCatalogProvider, OpenAiCompatibleProviderConfig } from "~/lib/domains/ai/types";
import type { getMaskedAiCredentialState } from "~/lib/domains/ai/credentials";
import type { DashboardDiagnosticsSummary } from "~/lib/support/diagnostics/diagnostics-contract";
import type { ProviderSummary, RuntimeSummary } from "~/lib/support/observability/runtime-summary";
import type { AppSettingsSnapshot } from "~/lib/support/app-settings-snapshot";
import type { StartupMode, ThemePreference } from "~/lib/domains/settings/store";
import type { TranslationProviderConfigField } from "~/lib/domains/translation/provider-config-schema";
import type { TranslationProviderId } from "~/lib/domains/translation/providers/registry";
import type {
  OllamaModelMetadata,
  OllamaRunningModelMetadata,
} from "~/lib/domains/ai/providers/ollama";

interface LanguageOption {
  code: string;
  label: string;
}

interface ThemeOption {
  value: ThemePreference;
  label: string;
}

export interface AppSettingsSummary {
  settings: AppSettingsSnapshot;
  runtime: RuntimeSummary;
  providers: ProviderSummary[];
  activeProviderDefinition: AppSettingsTranslationProviderDefinition | null;
  activeProviderConfigFields: AppSettingsTranslationProviderConfigField[];
  ai: AppSettingsAiSummary;
  ollama: {
    baseUrl: string;
    port: string;
    autoDetect: boolean;
    reachable: boolean;
    modelOptions: string[];
    downloadedModels: OllamaModelMetadata[];
    runningModels: OllamaRunningModelMetadata[];
    selectedModel: string;
    detectedModel?: string;
    message: string;
  };
  lmstudio: {
    baseUrl: string;
    reachable: boolean;
    modelOptions: string[];
    selectedModel: string;
    detectedModel?: string;
    message: string;
  };
  webllmCachedModels: string[];
  diagnostics: {
    recentErrors: DashboardDiagnosticsSummary["recentErrors"];
    providerSummary: DashboardDiagnosticsSummary["providerSummary"];
    runtimeSummary: DashboardDiagnosticsSummary["runtimeSummary"];
    cacheStats: Array<{ key: string; value: string }>;
  };
}

interface AppSettingsTranslationProviderDefinition {
  id: TranslationProviderId;
  name: string;
  role: string;
  description: string;
  providerClass: string;
  badges: string[];
  configSchema: readonly TranslationProviderConfigField[];
}

interface AppSettingsTranslationProviderConfigField extends TranslationProviderConfigField {
  value: string | boolean | number;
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
