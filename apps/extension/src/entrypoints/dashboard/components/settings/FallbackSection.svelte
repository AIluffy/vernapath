<script lang="ts">
  import SearchableSelect from "../controls/SearchableSelect.svelte";
  import SettingRow from "../SettingRow.svelte";
  import SettingsSectionHeader from "../SettingsSectionHeader.svelte";
  import ToggleSwitch from "../ToggleSwitch.svelte";
  import type { FallbackSettingsModel } from "../../lib/settings-page-model";
  import type { FallbackTranslationMode } from "~/lib/domains/translation/selection";
  import type { TranslationProviderId } from "~/lib/domains/translation/providers/base";

  interface Props {
    value: FallbackSettingsModel;
    onNativeFirstChange: (value: boolean) => void | Promise<void>;
    onFallbackModeChange: (value: FallbackTranslationMode) => void | Promise<void>;
    onSelectedProviderChange: (value: TranslationProviderId) => void | Promise<void>;
    onProviderConfigFieldChange: (
      providerId: TranslationProviderId,
      fieldKey: string,
      value: string | boolean,
    ) => void | Promise<void>;
  }

  let {
    value,
    onNativeFirstChange,
    onFallbackModeChange,
    onSelectedProviderChange,
    onProviderConfigFieldChange,
  }: Props = $props();
</script>

<div class="settings-group">
  <SettingsSectionHeader
    title="Routing"
    description="Fallback translation is now expressed as a native-first route plus one selected provider with schema-driven configuration."
  />

  <div class="settings-list">
    <SettingRow
      label="Native First"
      hint="Resolve native site language controls before invoking fallback translation."
    >
      <div class="settings-toggle-cell">
        <ToggleSwitch checked={value.nativeFirst} onToggle={onNativeFirstChange} />
      </div>
    </SettingRow>

    <SettingRow label="Fallback mode" hint={value.fallbackModeDescription}>
      <SearchableSelect
        value={value.fallbackTranslationMode}
        options={value.fallbackModeOptions}
        placeholder="Choose fallback mode"
        searchPlaceholder="Search fallback modes"
        triggerClass="w-full"
        onSelect={(nextValue) => onFallbackModeChange(nextValue as FallbackTranslationMode)}
      />
    </SettingRow>
  </div>
</div>

<div class="settings-group">
  <SettingsSectionHeader
    title="Fallback Provider"
    description="Choose the single provider that represents fallback translation in the dashboard."
  />

  <div class="settings-list">
    <SettingRow
      label="Selected fallback provider"
      hint="Provider choices come from the shared provider definitions, not a hard-coded dashboard list."
    >
      <SearchableSelect
        value={value.selectedProviderId}
        options={value.fallbackProviderOptions}
        placeholder="Choose a fallback provider"
        searchPlaceholder="Search providers"
        triggerClass="w-full"
        onSelect={(nextValue) => onSelectedProviderChange(nextValue as TranslationProviderId)}
      />
    </SettingRow>
  </div>

  {#if value.fallbackProviderDefinition}
    <div class="settings-summary-panel">
      <p class="settings-summary-title">{value.fallbackProviderDefinition.name}</p>
      <div class="settings-summary-lines">
        <p class="settings-summary-line">{value.fallbackProviderDefinition.description}</p>
        <p class="settings-summary-line">
          <strong>Role:</strong> {value.fallbackProviderDefinition.role}
        </p>
        <p class="settings-summary-line">
          <strong>Class:</strong> {value.fallbackProviderDefinition.providerClass}
        </p>
        {#if value.fallbackProviderDefinition.badges.length > 0}
          <p class="settings-summary-line">
            <strong>Badges:</strong> {value.fallbackProviderDefinition.badges.join(", ")}
          </p>
        {/if}
      </div>
    </div>
  {/if}
</div>

<div class="settings-group">
  <SettingsSectionHeader
    title="Provider Config"
    description="Fields below are rendered directly from the selected provider's config schema."
  />

  {#if !value.fallbackProviderDefinition}
    <div class="settings-summary-panel">
      <p class="settings-summary-title">No provider definition found</p>
      <div class="settings-summary-lines">
        <p class="settings-summary-line">
          The selected provider does not expose a dashboard definition yet.
        </p>
      </div>
    </div>
  {:else if value.fallbackProviderConfigFields.length === 0}
    <div class="settings-summary-panel">
      <p class="settings-summary-title">No configurable fields</p>
      <div class="settings-summary-lines">
        <p class="settings-summary-line">
          {value.fallbackProviderDefinition.name} does not currently expose any schema-driven configuration fields.
        </p>
      </div>
    </div>
  {:else}
    <div class="settings-list">
      {#each value.fallbackProviderConfigFields as field (field.key)}
        <SettingRow label={field.label} hint={field.hint}>
          {#if field.type === "transport" || field.type === "load-policy"}
            <select
              class="settings-input"
              value={String(field.value ?? "")}
              onchange={(event) =>
                onProviderConfigFieldChange(
                  value.fallbackProviderDefinition!.id,
                  field.key,
                  (event.currentTarget as HTMLSelectElement).value,
                )}
            >
              {#each field.options ?? [] as option (option.value)}
                <option value={option.value}>{option.label}</option>
              {/each}
            </select>
          {:else if field.type === "boolean"}
            <div class="settings-toggle-cell">
              <ToggleSwitch
                checked={Boolean(field.value)}
                onToggle={(nextValue) =>
                  onProviderConfigFieldChange(
                    value.fallbackProviderDefinition!.id,
                    field.key,
                    nextValue,
                  )}
              />
            </div>
          {:else}
            <div>
              <input
                class="settings-input"
                type={field.type === "url" ? "url" : "text"}
                value={String(field.value ?? "")}
                placeholder={field.placeholder}
                list={field.suggestions?.length ? `provider-config-${field.key}` : undefined}
                onchange={(event) =>
                  onProviderConfigFieldChange(
                    value.fallbackProviderDefinition!.id,
                    field.key,
                    (event.currentTarget as HTMLInputElement).value,
                  )}
              />
              {#if field.suggestions?.length}
                <datalist id={`provider-config-${field.key}`}>
                  {#each field.suggestions as suggestion (suggestion)}
                    <option value={suggestion}></option>
                  {/each}
                </datalist>
              {/if}
            </div>
          {/if}
        </SettingRow>
      {/each}
    </div>
  {/if}
</div>
