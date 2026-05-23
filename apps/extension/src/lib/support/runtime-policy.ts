import type { AiSettings } from "~/lib/domains/ai/types";
import { getAiSettings } from "~/lib/domains/ai/settings-store";
import { getSettings, type SettingsState } from "~/lib/domains/settings/store";
import {
  getTranslationSettings,
  type TranslationSettings,
} from "~/lib/domains/translation/settings-store";
import {
  DEFAULT_FALLBACK_TRANSLATION_SETTINGS,
  getFallbackProviderConfig,
  getFallbackProviderPriority,
  type FallbackTranslationMode,
} from "~/lib/domains/translation/selection";
import type {
  TranslationProviderId,
  TranslationTransport,
} from "~/lib/domains/translation/providers/base";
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
    showFloatingSwitcher: boolean;
    detectionStrictness: SystemTuning["detectionStrictness"];
    localeNormalizationStrategy: SystemTuning["localeNormalizationStrategy"];
  };
  translation: {
    fallbackMode: FallbackTranslationMode;
    selectedProviderId: TranslationProviderId;
    selectedModel?: string;
    providerPriority: TranslationProviderId[];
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
    fallbackProviderConfigs: typeof DEFAULT_FALLBACK_TRANSLATION_SETTINGS.providerConfigs;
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
    defaultMode: UserSettings["defaultMode"];
    sourceLanguage: string;
    defaultTargetLanguage: string;
  };
}

export function resolveRuntimePolicy(settings: RuntimePolicySettings): ResolvedRuntimePolicy {
  const ollamaConfig = getFallbackProviderConfig(settings.fallbackTranslation, "ollama");
  const webllmConfig = getFallbackProviderConfig(settings.fallbackTranslation, "webllm");
  const wasmNmtConfig = getFallbackProviderConfig(settings.fallbackTranslation, "wasm-nmt");

  return {
    nativeLanguage: {
      sourceLanguage: settings.sourceLanguage,
      defaultTargetLanguage: settings.defaultTargetLanguage,
      nativeFirst: settings.nativeFirst,
      autoSwitchToDefaultLanguage: settings.autoSwitchToDefaultLanguage,
      defaultPageBehavior: settings.defaultPageBehavior,
      showFloatingSwitcher: settings.showFloatingSwitcher,
      detectionStrictness: settings.detectionStrictness,
      localeNormalizationStrategy: settings.localeNormalizationStrategy,
    },
    translation: {
      fallbackMode: settings.fallbackTranslation.mode,
      selectedProviderId: settings.fallbackTranslation.selection.selectedProviderId,
      selectedModel: settings.fallbackTranslation.selection.selectedModel,
      providerPriority: getFallbackProviderPriority(settings.fallbackTranslation),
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
      fallbackProviderConfigs: settings.fallbackTranslation.providerConfigs,
      ollama: {
        baseUrl: settings.ollamaBaseUrl,
        preferredModel: settings.preferredOllamaModel,
        autoDetect: settings.ollamaAutoDetect,
        transport: ollamaConfig.transport,
      },
      webllm: {
        enabled: settings.webllmEnabled,
        autoWarmup: settings.webllmAutoWarmup,
        preferredModel: settings.preferredWebllmModel,
        transport: webllmConfig.transport,
      },
      wasmNmt: {
        enabled: settings.wasmNmtEnabled,
        autoInitialize: settings.wasmNmtAutoInitialize,
        transport: wasmNmtConfig.transport,
      },
    },
    user: {
      themePreference: settings.themePreference,
      defaultMode: settings.defaultMode,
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
