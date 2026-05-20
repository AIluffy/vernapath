<script lang="ts">
  import SettingRow from "../SettingRow.svelte";
  import SettingsSectionHeader from "../SettingsSectionHeader.svelte";
  import StatusBadge from "../StatusBadge.svelte";
  import ToggleSwitch from "../ToggleSwitch.svelte";
  import type { WebLlmSettingsModel } from "../../lib/settings-page-model";

  interface Props {
    value: WebLlmSettingsModel;
    busy?: boolean;
    onEnabledChange?: (value: boolean) => void | Promise<void>;
    onAutoWarmupChange?: (value: boolean) => void | Promise<void>;
    onModelChange?: (value: string) => void | Promise<void>;
    onUseAsFallback?: () => void | Promise<void>;
    onInitialize?: () => void | Promise<void>;
    onWarmup?: () => void | Promise<void>;
    onRetry?: () => void | Promise<void>;
  }

  let {
    value,
    busy = false,
    onEnabledChange,
    onAutoWarmupChange,
    onModelChange,
    onUseAsFallback,
    onInitialize,
    onWarmup,
    onRetry,
  }: Props = $props();

  type StatusTone = "neutral" | "accent" | "success";

  const activeRuntimeStates = new Set([
    "checking",
    "initializing",
    "warming-up",
    "downloading",
    "download-required",
  ]);

  const runtimeStatus = $derived(value.state.state);
  const selectedModel = $derived(
    value.modelOptions.find((option) => option.value === value.model),
  );
  const selectedModelCached = $derived(isModelCached(value.model));
  const runtimeBusy = $derived(runtimeStatus === "initializing" || runtimeStatus === "warming-up");
  const progressPercent = $derived(getProgressPercent(value.state.progress));
  const elapsedLabel = $derived(formatElapsed(value.state.progressElapsedMs));
  const modelStatusLabel = $derived.by(() => {
    if (runtimeStatus === "ready") {
      return "ready";
    }

    if (runtimeBusy) {
      return runtimeStatus;
    }

    if (selectedModelCached) {
      return "cached";
    }

    return runtimeStatus;
  });
  const canUseAsFallback = $derived(
    value.enabled && value.state.supported && !value.selectedAsFallback && !busy,
  );
  const canInitialize = $derived(value.enabled && value.state.supported && !runtimeBusy && !busy);
  const canWarmup = $derived(
    value.enabled && value.state.supported && runtimeStatus === "ready" && !busy,
  );
  const canRetry = $derived(
    value.enabled && value.state.supported && runtimeStatus === "error" && !busy,
  );

  function aiStatusTone(status: string): StatusTone {
    if (status === "ready") {
      return "success";
    }

    if (activeRuntimeStates.has(status)) {
      return "accent";
    }

    return "neutral";
  }

  function formatVram(vram: number): string {
    if (vram <= 0) {
      return "VRAM unknown";
    }

    return vram >= 1024 ? `${(vram / 1024).toFixed(1)} GB VRAM` : `${Math.round(vram)} MB VRAM`;
  }

  function formatElapsed(milliseconds: number | undefined): string {
    if (!milliseconds || milliseconds < 1000) {
      return "";
    }

    return `${Math.round(milliseconds / 1000)}s elapsed`;
  }

  function formatStoredAt(storedAt: string | undefined): string {
    if (!storedAt) {
      return "Never";
    }

    const timestamp = Date.parse(storedAt);
    if (!Number.isFinite(timestamp)) {
      return storedAt;
    }

    return new Date(timestamp).toLocaleString();
  }

  function getProgressPercent(progress: number | undefined): number {
    if (typeof progress !== "number" || !Number.isFinite(progress)) {
      return 0;
    }

    return Math.max(0, Math.min(100, Math.round(progress * 100)));
  }

  function isModelCached(modelId: string): boolean {
    return value.cachedModels.includes(modelId);
  }

  function formatModelOption(option: WebLlmSettingsModel["modelOptions"][number]): string {
    const labels = [option.label, formatVram(option.vram), `${option.contextWindow} ctx`];
    if (option.lowResource) {
      labels.push("low resource");
    }

    if (isModelCached(option.value)) {
      labels.push("cached");
    }

    return labels.join(" - ");
  }
</script>

<div class="settings-group">
  <SettingsSectionHeader
    title="Model Setup"
    description="Pick a WebLLM model, download it into the browser runtime, and decide whether fallback translation can route through it."
  />

  <article class="settings-status-panel">
    <div class="settings-status-header">
      <div class="min-w-0">
        <div class="flex flex-wrap items-center gap-2">
          <p class="settings-status-title">Browser model</p>
          {#if selectedModel?.lowResource}
            <span class="settings-status-role">Lightweight</span>
          {/if}
          {#if value.selectedAsFallback}
            <span class="settings-status-role">In use</span>
          {/if}
          {#if !value.enabled}
            <span class="settings-status-role">Disabled</span>
          {/if}
          {#if selectedModelCached && runtimeStatus !== "ready"}
            <span class="settings-status-role">Cached</span>
          {/if}
        </div>
        <p class="settings-status-copy">Current model: {value.model}</p>
      </div>

      <StatusBadge label={modelStatusLabel.replace(/-/g, " ")} tone={aiStatusTone(runtimeStatus)} />
    </div>

    <div class="settings-status-kv">
      <div class="settings-status-kv-row">
        <span>Runtime model</span>
        <strong>{value.state.model}</strong>
      </div>
      <div class="settings-status-kv-row">
        <span>Fallback routing</span>
        <strong>{value.selectedAsFallback ? "WebLLM selected" : "Not selected"}</strong>
      </div>
      <div class="settings-status-kv-row">
        <span>Host</span>
        <strong>{value.state.host}</strong>
      </div>
      <div class="settings-status-kv-row">
        <span>Transport</span>
        <strong>{value.state.transport}</strong>
      </div>
      <div class="settings-status-kv-row">
        <span>Updated</span>
        <strong>{formatStoredAt(value.state.updatedAt)}</strong>
      </div>
    </div>

    {#if runtimeBusy}
      <div class="settings-progress">
        <div class="settings-progress-header">
          <span>{value.state.progressLabel ?? "Loading WebLLM model..."}</span>
          <strong>{progressPercent}%</strong>
        </div>
        <div class="settings-progress-track" aria-hidden="true">
          <div
            class="settings-progress-bar"
            style={`width: ${progressPercent}%`}
          ></div>
        </div>
        {#if elapsedLabel}
          <p class="settings-status-detail">{elapsedLabel}</p>
        {/if}
      </div>
    {:else if runtimeStatus === "error" && value.state.lastError}
      <p class="settings-status-detail">{value.state.lastError}</p>
    {:else if runtimeStatus === "download-required" && selectedModelCached}
      <p class="settings-status-detail">Model is cached and ready to load.</p>
    {:else if runtimeStatus === "download-required"}
      <p class="settings-status-detail">Model needs to be downloaded before use.</p>
    {/if}
  </article>
</div>

<div class="settings-group">
  <SettingsSectionHeader
    title="Controls"
    description="The download action initializes the selected model. Warmup performs a readiness pass before translation needs it."
  />

  <div class="settings-list">
    <SettingRow
      label="Enable WebLLM"
      hint="Allow WebLLM to participate as a local browser fallback provider."
    >
      <div class="settings-toggle-cell">
        <ToggleSwitch
          checked={value.enabled}
          disabled={busy}
          onToggle={(nextValue) => onEnabledChange?.(nextValue)}
        />
      </div>
    </SettingRow>

    <SettingRow
      label="Model"
      hint="Only translation-capable WebLLM text models are shown, sorted by VRAM requirement."
    >
      <select
        class="settings-select"
        value={value.model}
        disabled={busy || runtimeBusy}
        onchange={(event) => onModelChange?.((event.currentTarget as HTMLSelectElement).value)}
      >
        {#each value.modelOptions as option (option.value)}
          <option value={option.value}>{formatModelOption(option)}</option>
        {/each}
      </select>
    </SettingRow>

    <SettingRow
      label="Auto warmup"
      hint="Initialize the selected model automatically when eager runtime warmup is enabled."
    >
      <div class="settings-toggle-cell">
        <ToggleSwitch
          checked={value.autoWarmup}
          disabled={busy}
          onToggle={(nextValue) => onAutoWarmupChange?.(nextValue)}
        />
      </div>
    </SettingRow>
  </div>

  <div class="settings-summary-panel">
    <div class="settings-status-actions mt-0">
      <button
        class="settings-action-button"
        type="button"
        disabled={!canUseAsFallback}
        onclick={() => onUseAsFallback?.()}
      >
        Use for fallback
      </button>
      <button
        class="settings-action-button"
        type="button"
        disabled={!canInitialize}
        onclick={() => onInitialize?.()}
      >
        {selectedModelCached ? "Load model" : "Download model"}
      </button>
      <button
        class="settings-action-button"
        type="button"
        disabled={!canWarmup}
        onclick={() => onWarmup?.()}
      >
        Warmup
      </button>
      {#if runtimeStatus === "error"}
        <button
          class="settings-action-button"
          type="button"
          disabled={!canRetry}
          onclick={() => onRetry?.()}
        >
          Retry
        </button>
      {/if}
    </div>
  </div>
</div>
