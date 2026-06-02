<script lang="ts">
  import SearchableSelect from "../controls/SearchableSelect.svelte";
  import SettingRow from "../SettingRow.svelte";
  import SettingsSectionHeader from "../SettingsSectionHeader.svelte";
  import ToggleSwitch from "../ToggleSwitch.svelte";
  import type { CacheExperimentalModel } from "../../lib/settings-page-model";
  import type { StartupMode } from "~/lib/domains/settings/store";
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

  function getToggleAriaLabel(checked: boolean): string {
    return i18n.t(checked ? "settings.toggle.disable" : "settings.toggle.enable");
  }
</script>

<div class="settings-group">
  <SettingsSectionHeader
    title={i18n.t("settings.cache.warmup.title")}
    description={i18n.t("settings.cache.warmup.description")}
  />

  <div class="settings-list">
    <SettingRow
      label={i18n.t("settings.cache.startup.title")}
      hint={i18n.t("settings.cache.startup.description")}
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
  </div>
</div>

<div class="settings-group">
  <SettingsSectionHeader
    title={i18n.t("settings.cache.toggles.title")}
    description={i18n.t("settings.cache.toggles.description")}
  />

  <div class="settings-list">
    <SettingRow
      label={i18n.t("settings.cache.capability.title")}
      hint={i18n.t("settings.cache.capability.description")}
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
      label={i18n.t("settings.cache.recipe.title")}
      hint={i18n.t("settings.cache.recipe.description")}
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
      label={i18n.t("settings.cache.translation.title")}
      hint={i18n.t("settings.cache.translation.description")}
    >
      <div class="settings-toggle-cell">
        <ToggleSwitch
          checked={value.translationCacheEnabled}
          ariaLabel={getToggleAriaLabel(value.translationCacheEnabled)}
          onToggle={(nextValue) => onTranslationCacheEnabledChange?.(nextValue)}
        />
      </div>
    </SettingRow>
  </div>
</div>

<div class="settings-group">
  <SettingsSectionHeader
    title={i18n.t("settings.cache.retention.title")}
    description={i18n.t("settings.cache.retention.description")}
  />

  <div class="settings-list">
    <SettingRow
      label={i18n.t("settings.cache.ttl.title")}
      hint={i18n.t("settings.cache.ttl.description")}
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
      label={i18n.t("settings.cache.maxEntries.title")}
      hint={i18n.t("settings.cache.maxEntries.description")}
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
      label={i18n.t("settings.cache.healthInterval.title")}
      hint={i18n.t("settings.cache.healthInterval.description")}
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
      label={i18n.t("settings.cache.wasmEnabled.title")}
      hint={i18n.t("settings.cache.wasmEnabled.description")}
    >
      <div class="settings-toggle-cell">
        <ToggleSwitch
          checked={value.wasmNmtEnabled}
          ariaLabel={getToggleAriaLabel(value.wasmNmtEnabled)}
          onToggle={(nextValue) => onWasmEnabledChange?.(nextValue)}
        />
      </div>
    </SettingRow>

    <SettingRow
      label={i18n.t("settings.cache.wasmAuto.title")}
      hint={i18n.t("settings.cache.wasmAuto.description")}
    >
      <div class="settings-toggle-cell">
        <ToggleSwitch
          checked={value.wasmNmtAutoInitialize}
          ariaLabel={getToggleAriaLabel(value.wasmNmtAutoInitialize)}
          onToggle={(nextValue) => onWasmAutoInitializeChange?.(nextValue)}
        />
      </div>
    </SettingRow>
  </div>
</div>

<div class="settings-group">
  <SettingsSectionHeader
    title={i18n.t("settings.cache.reset.title")}
    description={i18n.t("settings.cache.reset.description")}
  />

  <div class="settings-summary-panel">
    <div class="settings-control-stack">
      <button class="settings-action-button" type="button" onclick={() => onResetCapabilityCache?.()}>
        {i18n.t("settings.cache.reset.capability")}
      </button>
      <button class="settings-action-button" type="button" onclick={() => onResetRecipeCache?.()}>
        {i18n.t("settings.cache.reset.recipe")}
      </button>
      <button class="settings-action-button" type="button" onclick={() => onResetTranslationCache?.()}>
        {i18n.t("settings.cache.reset.translation")}
      </button>
      <button class="settings-action-button" type="button" onclick={() => onResetProviderStates?.()}>
        {i18n.t("settings.cache.reset.providerStates")}
      </button>
      <button class="settings-action-button" type="button" onclick={() => onResetAllSettings?.()}>
        {i18n.t("settings.cache.reset.all")}
      </button>
    </div>
  </div>
</div>
