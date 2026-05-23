<script lang="ts">
  import { Switch } from "~/components/ui/switch/index.js";
  import type { TranslationProviderId } from "~/lib/domains/translation/providers/base";
  import type {
    FloatingProviderSettingsModel,
    FloatingWasmNmtModelLoad,
    FloatingWebLlmModelLoad,
  } from "./launcher-helpers";
  import RuntimeLoadCard from "./RuntimeLoadCard.svelte";

  interface Props {
    providerSettingsModel: FloatingProviderSettingsModel | null;
    settingsSavingKey: string;
    webllmModelLoad: FloatingWebLlmModelLoad | null;
    wasmNmtModelLoad: FloatingWasmNmtModelLoad | null;
    webllmActionLoading: "initialize" | "retry" | "";
    wasmNmtActionLoading: "initialize" | "retry" | "";
    onProviderChange: (providerId: TranslationProviderId) => void | Promise<void>;
    onConfigChange: (fieldKey: string, value: string | boolean) => void | Promise<void>;
    onWebLlmModelAction: () => void | Promise<void>;
    onWasmNmtModelAction: () => void | Promise<void>;
  }

  let {
    providerSettingsModel,
    settingsSavingKey,
    webllmModelLoad,
    wasmNmtModelLoad,
    webllmActionLoading,
    wasmNmtActionLoading,
    onProviderChange,
    onConfigChange,
    onWebLlmModelAction,
    onWasmNmtModelAction,
  }: Props = $props();
</script>

<section class="launcher-control" aria-label="Fallback translation provider">
  <div class="launcher-section-head">
    <label
      class="block text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground"
      for="floating-provider-select"
    >
      Translation provider
    </label>
    <p class="text-[12px] leading-5 text-muted-foreground">
      Select one fallback engine. The plugin config is updated so only this provider is active.
    </p>
  </div>

  {#if providerSettingsModel}
    <select
      id="floating-provider-select"
      class="launcher-model-dropdown launcher-provider-dropdown"
      value={providerSettingsModel.selectedProviderId}
      disabled={settingsSavingKey === "fallback-provider"}
      onchange={(event) =>
        void onProviderChange(
          (event.currentTarget as HTMLSelectElement).value as TranslationProviderId,
        )}
    >
      {#each providerSettingsModel.providerOptions as provider (provider.value)}
        <option value={provider.value}>{provider.label}</option>
      {/each}
    </select>

    {#if providerSettingsModel.selectedProviderDescription}
      <p class="mt-2 text-[12px] leading-5 text-muted-foreground">
        {providerSettingsModel.selectedProviderDescription}
      </p>
    {/if}

    {#if providerSettingsModel.selectedProviderCompatibility}
      <p
        class={`mt-2 text-[12px] leading-5 ${
          providerSettingsModel.selectedProviderCompatibility.compatible
            ? "text-muted-foreground"
            : "text-destructive"
        }`}
      >
        {providerSettingsModel.selectedProviderCompatibility.detail}
      </p>
    {/if}

    {#if providerSettingsModel.configFields.length > 0}
      <div class="launcher-provider-config-list">
        {#each providerSettingsModel.configFields as field (field.key)}
          <label class="launcher-provider-config-field" for={`floating-provider-${field.key}`}>
            <span class="launcher-provider-config-copy">
              <span class="launcher-provider-config-title">{field.label}</span>
              <span class="launcher-provider-config-description">{field.description}</span>
            </span>

            {#if field.control === "select"}
              <select
                id={`floating-provider-${field.key}`}
                class="launcher-model-dropdown"
                value={String(field.value ?? "")}
                disabled={settingsSavingKey === `${providerSettingsModel.selectedProviderId}-${field.key}`}
                onchange={(event) =>
                  void onConfigChange(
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
              <Switch
                checked={Boolean(field.value)}
                disabled={settingsSavingKey === `${providerSettingsModel.selectedProviderId}-${field.key}`}
                aria-label={`Toggle ${field.label}`}
                onclick={() => void onConfigChange(field.key, !field.value)}
              />
            {:else}
              <div class="launcher-provider-input-shell">
                <input
                  id={`floating-provider-${field.key}`}
                  class="launcher-model-dropdown"
                  type={field.type === "url" ? "url" : "text"}
                  value={String(field.value ?? "")}
                  placeholder={field.placeholder}
                  disabled={settingsSavingKey === `${providerSettingsModel.selectedProviderId}-${field.key}`}
                  onchange={(event) =>
                    void onConfigChange(
                      field.key,
                      (event.currentTarget as HTMLInputElement).value,
                    )}
                />
              </div>
            {/if}
          </label>
        {/each}
      </div>
    {/if}

    {#if webllmModelLoad}
      <RuntimeLoadCard
        title="WebLLM model"
        status={webllmModelLoad.status}
        statusLabel={webllmModelLoad.statusLabel}
        value={webllmModelLoad.model}
        detail={webllmModelLoad.detail}
        busy={webllmModelLoad.busy}
        progressPercent={webllmModelLoad.progressPercent}
        progressAriaLabel="WebLLM model loading progress"
        cached={webllmModelLoad.cached}
        progressLabel={webllmModelLoad.progressLabel ?? "Loading model"}
        elapsedLabel={webllmModelLoad.elapsedLabel}
        actionLabel={webllmModelLoad.action ? webllmModelLoad.actionLabel : undefined}
        loadingAction={webllmActionLoading}
        onAction={onWebLlmModelAction}
      />
    {/if}

    {#if wasmNmtModelLoad}
      <RuntimeLoadCard
        title="WASM NMT pair"
        status={wasmNmtModelLoad.status}
        statusLabel={wasmNmtModelLoad.statusLabel}
        value={wasmNmtModelLoad.pairLabel}
        detail={wasmNmtModelLoad.detail}
        busy={wasmNmtModelLoad.busy}
        progressPercent={wasmNmtModelLoad.progressPercent}
        progressAriaLabel="WASM NMT language pair loading progress"
        cached={wasmNmtModelLoad.cached}
        progressLabel={wasmNmtModelLoad.progressLabel ?? "Loading language pair"}
        actionLabel={wasmNmtModelLoad.action ? wasmNmtModelLoad.actionLabel : undefined}
        loadingAction={wasmNmtActionLoading}
        onAction={onWasmNmtModelAction}
      />
    {/if}
  {:else}
    <p class="text-[12px] leading-5 text-muted-foreground">
      Loading provider configuration...
    </p>
  {/if}
</section>

<style>
  .launcher-control {
    display: grid;
    gap: 0.65rem;
    padding: 0.9rem;
    border: 1px solid hsl(var(--border) / 0.8);
    border-radius: 0.95rem;
    background: hsl(var(--background) / 0.84);
  }

  .launcher-section-head {
    display: grid;
    gap: 0.2rem;
  }

  .launcher-provider-dropdown {
    min-height: 2.5rem;
  }

  .launcher-provider-config-list {
    display: grid;
    gap: 0.55rem;
    padding-top: 0.1rem;
  }

  .launcher-provider-config-field {
    display: grid;
    gap: 0.4rem;
    min-width: 0;
  }

  .launcher-provider-config-copy {
    display: grid;
    gap: 0.1rem;
    min-width: 0;
  }

  .launcher-provider-input-shell {
    min-width: 0;
  }

  .launcher-provider-config-title {
    font-size: 0.78rem;
    font-weight: 600;
    line-height: 1.3;
    color: hsl(var(--foreground));
  }

  .launcher-provider-config-description {
    font-size: 0.7rem;
    line-height: 1.45;
    color: hsl(var(--muted-foreground));
  }

  .launcher-model-dropdown {
    width: 100%;
    padding: 0.35rem 0.5rem;
    border-radius: 8px;
    border: 1px solid hsl(var(--border));
    background: hsl(var(--background));
    color: hsl(var(--foreground));
    font-size: 0.8rem;
    line-height: 1.4;
  }
</style>
