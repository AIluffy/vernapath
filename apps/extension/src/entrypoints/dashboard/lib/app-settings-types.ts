import type { AiCatalogProvider, OpenAiCompatibleProviderConfig } from "~/lib/domains/ai/types";
import type { getMaskedAiCredentialState } from "~/lib/domains/ai/credentials";
import type { DashboardDiagnosticsSummary } from "~/lib/support/diagnostics/diagnostics-contract";
import type { ProviderSummary, RuntimeSummary } from "~/lib/support/observability/runtime-summary";
import type { AppSettingsSnapshot } from "~/lib/support/app-settings-snapshot";
import type { DefaultMode, StartupMode, ThemePreference } from "~/lib/domains/settings/store";
import type { TranslationProviderConfigField } from "~/lib/domains/translation/provider-config-schema";
import type { TranslationProviderId } from "~/lib/domains/translation/providers/base";
import type { FallbackTranslationMode } from "~/lib/domains/translation/selection";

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
  settings: AppSettingsSnapshot;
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
  webllmCachedModels: string[];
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
