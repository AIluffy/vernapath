<script lang="ts">
  import SearchableSelect from "../controls/SearchableSelect.svelte";
  import SettingRow from "../SettingRow.svelte";
  import SettingSection from "../SettingSection.svelte";
  import StatusBadge from "../StatusBadge.svelte";
  import ToggleSwitch from "../ToggleSwitch.svelte";
  import type { CacheExperimentalModel } from "../../lib/settings-page-model";
  import type { StartupMode } from "~/lib/domains/settings/store";
  import type { StatusTone } from "../../lib/status-display";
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
  }: Props = $props();

  function getToggleAriaLabel(checked: boolean): string {
    return i18n.t(checked ? "settings.toggle.disable" : "settings.toggle.enable");
  }

  function getStatusLabel(enabled: boolean): string {
    return i18n.t(enabled ? "settings.cache.status.enabled" : "settings.cache.status.disabled");
  }

  function getStatusTone(enabled: boolean): StatusTone {
    return enabled ? "success" : "neutral";
  }

  function formatEntryCount(count: number | undefined): string {
    return typeof count === "number"
      ? i18n.t("settings.cache.entries", { count })
      : i18n.t("settings.cache.notMeasured");
  }

  async function resetAllCaches() {
    await onResetTranslationCache?.();
    await onResetCapabilityCache?.();
    await onResetRecipeCache?.();
  }
</script>

<SettingSection
  title={i18n.t("settings.cache.overview.title")}
  description={i18n.t("settings.cache.overview.description")}
>
  <SettingRow
    title={i18n.t("settings.cache.overview.translation.title")}
    description={i18n.t("settings.cache.overview.translation.description")}
  >
    <div class="settings-status-inline">
      <span>{formatEntryCount(value.cacheStats.translationEntries)}</span>
      <StatusBadge
        label={getStatusLabel(value.translationCacheEnabled)}
        tone={getStatusTone(value.translationCacheEnabled)}
      />
    </div>
  </SettingRow>

  <SettingRow
    title={i18n.t("settings.cache.overview.config.title")}
    description={i18n.t("settings.cache.overview.config.description")}
  >
    <div class="settings-status-inline">
      <span>{formatEntryCount(value.cacheStats.recipeEntries)}</span>
      <StatusBadge
        label={getStatusLabel(value.recipeCacheEnabled)}
        tone={getStatusTone(value.recipeCacheEnabled)}
      />
    </div>
  </SettingRow>

  <SettingRow
    title={i18n.t("settings.cache.overview.capability.title")}
    description={i18n.t("settings.cache.overview.capability.description")}
  >
    <div class="settings-status-inline">
      <span>{formatEntryCount(value.cacheStats.capabilityEntries)}</span>
      <StatusBadge
        label={getStatusLabel(value.cacheEnabled)}
        tone={getStatusTone(value.cacheEnabled)}
      />
    </div>
  </SettingRow>

  <SettingRow
    title={i18n.t("settings.cache.overview.lastCleared.title")}
    description={i18n.t("settings.cache.overview.lastCleared.description")}
  >
    <span class="settings-muted-value">
      {value.cacheStats.lastClearedAt ?? i18n.t("settings.cache.notMeasured")}
    </span>
  </SettingRow>
</SettingSection>

<SettingSection
  title={i18n.t("settings.cache.actions.title")}
  description={i18n.t("settings.cache.actions.description")}
>
  {#if onResetTranslationCache}
    <SettingRow
      title={i18n.t("settings.cache.reset.translation")}
      description={i18n.t("settings.cache.actions.translation.description")}
    >
      <button
        class="settings-action-button settings-action-button--secondary"
        type="button"
        onclick={() => onResetTranslationCache?.()}
      >
        {i18n.t("settings.cache.reset.translation")}
      </button>
    </SettingRow>
  {/if}

  {#if onResetTranslationCache && onResetCapabilityCache && onResetRecipeCache}
    <SettingRow
      title={i18n.t("settings.cache.reset.allCaches")}
      description={i18n.t("settings.cache.actions.all.description")}
    >
      <button
        class="settings-action-button settings-action-button--danger"
        type="button"
        onclick={resetAllCaches}
      >
        {i18n.t("settings.cache.reset.allCaches")}
      </button>
    </SettingRow>
  {/if}

  {#if onResetProviderStates}
    <SettingRow
      title={i18n.t("settings.cache.reset.providerStates")}
      description={i18n.t("settings.cache.actions.runtime.description")}
    >
      <button
        class="settings-action-button settings-action-button--danger"
        type="button"
        onclick={() => onResetProviderStates?.()}
      >
        {i18n.t("settings.cache.reset.providerStates")}
      </button>
    </SettingRow>
  {/if}
</SettingSection>

<SettingSection
  title={i18n.t("settings.cache.runtime.title")}
  description={i18n.t("settings.cache.runtime.description")}
>
  <SettingRow
    title={i18n.t("settings.cache.startup.title")}
    description={i18n.t("settings.cache.startup.description")}
  >
    <SearchableSelect
      value={value.startupMode}
      options={value.startupBehaviorOptions}
      placeholder={i18n.t("settings.select.startup.placeholder")}
      searchPlaceholder={i18n.t("settings.select.startup.search")}
      emptyLabel={i18n.t("settings.select.empty")}
      triggerClass="w-full"
      onSelect={(nextValue) => onStartupModeChange?.(nextValue as StartupMode)}
    />
  </SettingRow>

  <SettingRow
    title={i18n.t("settings.cache.wasmAuto.title")}
    description={i18n.t("settings.cache.wasmAuto.description")}
  >
    <div class="settings-toggle-cell">
      <ToggleSwitch
        checked={value.wasmNmtAutoInitialize}
        ariaLabel={getToggleAriaLabel(value.wasmNmtAutoInitialize)}
        onToggle={(nextValue) => onWasmAutoInitializeChange?.(nextValue)}
      />
    </div>
  </SettingRow>

  <SettingRow
    title={i18n.t("settings.cache.translation.title")}
    description={i18n.t("settings.cache.translation.description")}
  >
    <div class="settings-toggle-cell">
      <ToggleSwitch
        checked={value.translationCacheEnabled}
        ariaLabel={getToggleAriaLabel(value.translationCacheEnabled)}
        onToggle={(nextValue) => onTranslationCacheEnabledChange?.(nextValue)}
      />
    </div>
  </SettingRow>
</SettingSection>

<SettingSection
  title={i18n.t("settings.cache.advanced.title")}
  description={i18n.t("settings.cache.advanced.description")}
  collapsible
  defaultCollapsed
>
  <SettingRow
    title={i18n.t("settings.cache.ttl.title")}
    description={i18n.t("settings.cache.ttl.description")}
  >
    <input
      class="settings-input"
      type="number"
      min="1"
      step="1"
      value={value.recipeCacheTtlHours}
      onchange={(event) => onRecipeCacheTtlChange?.(Number((event.currentTarget as HTMLInputElement).value))}
    />
  </SettingRow>

  <SettingRow
    title={i18n.t("settings.cache.maxEntries.title")}
    description={i18n.t("settings.cache.maxEntries.description")}
  >
    <input
      class="settings-input"
      type="number"
      min="10"
      step="10"
      value={value.maxCacheEntries}
      onchange={(event) => onMaxCacheEntriesChange?.(Number((event.currentTarget as HTMLInputElement).value))}
    />
  </SettingRow>

  <SettingRow
    title={i18n.t("settings.cache.healthInterval.title")}
    description={i18n.t("settings.cache.healthInterval.description")}
  >
    <input
      class="settings-input"
      type="number"
      min="1"
      step="1"
      value={value.ollamaHealthCheckIntervalMinutes}
      onchange={(event) =>
        onOllamaHealthCheckIntervalChange?.(Number((event.currentTarget as HTMLInputElement).value))}
    />
  </SettingRow>

  <SettingRow
    title={i18n.t("settings.cache.capability.title")}
    description={i18n.t("settings.cache.capability.description")}
  >
    <div class="settings-toggle-cell">
      <ToggleSwitch
        checked={value.cacheEnabled}
        ariaLabel={getToggleAriaLabel(value.cacheEnabled)}
        onToggle={(nextValue) => onCacheEnabledChange?.(nextValue)}
      />
    </div>
  </SettingRow>

  <SettingRow
    title={i18n.t("settings.cache.recipe.title")}
    description={i18n.t("settings.cache.recipe.description")}
  >
    <div class="settings-toggle-cell">
      <ToggleSwitch
        checked={value.recipeCacheEnabled}
        ariaLabel={getToggleAriaLabel(value.recipeCacheEnabled)}
        onToggle={(nextValue) => onRecipeCacheEnabledChange?.(nextValue)}
      />
    </div>
  </SettingRow>

  <SettingRow
    title={i18n.t("settings.cache.wasmEnabled.title")}
    description={i18n.t("settings.cache.wasmEnabled.description")}
  >
    <div class="settings-toggle-cell">
      <ToggleSwitch
        checked={value.wasmNmtEnabled}
        ariaLabel={getToggleAriaLabel(value.wasmNmtEnabled)}
        onToggle={(nextValue) => onWasmEnabledChange?.(nextValue)}
      />
    </div>
  </SettingRow>
</SettingSection>
