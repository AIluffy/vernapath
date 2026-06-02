<script lang="ts">
  import type { OpenAiCompatibleProviderConfig } from "~/lib/domains/ai/types";
  import type {
    CacheExperimentalModel,
    ProvidersExperimentalModel,
  } from "../../lib/settings-page-model";
  import type { StartupMode } from "~/lib/domains/settings/store";
  import CacheExperimentalSection from "./CacheExperimentalSection.svelte";
  import ProvidersExperimentalSection from "./ProvidersExperimentalSection.svelte";
  import {
    DEFAULT_DASHBOARD_TRANSLATOR,
    type DashboardTranslator,
  } from "../../lib/dashboard-i18n";

  interface Props {
    variant: "providers" | "cache";
    i18n?: DashboardTranslator;
    providersValue?: ProvidersExperimentalModel;
    cacheValue?: CacheExperimentalModel;
    mockTranslationEnabled?: boolean;
    onNativeFirstToggle?: (value: boolean) => void | Promise<void>;
    onOpenCurrentPageLauncherHint?: () => void | Promise<void>;
    onTestOllamaConnection?: () => void | Promise<void>;
    onRefreshOllamaModels?: () => void | Promise<void>;
    onInitializeWebLlm?: () => void | Promise<void>;
    onRetryWebLlm?: () => void | Promise<void>;
    onInitializeWasm?: () => void | Promise<void>;
    onRetryWasm?: () => void | Promise<void>;
    onClearWasmCaches?: () => void | Promise<void>;
    onReselectMockProvider?: () => void | Promise<void>;
    onRefreshAiCatalog?: () => void | Promise<void>;
    onAiSmallModelChange?: (value: string) => void | Promise<void>;
    onAiEnabledProvidersChange?: (value: string) => void | Promise<void>;
    onAiDisabledProvidersChange?: (value: string) => void | Promise<void>;
    onAiRetryCountChange?: (value: number) => void | Promise<void>;
    onAiTimeoutChange?: (value: number | false) => void | Promise<void>;
    onAiCatalogMaxAgeChange?: (value: number) => void | Promise<void>;
    onAiProviderEnabledChange?: (providerId: string, value: boolean) => void | Promise<void>;
    onAiCustomProviderChange?: (config: OpenAiCompatibleProviderConfig) => void | Promise<void>;
    onAiProviderBaseUrlChange?: (providerId: string, value: string) => void | Promise<void>;
    onAiProviderDefaultModelChange?: (providerId: string, value: string) => void | Promise<void>;
    onAiProviderApiKeyChange?: (providerId: string, value: string) => void | Promise<void>;
    onRefreshAiProviderHealth?: (providerId: string) => void | Promise<void>;
    onClearAiProviderApiKey?: (providerId: string) => void | Promise<void>;
    onRemoveAiCustomProvider?: (providerId: string) => void | Promise<void>;
    onOllamaAutoDetectChange?: (value: boolean) => void | Promise<void>;
    onStartupModeChange?: (value: StartupMode) => void | Promise<void>;
    onCacheEnabledChange?: (value: boolean) => void | Promise<void>;
    onRecipeCacheEnabledChange?: (value: boolean) => void | Promise<void>;
    onTranslationCacheEnabledChange?: (value: boolean) => void | Promise<void>;
    onRecipeCacheTtlChange?: (value: number) => void | Promise<void>;
    onMaxCacheEntriesChange?: (value: number) => void | Promise<void>;
    onOllamaHealthCheckIntervalChange?: (value: number) => void | Promise<void>;
    onWasmEnabledChange?: (value: boolean) => void | Promise<void>;
    onWasmAutoInitializeChange?: (value: boolean) => void | Promise<void>;
    onResetCapabilityCache?: () => void | Promise<void>;
    onResetRecipeCache?: () => void | Promise<void>;
    onResetTranslationCache?: () => void | Promise<void>;
    onResetProviderStates?: () => void | Promise<void>;
    onResetAllSettings?: () => void | Promise<void>;
  }

  let {
    variant,
    i18n = DEFAULT_DASHBOARD_TRANSLATOR,
    providersValue,
    cacheValue,
    mockTranslationEnabled = false,
    onNativeFirstToggle,
    onOpenCurrentPageLauncherHint,
    onTestOllamaConnection,
    onRefreshOllamaModels,
    onInitializeWebLlm,
    onRetryWebLlm,
    onInitializeWasm,
    onRetryWasm,
    onClearWasmCaches,
    onReselectMockProvider,
    onRefreshAiCatalog,
    onAiSmallModelChange,
    onAiEnabledProvidersChange,
    onAiDisabledProvidersChange,
    onAiRetryCountChange,
    onAiTimeoutChange,
    onAiCatalogMaxAgeChange,
    onAiProviderEnabledChange,
    onAiCustomProviderChange,
    onAiProviderBaseUrlChange,
    onAiProviderDefaultModelChange,
    onAiProviderApiKeyChange,
    onRefreshAiProviderHealth,
    onClearAiProviderApiKey,
    onRemoveAiCustomProvider,
    onOllamaAutoDetectChange,
    onStartupModeChange,
    onCacheEnabledChange,
    onRecipeCacheEnabledChange,
    onTranslationCacheEnabledChange,
    onRecipeCacheTtlChange,
    onMaxCacheEntriesChange,
    onOllamaHealthCheckIntervalChange,
    onWasmEnabledChange,
    onWasmAutoInitializeChange,
    onResetCapabilityCache,
    onResetRecipeCache,
    onResetTranslationCache,
    onResetProviderStates,
    onResetAllSettings,
  }: Props = $props();
</script>

{#if variant === "providers" && providersValue}
  <ProvidersExperimentalSection
    value={providersValue}
    {mockTranslationEnabled}
    {onNativeFirstToggle}
    {onOpenCurrentPageLauncherHint}
    {onTestOllamaConnection}
    {onRefreshOllamaModels}
    {onInitializeWebLlm}
    {onRetryWebLlm}
    {onInitializeWasm}
    {onRetryWasm}
    {onClearWasmCaches}
    {onReselectMockProvider}
    {onRefreshAiCatalog}
    {onAiSmallModelChange}
    {onAiEnabledProvidersChange}
    {onAiDisabledProvidersChange}
    {onAiRetryCountChange}
    {onAiTimeoutChange}
    {onAiCatalogMaxAgeChange}
    {onAiProviderEnabledChange}
    {onAiCustomProviderChange}
    {onAiProviderBaseUrlChange}
    {onAiProviderDefaultModelChange}
    {onAiProviderApiKeyChange}
    {onRefreshAiProviderHealth}
    {onClearAiProviderApiKey}
    {onRemoveAiCustomProvider}
    {onOllamaAutoDetectChange}
  />
{:else if variant === "cache" && cacheValue}
  <CacheExperimentalSection
    value={cacheValue}
    {i18n}
    {onStartupModeChange}
    {onCacheEnabledChange}
    {onRecipeCacheEnabledChange}
    {onTranslationCacheEnabledChange}
    {onRecipeCacheTtlChange}
    {onMaxCacheEntriesChange}
    {onOllamaHealthCheckIntervalChange}
    {onWasmEnabledChange}
    {onWasmAutoInitializeChange}
    {onResetCapabilityCache}
    {onResetRecipeCache}
    {onResetTranslationCache}
    {onResetProviderStates}
    {onResetAllSettings}
  />
{/if}
