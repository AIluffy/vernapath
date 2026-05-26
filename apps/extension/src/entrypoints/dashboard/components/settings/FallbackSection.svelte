<script lang="ts">
  import SettingRow from "../SettingRow.svelte";
  import SettingsSectionHeader from "../SettingsSectionHeader.svelte";
  import StatusBadge from "../StatusBadge.svelte";
  import ToggleSwitch from "../ToggleSwitch.svelte";
  import type {
    FallbackProviderCardModel,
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

  type ProviderGroupId = FallbackSettingsModel["providerGroups"][number]["id"];
  type StatusTone = "neutral" | "accent" | "success";

  let selectedGroupOverride = $state<ProviderGroupId | null>(null);
  let expandedProviderIds = $state<TranslationProviderId[]>([]);
  const selectedGroupId = $derived(resolveSelectedProviderGroupId(value));
  const activeGroupId = $derived(
    selectedGroupOverride &&
      value.providerGroups.some((group) => group.id === selectedGroupOverride)
      ? selectedGroupOverride
      : selectedGroupId,
  );
  const activeGroup = $derived(
    value.providerGroups.find((group) => group.id === activeGroupId) ?? value.providerGroups[0],
  );

  function resolveSelectedProviderGroupId(model: FallbackSettingsModel): ProviderGroupId {
    const selectedGroup = model.providerGroups.find((group) =>
      group.providers.some((provider) => provider.id === model.selectedProviderId),
    );

    return selectedGroup?.id ?? model.providerGroups[0]?.id ?? "local-llm";
  }

  function providerTone(state: FallbackProviderCardModel["state"]): StatusTone {
    if (state === "ready") {
      return "success";
    }

    return state === "checking" || state === "initializing" || state === "download-required"
      ? "accent"
      : "neutral";
  }

  function webLlmTone(
    status: WebLlmFallbackModelLoad["status"],
  ): StatusTone {
    if (status === "ready") {
      return "success";
    }

    return status === "unsupported" || status === "error" ? "neutral" : "accent";
  }

  function wasmNmtTone(
    status: WasmNmtFallbackModelLoad["status"],
  ): StatusTone {
    if (status === "ready") {
      return "success";
    }

    return status === "unsupported" || status === "error" ? "neutral" : "accent";
  }

  function isProviderExpanded(provider: FallbackProviderCardModel): boolean {
    return provider.isSelected || expandedProviderIds.includes(provider.id);
  }

  function toggleProvider(providerId: TranslationProviderId) {
    expandedProviderIds = expandedProviderIds.includes(providerId)
      ? expandedProviderIds.filter((candidate) => candidate !== providerId)
      : [...expandedProviderIds, providerId];
  }

  function handleWasmNmtLoadAction(loadModel: WasmNmtFallbackModelLoad) {
    if (loadModel.action === "retry") {
      return onRetryWasmNmt?.();
    }

    if (loadModel.action === "initialize") {
      return onInitializeWasmNmt?.();
    }
  }

  function handleWebLlmLoadAction(loadModel: WebLlmFallbackModelLoad) {
    if (loadModel.action === "retry") {
      return onRetryWebLlm?.();
    }

    if (loadModel.action === "initialize") {
      return onInitializeWebLlm?.();
    }
  }
</script>

<div class="settings-group">
  <SettingsSectionHeader
    title="Routing"
    description="Choose whether site language controls should run first, then pick one translation engine for pages that still need help."
  />

  <div class="settings-list">
    <SettingRow
      label="Use site language when available"
      hint="Resolve site language controls before using a translation engine."
    >
      <div class="settings-toggle-cell">
        <ToggleSwitch checked={value.nativeFirst} onToggle={onNativeFirstChange} />
      </div>
    </SettingRow>
    <SettingRow
      label="Active fallback"
      hint="Only this provider runs when page language switching is not available."
    >
      <div class="settings-toggle-cell">
        <StatusBadge label={value.selectedProviderName} tone="accent" />
      </div>
    </SettingRow>
  </div>
</div>

<div class="settings-group">
  <SettingsSectionHeader
    title="Provider Groups"
    description="Configure providers by type, then choose one active fallback."
  />

  {#if value.providerGroups.length === 0}
    <div class="settings-summary-panel">
      <p class="settings-summary-title">No providers available</p>
      <div class="settings-summary-lines">
        <p class="settings-summary-line">No fallback providers are available in this runtime.</p>
      </div>
    </div>
  {:else}
    <div class="flex flex-wrap gap-2" role="tablist" aria-label="Provider groups">
      {#each value.providerGroups as group (group.id)}
        <button
          class={`settings-action-button ${activeGroupId === group.id ? "bg-accent text-accent-foreground" : ""}`}
          type="button"
          role="tab"
          aria-selected={activeGroupId === group.id}
          onclick={() => (selectedGroupOverride = group.id)}
        >
          {group.label}
          <span class="ml-2 text-muted-foreground">{group.providers.length}</span>
        </button>
      {/each}
    </div>

    {#if activeGroup}
      <div class="settings-status-grid">
        {#each activeGroup.providers as provider (provider.id)}
          {@const expanded = isProviderExpanded(provider)}
          <article class="settings-status-panel">
            <div class="settings-status-header">
              <div class="min-w-0">
                <div class="flex flex-wrap items-center gap-2">
                  <p class="settings-status-title">{provider.name}</p>
                  {#if provider.isSelected}
                    <span class="settings-status-role">In use</span>
                  {/if}
                  {#each provider.badges as badge (badge)}
                    <span class="settings-status-role">{badge}</span>
                  {/each}
                </div>
                <p class="settings-status-copy">{provider.description}</p>
              </div>

              <StatusBadge label={provider.state.replace(/-/g, " ")} tone={providerTone(provider.state)} />
            </div>

            <div class="settings-status-kv">
              <div class="settings-status-kv-row">
                <span>Class</span>
                <strong>{provider.providerClass}</strong>
              </div>
              <div class="settings-status-kv-row">
                <span>Transport</span>
                <strong>{provider.transport ?? "Not configured"}</strong>
              </div>
              {#if provider.model}
                <div class="settings-status-kv-row">
                  <span>Model</span>
                  <strong>{provider.model}</strong>
                </div>
              {/if}
            </div>

            <p class="settings-status-detail">{provider.detail}</p>

            {#if provider.webllmModelLoad}
              <div class="settings-summary-panel mt-3">
                <div class="settings-status-header">
                  <div class="min-w-0">
                    <p class="settings-status-title">Browser local model</p>
                    <p class="settings-status-copy">{provider.webllmModelLoad.model}</p>
                  </div>
                  <StatusBadge
                    label={provider.webllmModelLoad.statusLabel}
                    tone={webLlmTone(provider.webllmModelLoad.status)}
                  />
                </div>
                {#if provider.webllmModelLoad.busy}
                  <div class="settings-progress">
                    <div class="settings-progress-header">
                      <span>{provider.webllmModelLoad.progressLabel ?? provider.webllmModelLoad.detail}</span>
                      <strong>{provider.webllmModelLoad.progressPercent}%</strong>
                    </div>
                    <div class="settings-progress-track" aria-hidden="true">
                      <div
                        class="settings-progress-bar"
                        style={`width: ${provider.webllmModelLoad.progressPercent}%`}
                      ></div>
                    </div>
                  </div>
                {:else}
                  <p class="settings-status-detail">{provider.webllmModelLoad.detail}</p>
                {/if}
              </div>
            {/if}

            {#if provider.wasmNmtModelLoad}
              <div class="settings-summary-panel mt-3">
                <div class="settings-status-header">
                  <div class="min-w-0">
                    <p class="settings-status-title">WASM NMT pair</p>
                    <p class="settings-status-copy">{provider.wasmNmtModelLoad.pairLabel}</p>
                  </div>
                  <StatusBadge
                    label={provider.wasmNmtModelLoad.statusLabel}
                    tone={wasmNmtTone(provider.wasmNmtModelLoad.status)}
                  />
                </div>
                {#if provider.wasmNmtModelLoad.busy}
                  <div class="settings-progress">
                    <div class="settings-progress-header">
                      <span>{provider.wasmNmtModelLoad.progressLabel ?? provider.wasmNmtModelLoad.detail}</span>
                      <strong>{provider.wasmNmtModelLoad.progressPercent}%</strong>
                    </div>
                    <div class="settings-progress-track" aria-hidden="true">
                      <div
                        class="settings-progress-bar"
                        style={`width: ${provider.wasmNmtModelLoad.progressPercent}%`}
                      ></div>
                    </div>
                  </div>
                {:else}
                  <p class="settings-status-detail">{provider.wasmNmtModelLoad.detail}</p>
                {/if}
              </div>
            {/if}

            <div class="settings-status-actions">
              <button
                class="settings-action-button"
                type="button"
                disabled={provider.isSelected || busy}
                onclick={() => onSelectedProviderChange(provider.id)}
              >
                {provider.isSelected ? "In use" : "Use as fallback"}
              </button>
              <button
                class="settings-action-button"
                type="button"
                aria-expanded={expanded}
                onclick={() => toggleProvider(provider.id)}
              >
                {expanded ? "Hide configuration" : "Configure"}
              </button>
              {#if provider.webllmModelLoad?.action}
                <button
                  class="settings-action-button"
                  type="button"
                  disabled={busy}
                  onclick={() => handleWebLlmLoadAction(provider.webllmModelLoad!)}
                >
                  {provider.webllmModelLoad.actionLabel}
                </button>
              {/if}
              {#if provider.wasmNmtModelLoad?.action}
                <button
                  class="settings-action-button"
                  type="button"
                  disabled={busy}
                  onclick={() => handleWasmNmtLoadAction(provider.wasmNmtModelLoad!)}
                >
                  {provider.wasmNmtModelLoad.actionLabel}
                </button>
              {/if}
            </div>

            {#if expanded}
              {#if provider.configFields.length === 0}
                <div class="settings-summary-panel mt-3">
                  <p class="settings-summary-title">No configurable fields</p>
                  <div class="settings-summary-lines">
                    <p class="settings-summary-line">
                      {provider.name} does not expose dashboard configuration fields.
                    </p>
                  </div>
                </div>
              {:else}
                <div class="settings-list mt-3">
                  {#each provider.configFields as field (field.key)}
                    <SettingRow label={field.label} hint={field.hint} inset>
                      {#if field.control === "select"}
                        <select
                          class="settings-input"
                          value={String(field.value ?? "")}
                          onchange={(event) =>
                            onProviderConfigFieldChange(
                              provider.id,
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
                              onProviderConfigFieldChange(provider.id, field.key, nextValue)}
                          />
                        </div>
                      {:else}
                        <input
                          class="settings-input"
                          type={field.type === "url" ? "url" : "text"}
                          value={String(field.value ?? "")}
                          placeholder={field.placeholder}
                          onchange={(event) =>
                            onProviderConfigFieldChange(
                              provider.id,
                              field.key,
                              (event.currentTarget as HTMLInputElement).value,
                            )}
                        />
                      {/if}
                    </SettingRow>
                  {/each}
                </div>
              {/if}
            {/if}
          </article>
        {/each}
      </div>
    {/if}
  {/if}
</div>
