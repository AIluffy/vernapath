<script lang="ts">
  import type { CacheExperimentalModel } from "../../lib/settings-page-model";
  import type { StartupMode } from "~/lib/domains/settings/store";
  import ExperimentalSection from "./ExperimentalSection.svelte";
  import {
    DEFAULT_DASHBOARD_TRANSLATOR,
    type DashboardTranslator,
  } from "../../lib/dashboard-i18n";

  interface Props {
    value: CacheExperimentalModel;
    i18n?: DashboardTranslator;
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
    value,
    i18n = DEFAULT_DASHBOARD_TRANSLATOR,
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

<ExperimentalSection
  variant="cache"
  cacheValue={value}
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
