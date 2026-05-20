<script lang="ts">
  import SearchableSelect from "../controls/SearchableSelect.svelte";
  import SettingRow from "../SettingRow.svelte";
  import SettingsSectionHeader from "../SettingsSectionHeader.svelte";
  import StatusBadge from "../StatusBadge.svelte";
  import ToggleSwitch from "../ToggleSwitch.svelte";
  import type {
    FallbackSettingsModel,
    WasmNmtFallbackModelLoad,
    WebLlmFallbackModelLoad,
  } from "../../lib/settings-page-model";
  import type { TranslationProviderId } from "~/lib/domains/translation/providers/base";

  interface Props {
    value: FallbackSettingsModel;
    busy?: boolean;
    onNativeFirstChange: (value: boolean) => void | Promise<void>;
    onSelectedProviderChange: (value: TranslationProviderId) => void | Promise<void>;
    onProviderConfigFieldChange: (
      providerId: TranslationProviderId,
      fieldKey: string,
      value: string | boolean,
    ) => void | Promise<void>;
    onInitializeWebLlm?: () => void | Promise<void>;
    onRetryWebLlm?: () => void | Promise<void>;
    onInitializeWasmNmt?: () => void | Promise<void>;
    onRetryWasmNmt?: () => void | Promise<void>;
  }

  let {
    value,
    busy = false,
    onNativeFirstChange,
    onSelectedProviderChange,
    onProviderConfigFieldChange,
    onInitializeWebLlm,
    onRetryWebLlm,
    onInitializeWasmNmt,
    onRetryWasmNmt,
  }: Props = $props();

  function webLlmTone(
    status: WebLlmFallbackModelLoad["status"],
  ): "neutral" | "accent" | "success" {
    if (status === "ready") {
      return "success";
    }

    return status === "unsupported" || status === "error" ? "neutral" : "accent";
  }

  function handleWebLlmLoadAction() {
    if (value.webllmModelLoad?.action === "retry") {
      return onRetryWebLlm?.();
    }

    if (value.webllmModelLoad?.action === "initialize") {
      return onInitializeWebLlm?.();
    }
  }

  function wasmNmtTone(
    status: WasmNmtFallbackModelLoad["status"],
  ): "neutral" | "accent" | "success" {
    if (status === "ready") {
      return "success";
    }

    return status === "unsupported" || status === "error" ? "neutral" : "accent";
  }

  function handleWasmNmtLoadAction() {
    if (value.wasmNmtModelLoad?.action === "retry") {
      return onRetryWasmNmt?.();
    }

    if (value.wasmNmtModelLoad?.action === "initialize") {
      return onInitializeWasmNmt?.();
    }
  }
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
          {#if field.control === "select"}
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
              {#if !String(field.value ?? "")}
                <option value="" disabled>{field.placeholder ?? `Select ${field.label}`}</option>
              {:else if !(field.selectOptions ?? []).some((option) => option.value === String(field.value ?? ""))}
                <option value={String(field.value ?? "")}>{String(field.value ?? "")}</option>
              {/if}
              {#each field.selectOptions ?? [] as option (option.value)}
                <option value={option.value}>{option.label}</option>
              {/each}
            </select>
          {:else if field.control === "switch"}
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
                onchange={(event) =>
                  onProviderConfigFieldChange(
                    value.fallbackProviderDefinition!.id,
                    field.key,
                    (event.currentTarget as HTMLInputElement).value,
                  )}
              />
            </div>
          {/if}
        </SettingRow>
      {/each}
    </div>
  {/if}

  {#if value.webllmModelLoad}
    <article class="settings-status-panel mt-3">
      <div class="settings-status-header">
        <div class="min-w-0">
          <div class="flex flex-wrap items-center gap-2">
            <p class="settings-status-title">WebLLM model</p>
            {#if value.webllmModelLoad.cached && !value.webllmModelLoad.ready}
              <span class="settings-status-role">Cached</span>
            {/if}
          </div>
          <p class="settings-status-copy">{value.webllmModelLoad.model}</p>
        </div>

        <StatusBadge
          label={value.webllmModelLoad.statusLabel}
          tone={webLlmTone(value.webllmModelLoad.status)}
        />
      </div>

      <div class="settings-status-kv">
        <div class="settings-status-kv-row">
          <span>Runtime model</span>
          <strong>{value.webllmModelLoad.runtimeModel}</strong>
        </div>
        <div class="settings-status-kv-row">
          <span>Cache</span>
          <strong>{value.webllmModelLoad.cached ? "Available" : "Missing"}</strong>
        </div>
      </div>

      {#if value.webllmModelLoad.busy}
        <div class="settings-progress">
          <div class="settings-progress-header">
            <span>{value.webllmModelLoad.progressLabel ?? value.webllmModelLoad.detail}</span>
            <strong>{value.webllmModelLoad.progressPercent}%</strong>
          </div>
          <div class="settings-progress-track" aria-hidden="true">
            <div
              class="settings-progress-bar"
              style={`width: ${value.webllmModelLoad.progressPercent}%`}
            ></div>
          </div>
          {#if value.webllmModelLoad.elapsedLabel}
            <p class="settings-status-detail">{value.webllmModelLoad.elapsedLabel}</p>
          {/if}
        </div>
      {:else}
        <p class="settings-status-detail">{value.webllmModelLoad.detail}</p>
      {/if}

      {#if value.webllmModelLoad.action}
        <div class="settings-status-actions">
          <button
            class="settings-action-button"
            type="button"
            disabled={busy}
            onclick={handleWebLlmLoadAction}
          >
            {value.webllmModelLoad.actionLabel}
          </button>
        </div>
      {/if}
    </article>
  {/if}

  {#if value.wasmNmtModelLoad}
    <article class="settings-status-panel mt-3">
      <div class="settings-status-header">
        <div class="min-w-0">
          <div class="flex flex-wrap items-center gap-2">
            <p class="settings-status-title">WASM NMT pair</p>
            {#if value.wasmNmtModelLoad.cached && !value.wasmNmtModelLoad.ready}
              <span class="settings-status-role">Cached</span>
            {/if}
          </div>
          <p class="settings-status-copy">{value.wasmNmtModelLoad.pairLabel}</p>
        </div>

        <StatusBadge
          label={value.wasmNmtModelLoad.statusLabel}
          tone={wasmNmtTone(value.wasmNmtModelLoad.status)}
        />
      </div>

      <div class="settings-status-kv">
        <div class="settings-status-kv-row">
          <span>Runtime pair</span>
          <strong>{value.wasmNmtModelLoad.runtimePairLabel ?? "Not loaded"}</strong>
        </div>
        <div class="settings-status-kv-row">
          <span>Cache</span>
          <strong>{value.wasmNmtModelLoad.cached ? "Available" : "Missing"}</strong>
        </div>
      </div>

      {#if value.wasmNmtModelLoad.busy}
        <div class="settings-progress">
          <div class="settings-progress-header">
            <span>{value.wasmNmtModelLoad.progressLabel ?? value.wasmNmtModelLoad.detail}</span>
            <strong>{value.wasmNmtModelLoad.progressPercent}%</strong>
          </div>
          <div class="settings-progress-track" aria-hidden="true">
            <div
              class="settings-progress-bar"
              style={`width: ${value.wasmNmtModelLoad.progressPercent}%`}
            ></div>
          </div>
        </div>
      {:else}
        <p class="settings-status-detail">{value.wasmNmtModelLoad.detail}</p>
      {/if}

      {#if value.wasmNmtModelLoad.action}
        <div class="settings-status-actions">
          <button
            class="settings-action-button"
            type="button"
            disabled={busy}
            onclick={handleWasmNmtLoadAction}
          >
            {value.wasmNmtModelLoad.actionLabel}
          </button>
        </div>
      {/if}
    </article>
  {/if}
</div>
