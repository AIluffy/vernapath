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

export interface LanguageOption {
  code: string;
  label: string;
}

export interface ThemeOption {
  value: ThemePreference;
  label: string;
}

export interface WebLlmModelPreset {
  id: "lite" | "balanced" | "quality";
  label: string;
  model: string;
  description: string;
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

export interface AppSettingsTranslationProviderDefinition {
  id: TranslationProviderId;
  name: string;
  role: string;
  description: string;
  providerClass: string;
  badges: string[];
  configSchema: readonly TranslationProviderConfigField[];
}

export interface AppSettingsTranslationProviderConfigField extends TranslationProviderConfigField {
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

export const WEBLLM_MODEL_PRESETS: WebLlmModelPreset[] = [
  {
    id: "lite",
    label: "Lite",
    model: "Qwen2.5-0.5B-Instruct-q4f16_1-MLC",
    description: "Smallest translation-capable multilingual local model.",
  },
  {
    id: "balanced",
    label: "Balanced",
    model: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
    description: "Recommended default for local translation quality and responsiveness.",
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
