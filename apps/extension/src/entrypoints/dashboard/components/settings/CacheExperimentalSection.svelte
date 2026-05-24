<script lang="ts">
  import SearchableSelect from "../controls/SearchableSelect.svelte";
  import SettingRow from "../SettingRow.svelte";
  import SettingsSectionHeader from "../SettingsSectionHeader.svelte";
  import ToggleSwitch from "../ToggleSwitch.svelte";
  import type { CacheExperimentalModel } from "../../lib/settings-page-model";
  import type { StartupMode } from "~/lib/domains/settings/store";

  interface Props {
    value: CacheExperimentalModel;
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

<div class="settings-group">
  <SettingsSectionHeader
    title="Runtime Warmup"
    description="Control how eagerly the extension prepares runtime work before translation is requested."
  />

  <div class="settings-list">
    <SettingRow
      label="Startup behavior"
      hint="Choose whether runtime work stays minimal, adapts as needed, or warms up eagerly."
    >
      <SearchableSelect
        value={value.startupMode}
        options={value.startupBehaviorOptions}
        placeholder="Choose startup behavior"
        searchPlaceholder="Search startup behaviors"
        triggerClass="w-full"
        onSelect={(nextValue) => onStartupModeChange?.(nextValue as StartupMode)}
      />
    </SettingRow>
  </div>
</div>

<div class="settings-group">
  <SettingsSectionHeader
    title="Cache Toggles"
    description="Turn core cache layers and warmup behavior on or off without expanding into large card sections."
  />

  <div class="settings-list">
    <SettingRow label="Capability cache" hint="Use storage-backed capability cache as the main page capability snapshot layer.">
      <div class="settings-toggle-cell">
        <ToggleSwitch checked={value.cacheEnabled} onToggle={(nextValue) => onCacheEnabledChange?.(nextValue)} />
      </div>
    </SettingRow>

    <SettingRow label="Recipe cache" hint="Allow recipe hints to stay cached for future pages.">
      <div class="settings-toggle-cell">
        <ToggleSwitch
          checked={value.recipeCacheEnabled}
          onToggle={(nextValue) => onRecipeCacheEnabledChange?.(nextValue)}
        />
      </div>
    </SettingRow>

    <SettingRow label="Translation cache" hint="Keep translation results available for repeated page segments.">
      <div class="settings-toggle-cell">
        <ToggleSwitch
          checked={value.translationCacheEnabled}
          onToggle={(nextValue) => onTranslationCacheEnabledChange?.(nextValue)}
        />
      </div>
    </SettingRow>
  </div>
</div>

<div class="settings-group">
  <SettingsSectionHeader
    title="Retention Limits"
    description="Compact numeric inputs for cache retention, entry count, health checks, and offline baseline controls."
  />

  <div class="settings-list">
    <SettingRow label="Cache TTL (hours)" hint="Current unified TTL input is wired to recipe cache retention.">
      <input
        class="settings-input"
        type="number"
        min="1"
        step="1"
        value={value.recipeCacheTtlHours}
        onchange={(event) => onRecipeCacheTtlChange?.(Number((event.currentTarget as HTMLInputElement).value))}
      />
    </SettingRow>

    <SettingRow label="Max entries" hint="Cap for recent cache persistence.">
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
      label="Ollama health check interval (minutes)"
      hint="Persistence only for now; available to future health workflows."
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

    <SettingRow label="WASM NMT enabled" hint="Enable or disable the offline baseline fallback provider.">
      <div class="settings-toggle-cell">
        <ToggleSwitch checked={value.wasmNmtEnabled} onToggle={(nextValue) => onWasmEnabledChange?.(nextValue)} />
      </div>
    </SettingRow>

    <SettingRow
      label="WASM auto initialize"
      hint="Initialize the offline baseline automatically when the runtime needs it."
    >
      <div class="settings-toggle-cell">
        <ToggleSwitch
          checked={value.wasmNmtAutoInitialize}
          onToggle={(nextValue) => onWasmAutoInitializeChange?.(nextValue)}
        />
      </div>
    </SettingRow>
  </div>
</div>

<div class="settings-group">
  <SettingsSectionHeader
    title="Reset Actions"
    description="These actions clear caches, provider state, or the full settings record without changing layout context."
  />

  <div class="settings-summary-panel">
    <div class="settings-control-stack">
      <button class="settings-action-button" type="button" onclick={() => onResetCapabilityCache?.()}>
        Reset capability cache
      </button>
      <button class="settings-action-button" type="button" onclick={() => onResetRecipeCache?.()}>
        Reset recipe cache
      </button>
      <button class="settings-action-button" type="button" onclick={() => onResetTranslationCache?.()}>
        Reset translation cache
      </button>
      <button class="settings-action-button" type="button" onclick={() => onResetProviderStates?.()}>
        Reset provider states
      </button>
      <button class="settings-action-button" type="button" onclick={() => onResetAllSettings?.()}>
        Reset all settings
      </button>
    </div>
  </div>
</div>
