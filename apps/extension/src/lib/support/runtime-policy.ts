import type { AiSettings } from "~/lib/domains/ai/types";
import { getAiSettings } from "~/lib/domains/ai/settings-store";
import { getSettings, type SettingsState } from "~/lib/domains/settings/store";
import {
  getTranslationSettings,
  type TranslationSettings,
} from "~/lib/domains/translation/settings-store";
import {
  DEFAULT_TRANSLATION_PROVIDER_SETTINGS,
  getTranslationProviderConfig,
  getExecutableTranslationProviderIds,
} from "~/lib/domains/translation/selection";
import { DEFAULT_OLLAMA_BASE_URL } from "~/lib/domains/translation/provider-definitions";
import type {
  TranslationProviderId,
  TranslationTransport,
} from "~/lib/domains/translation/providers/registry";
import type { SystemTuning, UserSettings } from "~/lib/domains/settings";

export interface RuntimePolicySettings extends SettingsState, TranslationSettings {
  ai: AiSettings;
}

export interface ResolvedRuntimePolicy {
  nativeLanguage: {
    sourceLanguage: string;
    defaultTargetLanguage: string;
    nativeFirst: boolean;
    autoSwitchToDefaultLanguage: boolean;
    defaultPageBehavior: UserSettings["defaultPageBehavior"];
    detectionStrictness: SystemTuning["detectionStrictness"];
    localeNormalizationStrategy: SystemTuning["localeNormalizationStrategy"];
  };
  translation: {
    activeProviderId: TranslationProviderId;
    selectedModel?: string;
    executableProviderIds: TranslationProviderId[];
    llmRecipeAssistEnabled: boolean;
    minConfidenceForSkippingLlm: number;
    recipeCacheEnabled: boolean;
    recipeCacheTtlHours: number;
    autoVerify: boolean;
    autoFallback: boolean;
    qualityStrategy: SystemTuning["qualityStrategy"];
    maxRetry: number;
    allowRecipeAutoPromote: boolean;
    disabledRecipeHosts: string[];
  };
  diagnostics: {
    debug: boolean;
    diagnosticsEnabled: boolean;
    performanceTracingEnabled: boolean;
    cacheEnabled: boolean;
    translationCacheEnabled: boolean;
    maxRecentLogs: number;
    maxCacheEntries: number;
  };
  providerRuntime: {
    startupMode: SystemTuning["startupMode"];
    ollamaHealthCheckIntervalMinutes: number;
    ai: AiSettings;
    translationProviderConfigs: typeof DEFAULT_TRANSLATION_PROVIDER_SETTINGS.providerConfigs;
    ollama: {
      baseUrl: string;
      preferredModel: string;
      autoDetect: boolean;
      transport?: TranslationTransport;
    };
    webllm: {
      enabled: boolean;
      autoWarmup: boolean;
      preferredModel: string;
      transport?: TranslationTransport;
    };
    wasmNmt: {
      enabled: boolean;
      autoInitialize: boolean;
      transport?: TranslationTransport;
    };
  };
  user: {
    themePreference: UserSettings["themePreference"];
    sourceLanguage: string;
    defaultTargetLanguage: string;
  };
}

export function resolveRuntimePolicy(settings: RuntimePolicySettings): ResolvedRuntimePolicy {
  const ollamaConfig = getTranslationProviderConfig(settings.translationProvider, "ollama");
  const webllmConfig = getTranslationProviderConfig(settings.translationProvider, "webllm");
  const wasmNmtConfig = getTranslationProviderConfig(settings.translationProvider, "wasm-nmt");

  return {
    nativeLanguage: {
      sourceLanguage: settings.sourceLanguage,
      defaultTargetLanguage: settings.defaultTargetLanguage,
      nativeFirst: settings.nativeFirst,
      autoSwitchToDefaultLanguage: settings.autoSwitchToDefaultLanguage,
      defaultPageBehavior: settings.defaultPageBehavior,
      detectionStrictness: settings.detectionStrictness,
      localeNormalizationStrategy: settings.localeNormalizationStrategy,
    },
    translation: {
      activeProviderId: settings.translationProvider.selection.activeProviderId,
      selectedModel: settings.translationProvider.selection.selectedModel,
      executableProviderIds: getExecutableTranslationProviderIds(settings.translationProvider),
      llmRecipeAssistEnabled: settings.llmRecipeAssistEnabled,
      minConfidenceForSkippingLlm: settings.minConfidenceForSkippingLlm,
      recipeCacheEnabled: settings.recipeCacheEnabled,
      recipeCacheTtlHours: settings.recipeCacheTtlHours,
      autoVerify: settings.autoVerify,
      autoFallback: settings.autoFallback,
      qualityStrategy: settings.qualityStrategy,
      maxRetry: settings.maxRetry,
      allowRecipeAutoPromote: settings.allowRecipeAutoPromote,
      disabledRecipeHosts: settings.disabledRecipeHosts,
    },
    diagnostics: {
      debug: settings.debug,
      diagnosticsEnabled: settings.diagnosticsEnabled,
      performanceTracingEnabled: settings.performanceTracingEnabled,
      cacheEnabled: settings.cacheEnabled,
      translationCacheEnabled: settings.translationCacheEnabled,
      maxRecentLogs: settings.maxRecentLogs,
      maxCacheEntries: settings.maxCacheEntries,
    },
    providerRuntime: {
      startupMode: settings.startupMode,
      ollamaHealthCheckIntervalMinutes: settings.ollamaHealthCheckIntervalMinutes,
      ai: settings.ai,
      translationProviderConfigs: settings.translationProvider.providerConfigs,
      ollama: {
        baseUrl: ollamaConfig.baseUrl ?? DEFAULT_OLLAMA_BASE_URL,
        preferredModel: ollamaConfig.model ?? "",
        autoDetect: true,
        transport: ollamaConfig.transport,
      },
      webllm: {
        enabled: webllmConfig.enabled !== false,
        autoWarmup: webllmConfig.loadPolicy === "eager",
        preferredModel: webllmConfig.model ?? "",
        transport: webllmConfig.transport,
      },
      wasmNmt: {
        enabled: wasmNmtConfig.enabled !== false,
        autoInitialize: wasmNmtConfig.loadPolicy === "eager",
        transport: wasmNmtConfig.transport,
      },
    },
    user: {
      themePreference: settings.themePreference,
      sourceLanguage: settings.sourceLanguage,
      defaultTargetLanguage: settings.defaultTargetLanguage,
    },
  };
}

export async function getRuntimePolicySettings(): Promise<RuntimePolicySettings> {
  const [settings, translationSettings, ai] = await Promise.all([
    getSettings(),
    getTranslationSettings(),
    getAiSettings(),
  ]);

  return {
    ...settings,
    ...translationSettings,
    ai,
  };
}

export async function getResolvedRuntimePolicy(): Promise<ResolvedRuntimePolicy> {
  return resolveRuntimePolicy(await getRuntimePolicySettings());
}
