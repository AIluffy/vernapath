<script lang="ts">
  import { onMount } from "svelte";
  import type { RuntimeSummary } from "~/lib/shared/runtime-summary";
  import {
    FALLBACK_PROVIDER_OPTIONS,
    getRuntimeSummary,
    initializeWasmNmt,
    initializeWebLlm,
    openCurrentPageLanguageSwitcherHint,
    PROVIDER_PRIORITY_OPTIONS,
    retryWasmNmt,
    retryWebLlm,
    saveAllowRecipeAutoPromote,
    saveCacheEnabled,
    saveDebug,
    saveDefaultTargetLanguage,
    saveDiagnosticsEnabled,
    saveLlmRecipeAssistEnabled,
    saveLightweightMode,
    saveMaxCacheEntries,
    saveMaxRecentLogs,
    saveMinConfidenceForSkippingLlm,
    saveNativeFirst,
    saveOllamaBaseUrl,
    savePerformanceTracingEnabled,
    savePreferredFallbackProvider,
    savePreferredWebllmModel,
    savePreferOfflineFallback,
    savePreferOllama,
    saveProviderPriorityOrder,
    saveRecipeCacheEnabled,
    saveRecipeCacheTtlHours,
    saveRuntimeMode,
    saveStartupMode,
    saveTranslationCacheEnabled,
    saveWasmNmtAutoInitialize,
    saveWasmNmtEnabled,
    saveWebllmAutoWarmup,
    saveWebllmEnabled,
    TARGET_LANGUAGE_OPTIONS,
    resetRuntimeMode,
    runResetAllSettings,
    runResetCaches,
    runResetProviderStates,
    warmupWebLlm,
  } from "~/lib/shared/runtime-summary";
  import type {
    ProviderState,
    TranslationProviderId,
  } from "~/lib/translation/providers/base";
  import type { RuntimeMode } from "~/lib/runtime/mode-manager";

  interface Props {
    surface: "popup" | "options" | "sidepanel";
    title: string;
    compact?: boolean;
  }

  let { surface, title, compact = false }: Props = $props();

  let summary = $state<RuntimeSummary | null>(null);
  let loading = $state(true);
  let notice = $state("");
  let ollamaBaseUrlDraft = $state("");
  let preferredWebllmModelDraft = $state("");
  let providerPriorityDraft = $state("");
  let recipeCacheTtlDraft = $state("");
  let minConfidenceDraft = $state("");
  let maxRecentLogsDraft = $state("");
  let maxCacheEntriesDraft = $state("");

  const providerToneMap: Record<ProviderState, string> = {
    ready: "bg-emerald-100 text-emerald-800 border-emerald-200",
    checking: "bg-sky-100 text-sky-800 border-sky-200",
    initializing: "bg-violet-100 text-violet-800 border-violet-200",
    "not-installed": "bg-stone-100 text-stone-700 border-stone-200",
    "download-required": "bg-amber-100 text-amber-800 border-amber-200",
    "warming-up": "bg-indigo-100 text-indigo-800 border-indigo-200",
    offline: "bg-slate-200 text-slate-700 border-slate-300",
    unsupported: "bg-stone-100 text-stone-700 border-stone-200",
    error: "bg-rose-100 text-rose-800 border-rose-200",
  };

  function syncDrafts(nextSummary: RuntimeSummary) {
    ollamaBaseUrlDraft = nextSummary.ollamaBaseUrl;
    preferredWebllmModelDraft = nextSummary.preferredWebllmModel;
    providerPriorityDraft = nextSummary.providerPriorityOrder.join(", ");
    recipeCacheTtlDraft = String(nextSummary.recipeCacheTtlHours);
    minConfidenceDraft = String(nextSummary.minConfidenceForSkippingLlm);
    maxRecentLogsDraft = String(nextSummary.maxRecentLogs);
    maxCacheEntriesDraft = String(nextSummary.maxCacheEntries);
  }

  async function refreshSummary() {
    loading = true;
    summary = await getRuntimeSummary();
    syncDrafts(summary);
    loading = false;
  }

  function parseProviderPriorityDraft(
    value: string,
  ): TranslationProviderId[] {
    return value
      .split(",")
      .map((item) => item.trim())
      .filter((item): item is TranslationProviderId =>
        PROVIDER_PRIORITY_OPTIONS.includes(item as TranslationProviderId),
      )
      .filter(
        (item, index, collection) => collection.indexOf(item) === index,
      );
  }

  onMount(() => {
    void refreshSummary();
  });

  async function handleTargetChange(event: Event) {
    const nextValue = (event.currentTarget as HTMLSelectElement).value;
    summary = await saveDefaultTargetLanguage(nextValue);
    if (summary) {
      syncDrafts(summary);
    }
  }

  async function handleToggleNativeFirst() {
    if (!summary) {
      return;
    }

    summary = await saveNativeFirst(!summary.nativeFirst);
    syncDrafts(summary);
  }

  async function handleToggleDebug() {
    if (!summary) {
      return;
    }

    summary = await saveDebug(!summary.debug);
    syncDrafts(summary);
  }

  async function handleContinueLightweightMode() {
    summary = await saveLightweightMode(true);
    if (summary) {
      syncDrafts(summary);
    }
    notice =
      "Lite mode remains enabled. Native site switching stays first, and lightweight fallback remains available immediately.";
  }

  async function handleToggleLightweightMode() {
    if (!summary) {
      return;
    }

    summary = await saveLightweightMode(!summary.lightweightMode);
    syncDrafts(summary);
  }

  async function handleRevealSwitcher() {
    notice = await openCurrentPageLanguageSwitcherHint();
  }

  async function handleFallbackProviderChange(event: Event) {
    const nextValue = (event.currentTarget as HTMLSelectElement)
      .value as TranslationProviderId;
    summary = await savePreferredFallbackProvider(nextValue);
    syncDrafts(summary);
  }

  async function handleTogglePreferOllama() {
    if (!summary) {
      return;
    }

    summary = await savePreferOllama(!summary.preferOllama);
    syncDrafts(summary);
  }

  async function handleTogglePreferOfflineFallback() {
    if (!summary) {
      return;
    }

    summary = await savePreferOfflineFallback(!summary.preferOfflineFallback);
    syncDrafts(summary);
  }

  async function handleToggleSiteRecipeCache() {
    if (!summary) {
      return;
    }

    summary = await saveRecipeCacheEnabled(!summary.recipeCacheEnabled);
    syncDrafts(summary);
  }

  async function handleToggleLlmRecipeAssist() {
    if (!summary) {
      return;
    }

    summary = await saveLlmRecipeAssistEnabled(!summary.llmRecipeAssistEnabled);
    syncDrafts(summary);
  }

  async function handleToggleAllowRecipeAutoPromote() {
    if (!summary) {
      return;
    }

    summary = await saveAllowRecipeAutoPromote(!summary.allowRecipeAutoPromote);
    syncDrafts(summary);
  }

  async function handleSaveOllamaBaseUrl() {
    if (!ollamaBaseUrlDraft.trim()) {
      return;
    }

    summary = await saveOllamaBaseUrl(ollamaBaseUrlDraft.trim());
    syncDrafts(summary);
    notice = "Ollama base URL updated and provider detection was refreshed.";
  }

  async function handleToggleWasmNmtEnabled() {
    if (!summary) {
      return;
    }

    summary = await saveWasmNmtEnabled(!summary.wasmNmtEnabled);
    syncDrafts(summary);
  }

  async function handleToggleWasmNmtAutoInitialize() {
    if (!summary) {
      return;
    }

    summary = await saveWasmNmtAutoInitialize(!summary.wasmNmtAutoInitialize);
    syncDrafts(summary);
  }

  async function handleSaveProviderPriorityOrder() {
    const nextOrder = parseProviderPriorityDraft(providerPriorityDraft);
    if (nextOrder.length === 0) {
      return;
    }

    summary = await saveProviderPriorityOrder(nextOrder);
    syncDrafts(summary);
    notice = "Provider priority order updated.";
  }

  async function handleSaveRecipeCacheTtl() {
    const nextValue = Number(recipeCacheTtlDraft);
    if (!Number.isFinite(nextValue) || nextValue <= 0) {
      return;
    }

    summary = await saveRecipeCacheTtlHours(nextValue);
    syncDrafts(summary);
    notice = "Recipe cache TTL updated.";
  }

  async function handleSaveMinConfidence() {
    const nextValue = Number(minConfidenceDraft);
    if (!Number.isFinite(nextValue) || nextValue <= 0 || nextValue > 1) {
      return;
    }

    summary = await saveMinConfidenceForSkippingLlm(nextValue);
    syncDrafts(summary);
    notice = "Minimum confidence threshold updated.";
  }

  async function handleToggleWebllmEnabled() {
    if (!summary) {
      return;
    }

    summary = await saveWebllmEnabled(!summary.webllmEnabled);
    syncDrafts(summary);
  }

  async function handleToggleWebllmAutoWarmup() {
    if (!summary) {
      return;
    }

    summary = await saveWebllmAutoWarmup(!summary.webllmAutoWarmup);
    syncDrafts(summary);
  }

  async function handlePreferredWebllmModelSave() {
    if (!preferredWebllmModelDraft.trim()) {
      return;
    }

    summary = await savePreferredWebllmModel(preferredWebllmModelDraft.trim());
    syncDrafts(summary);
    notice = "Preferred WebLLM model updated.";
  }

  async function handleStartupModeChange(event: Event) {
    const nextValue = (event.currentTarget as HTMLSelectElement)
      .value as "lite" | "auto" | "enhanced";
    summary = await saveStartupMode(nextValue);
    syncDrafts(summary);
  }

  async function handleInitializeWebllm() {
    summary = await initializeWebLlm();
    syncDrafts(summary);
    notice =
      "WebLLM initialization finished. It remains an enhancement layer, not the required path for this extension.";
  }

  async function handleWarmupWebllm() {
    summary = await warmupWebLlm();
    syncDrafts(summary);
    notice = "WebLLM warmup finished.";
  }

  async function handleRetryWebllm() {
    summary = await retryWebLlm();
    syncDrafts(summary);
    notice = "WebLLM retry executed.";
  }

  async function handleInitializeWasmNmt() {
    summary = await initializeWasmNmt();
    syncDrafts(summary);
    notice =
      "WASM NMT initialization finished. This is the lightweight offline translation baseline, still used only as fallback.";
  }

  async function handleRetryWasmNmt() {
    summary = await retryWasmNmt();
    syncDrafts(summary);
    notice = "WASM NMT retry executed.";
  }

  async function handleToggleDiagnostics() {
    if (!summary) {
      return;
    }

    summary = await saveDiagnosticsEnabled(!summary.diagnosticsEnabled);
    syncDrafts(summary);
  }

  async function handleTogglePerformanceTracing() {
    if (!summary) {
      return;
    }

    summary = await savePerformanceTracingEnabled(!summary.performanceTracingEnabled);
    syncDrafts(summary);
  }

  async function handleToggleCacheEnabled() {
    if (!summary) {
      return;
    }

    summary = await saveCacheEnabled(!summary.cacheEnabled);
    syncDrafts(summary);
  }

  async function handleToggleTranslationCache() {
    if (!summary) {
      return;
    }

    summary = await saveTranslationCacheEnabled(!summary.translationCacheEnabled);
    syncDrafts(summary);
  }

  async function handleSaveMaxRecentLogs() {
    const nextValue = Number(maxRecentLogsDraft);
    if (!Number.isFinite(nextValue) || nextValue <= 0) {
      return;
    }

    summary = await saveMaxRecentLogs(nextValue);
    syncDrafts(summary);
  }

  async function handleSaveMaxCacheEntries() {
    const nextValue = Number(maxCacheEntriesDraft);
    if (!Number.isFinite(nextValue) || nextValue <= 0) {
      return;
    }

    summary = await saveMaxCacheEntries(nextValue);
    syncDrafts(summary);
  }

  async function handleRuntimeModeChange(mode: RuntimeMode) {
    summary = await saveRuntimeMode(mode);
    syncDrafts(summary);
    notice = `Runtime mode switched to ${mode}.`;
  }

  async function handleResetRuntimeMode() {
    summary = await resetRuntimeMode();
    syncDrafts(summary);
    notice = "Runtime mode override cleared.";
  }

  async function handleResetCaches() {
    if (!window.confirm("Reset capability, recipe, translation caches, session state, and metrics?")) {
      return;
    }

    summary = await runResetCaches();
    syncDrafts(summary);
    notice = "Caches and related diagnostics were reset.";
  }

  async function handleResetProviderStates() {
    if (!window.confirm("Reset provider runtime states and recent provider diagnostics?")) {
      return;
    }

    summary = await runResetProviderStates();
    syncDrafts(summary);
    notice = "Provider runtime states were reset.";
  }

  async function handleResetAllSettings() {
    if (!window.confirm("Reset all extension settings, caches, and provider states to defaults?")) {
      return;
    }

    summary = await runResetAllSettings();
    syncDrafts(summary);
    notice = "All settings and runtime caches were reset to defaults.";
  }
</script>

<main class={`app-shell ${compact ? "w-[400px]" : ""}`}>
  <section class="card-surface">
    <p class="eyebrow">{surface}</p>
    <h1 class="panel-title">{title}</h1>
    <p class="panel-copy">
      {#if surface === "popup"}
        Use this surface for fast current-page actions. Native switching stays first, and fallback providers only engage when needed.
      {:else if surface === "options"}
        Use this surface for configuration, release preparation, mode recovery, and reset controls.
      {:else}
        Use this surface for diagnostics. It shows provider status, cache behavior, logs, metrics, and current-page capability details.
      {/if}
    </p>

    {#if loading || !summary}
      <div class="info-grid">
        <div class="info-row">
          <span>Status</span>
          <strong>Loading runtime summary...</strong>
        </div>
      </div>
    {:else}
      <div class="info-grid">
        <div class="info-row">
          <span>Native switch on current page</span>
          <strong>{summary.nativeSupported ? "Available" : "Unavailable"}</strong>
        </div>
        <div class="info-row">
          <span>Runtime mode</span>
          <strong>{summary.runtimeMode}</strong>
        </div>
        <div class="info-row">
          <span>Current mode</span>
          <strong>{summary.currentMode}</strong>
        </div>
          <div class="info-row">
            <span>Fallback ready</span>
            <strong>{summary.fallbackAvailable ? "Yes" : "No"}</strong>
          </div>
          <div class="info-row">
            <span>WebLLM runtime note</span>
            <strong>{summary.webllmRuntimeNote ?? "No recent WebLLM runtime note"}</strong>
          </div>
        <div class="info-row">
          <span>Capability source</span>
          <strong>{summary.currentCapabilitySource ?? "unknown"}</strong>
        </div>
        <div class="info-row">
          <span>Recipe matched</span>
          <strong>{summary.recipeMatched ? "Yes" : "No"}</strong>
        </div>
        <div class="info-row">
          <span>Last recipe verification</span>
          <strong>{summary.lastRecipeVerification}</strong>
        </div>
        <div class="info-row">
          <span>Current language pair</span>
          <strong>{summary.currentLanguagePair.source ?? "auto"} -> {summary.currentLanguagePair.target}</strong>
        </div>
        <div class="info-row">
          <span>Default target language</span>
          <strong>{summary.defaultTargetLanguage}</strong>
        </div>
        <div class="info-row">
          <span>Preferred fallback provider</span>
          <strong>{summary.preferredFallbackProvider}</strong>
        </div>
        <div class="info-row">
          <span>Provider priority</span>
          <strong>{summary.providerPriorityOrder.join(" > ")}</strong>
        </div>
        <div class="info-row">
          <span>LLM-assisted detection</span>
          <strong>{summary.llmRecipeAssistEnabled ? "On" : "Off"}</strong>
        </div>
        <div class="info-row">
          <span>Recipe cache</span>
          <strong>{summary.recipeCacheEnabled ? "On" : "Off"}</strong>
        </div>
        {#if surface !== "popup"}
          <div class="info-row">
            <span>Diagnostics</span>
            <strong>{summary.diagnosticsEnabled ? "On" : "Off"}</strong>
          </div>
          <div class="info-row">
            <span>Performance tracing</span>
            <strong>{summary.performanceTracingEnabled ? "On" : "Off"}</strong>
          </div>
        {/if}
        <div class="info-row">
          <span>Native-first</span>
          <strong>{summary.nativeFirst ? "On" : "Off"}</strong>
        </div>
        <div class="info-row">
          <span>Debug</span>
          <strong>{summary.debug ? "On" : "Off"}</strong>
        </div>
      </div>

      {#if surface !== "popup"}
        <section class="mt-5 space-y-3 rounded-[24px] border border-stone-200/80 bg-stone-50/70 p-4">
          <div>
            <p class="text-sm font-semibold text-stone-900">Capability ladder</p>
            <p class="text-xs text-stone-500">
              The extension stays usable before advanced providers are ready. You can always continue with Lite Mode.
            </p>
        </div>

        <div class={`grid gap-3 ${compact ? "grid-cols-1" : "grid-cols-3"}`}>
          <article class="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4">
            <p class="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-700">Level 1</p>
            <h2 class="mt-2 text-sm font-semibold text-stone-900">Immediate</h2>
            <p class="mt-2 text-xs leading-5 text-stone-600">
              Native site switch plus mock fallback are available right away.
            </p>
          </article>

          <article class="rounded-2xl border border-sky-200 bg-sky-50/80 p-4">
            <p class="text-xs font-semibold uppercase tracking-[0.2em] text-sky-700">Level 2</p>
            <h2 class="mt-2 text-sm font-semibold text-stone-900">Local and offline</h2>
            <p class="mt-2 text-xs leading-5 text-stone-600">
              Ollama is preferred when reachable, while WASM NMT provides a lightweight offline baseline.
            </p>
          </article>

          <article class="rounded-2xl border border-amber-200 bg-amber-50/80 p-4">
            <p class="text-xs font-semibold uppercase tracking-[0.2em] text-amber-700">Level 3</p>
            <h2 class="mt-2 text-sm font-semibold text-stone-900">Browser enhancement</h2>
            <p class="mt-2 text-xs leading-5 text-stone-600">
              WebLLM is optional enhancement. It is not required for the extension to work.
            </p>
          </article>
        </div>
        </section>
      {/if}

      <section class="mt-5 space-y-3">
        <div>
          <p class="text-sm font-semibold text-stone-900">Quick actions</p>
          <p class="text-xs text-stone-500">
            {#if surface === "popup"}
              Keep this panel focused on the current page: choose the target language, retry native switching, or drop to Lite/Safe mode.
            {:else}
              These controls keep the extension usable while letting you progressively enable stronger fallback providers.
            {/if}
          </p>
        </div>

        <div class={`grid gap-3 ${compact ? "grid-cols-1" : "grid-cols-2"}`}>
          <button
            class="secondary-button"
            type="button"
            onclick={handleContinueLightweightMode}
            disabled={summary.lightweightMode}
          >
            Continue with Lite Mode
          </button>
          <button class="secondary-button" type="button" onclick={handleRevealSwitcher}>
            Open page switcher guide
          </button>
          <button class="secondary-button" type="button" onclick={handleToggleNativeFirst}>
            {summary.nativeFirst ? "Disable native-first" : "Enable native-first"}
          </button>
          <button class="secondary-button" type="button" onclick={handleToggleDebug}>
            {summary.debug ? "Disable debug" : "Enable debug"}
          </button>
          <button class="secondary-button" type="button" onclick={handleToggleLightweightMode}>
            {summary.lightweightMode ? "Disable lightweight mode" : "Enable lightweight mode"}
          </button>
          <button class="secondary-button" type="button" onclick={refreshSummary}>
            Refresh provider status
          </button>
          <button class="secondary-button" type="button" onclick={() => handleRuntimeModeChange("lite")}>
            Switch to Lite Mode
          </button>
          <button class="secondary-button" type="button" onclick={() => handleRuntimeModeChange("safe")}>
            Switch to Safe Mode
          </button>
          {#if surface !== "popup"}
            <button class="secondary-button" type="button" onclick={() => handleRuntimeModeChange("standard")}>
              Switch to Standard Mode
            </button>
            <button class="secondary-button" type="button" onclick={() => handleRuntimeModeChange("enhanced")}>
              Switch to Enhanced Mode
            </button>
            <button class="secondary-button" type="button" onclick={handleInitializeWasmNmt}>
              Initialize WASM NMT
            </button>
            <button class="secondary-button" type="button" onclick={handleInitializeWebllm}>
              Initialize WebLLM
            </button>
          {/if}
        </div>

        <label class="flex flex-col gap-2 text-sm font-medium text-stone-700">
          <span>Default target language</span>
          <select
            class="rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-900 outline-none transition focus:border-sand-500 focus:ring-2 focus:ring-sand-200"
            value={summary.defaultTargetLanguage}
            onchange={handleTargetChange}
          >
            {#each TARGET_LANGUAGE_OPTIONS as option (option.code)}
              <option value={option.code}>{option.label}</option>
            {/each}
          </select>
        </label>

        {#if notice}
          <p class="rounded-2xl border border-sand-200 bg-sand-50 px-3 py-2 text-xs leading-5 text-sand-800">
            {notice}
          </p>
        {/if}
      </section>

      {#if surface === "options"}
        <section class="mt-5 space-y-3 rounded-[24px] border border-stone-200/80 bg-stone-50/70 p-4">
          <div>
            <p class="text-sm font-semibold text-stone-900">Provider settings</p>
            <p class="text-xs text-stone-500">
              These controls affect fallback routing, offline behavior, and provider startup lifecycle.
            </p>
          </div>

          <label class="flex flex-col gap-2 text-sm font-medium text-stone-700">
            <span>Preferred fallback provider</span>
            <select
              class="rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-900 outline-none transition focus:border-sand-500 focus:ring-2 focus:ring-sand-200"
              value={summary.preferredFallbackProvider}
              onchange={handleFallbackProviderChange}
            >
              {#each FALLBACK_PROVIDER_OPTIONS as option (option.value)}
                <option value={option.value}>{option.label}</option>
              {/each}
            </select>
          </label>

          <label class="flex flex-col gap-2 text-sm font-medium text-stone-700">
            <span>Provider priority order</span>
            <div class="flex gap-2">
              <input
                class="min-w-0 flex-1 rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-900 outline-none transition focus:border-sand-500 focus:ring-2 focus:ring-sand-200"
                bind:value={providerPriorityDraft}
                placeholder="ollama, wasm-nmt, webllm, mock"
              />
              <button class="secondary-button shrink-0" type="button" onclick={handleSaveProviderPriorityOrder}>
                Save
              </button>
            </div>
            <span class="text-xs font-normal text-stone-500">
              Allowed values: {PROVIDER_PRIORITY_OPTIONS.join(", ")}
            </span>
          </label>

          <label class="flex flex-col gap-2 text-sm font-medium text-stone-700">
            <span>Ollama base URL</span>
            <div class="flex gap-2">
              <input
                class="min-w-0 flex-1 rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-900 outline-none transition focus:border-sand-500 focus:ring-2 focus:ring-sand-200"
                bind:value={ollamaBaseUrlDraft}
                placeholder="http://127.0.0.1:11434"
              />
              <button class="secondary-button shrink-0" type="button" onclick={handleSaveOllamaBaseUrl}>
                Save
              </button>
            </div>
          </label>

          <div class="grid gap-3 md:grid-cols-2">
            <button class="secondary-button" type="button" onclick={handleTogglePreferOllama}>
              {summary.preferOllama ? "Disable prefer-Ollama" : "Enable prefer-Ollama"}
            </button>
            <button class="secondary-button" type="button" onclick={handleTogglePreferOfflineFallback}>
              {summary.preferOfflineFallback ? "Disable prefer-offline" : "Enable prefer-offline"}
            </button>
            <button class="secondary-button" type="button" onclick={handleToggleSiteRecipeCache}>
              {summary.recipeCacheEnabled ? "Disable recipe cache" : "Enable recipe cache"}
            </button>
            <button class="secondary-button" type="button" onclick={handleToggleLlmRecipeAssist}>
              {summary.llmRecipeAssistEnabled ? "Disable LLM assist" : "Enable LLM assist"}
            </button>
            <button class="secondary-button" type="button" onclick={handleToggleAllowRecipeAutoPromote}>
              {summary.allowRecipeAutoPromote ? "Disable recipe auto-promote" : "Enable recipe auto-promote"}
            </button>
            <button class="secondary-button" type="button" onclick={handleToggleWasmNmtEnabled}>
              {summary.wasmNmtEnabled ? "Disable WASM NMT" : "Enable WASM NMT"}
            </button>
            <button class="secondary-button" type="button" onclick={handleToggleWasmNmtAutoInitialize}>
              {summary.wasmNmtAutoInitialize ? "Disable WASM auto-init" : "Enable WASM auto-init"}
            </button>
            <button class="secondary-button" type="button" onclick={handleToggleWebllmEnabled}>
              {summary.webllmEnabled ? "Disable WebLLM" : "Enable WebLLM"}
            </button>
            <button class="secondary-button" type="button" onclick={handleToggleWebllmAutoWarmup}>
              {summary.webllmAutoWarmup ? "Disable WebLLM auto warmup" : "Enable WebLLM auto warmup"}
            </button>
            <button class="secondary-button" type="button" onclick={handleToggleDiagnostics}>
              {summary.diagnosticsEnabled ? "Disable diagnostics" : "Enable diagnostics"}
            </button>
            <button class="secondary-button" type="button" onclick={handleTogglePerformanceTracing}>
              {summary.performanceTracingEnabled ? "Disable perf tracing" : "Enable perf tracing"}
            </button>
            <button class="secondary-button" type="button" onclick={handleToggleCacheEnabled}>
              {summary.cacheEnabled ? "Disable all caches" : "Enable all caches"}
            </button>
            <button class="secondary-button" type="button" onclick={handleToggleTranslationCache}>
              {summary.translationCacheEnabled ? "Disable translation cache" : "Enable translation cache"}
            </button>
          </div>

          <label class="flex flex-col gap-2 text-sm font-medium text-stone-700">
            <span>Startup mode</span>
            <select
              class="rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-900 outline-none transition focus:border-sand-500 focus:ring-2 focus:ring-sand-200"
              value={summary.startupMode}
              onchange={handleStartupModeChange}
            >
              <option value="lite">Lite</option>
              <option value="auto">Auto</option>
              <option value="enhanced">Enhanced</option>
            </select>
          </label>

          <label class="flex flex-col gap-2 text-sm font-medium text-stone-700">
            <span>Recipe cache TTL (hours)</span>
            <div class="flex gap-2">
              <input
                class="min-w-0 flex-1 rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-900 outline-none transition focus:border-sand-500 focus:ring-2 focus:ring-sand-200"
                bind:value={recipeCacheTtlDraft}
                placeholder="168"
              />
              <button class="secondary-button shrink-0" type="button" onclick={handleSaveRecipeCacheTtl}>
                Save
              </button>
            </div>
          </label>

          <label class="flex flex-col gap-2 text-sm font-medium text-stone-700">
            <span>Min confidence for skipping LLM</span>
            <div class="flex gap-2">
              <input
                class="min-w-0 flex-1 rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-900 outline-none transition focus:border-sand-500 focus:ring-2 focus:ring-sand-200"
                bind:value={minConfidenceDraft}
                placeholder="0.74"
              />
              <button class="secondary-button shrink-0" type="button" onclick={handleSaveMinConfidence}>
                Save
              </button>
            </div>
          </label>

          <label class="flex flex-col gap-2 text-sm font-medium text-stone-700">
            <span>Preferred WebLLM model</span>
            <div class="flex gap-2">
              <input
                class="min-w-0 flex-1 rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-900 outline-none transition focus:border-sand-500 focus:ring-2 focus:ring-sand-200"
                bind:value={preferredWebllmModelDraft}
                placeholder="Llama-3.2-1B-Instruct-q4f16_1-MLC"
              />
              <button class="secondary-button shrink-0" type="button" onclick={handlePreferredWebllmModelSave}>
                Save
              </button>
            </div>
          </label>

          <label class="flex flex-col gap-2 text-sm font-medium text-stone-700">
            <span>Max recent logs</span>
            <div class="flex gap-2">
              <input
                class="min-w-0 flex-1 rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-900 outline-none transition focus:border-sand-500 focus:ring-2 focus:ring-sand-200"
                bind:value={maxRecentLogsDraft}
                placeholder="20"
              />
              <button class="secondary-button shrink-0" type="button" onclick={handleSaveMaxRecentLogs}>
                Save
              </button>
            </div>
          </label>

          <label class="flex flex-col gap-2 text-sm font-medium text-stone-700">
            <span>Max cache entries</span>
            <div class="flex gap-2">
              <input
                class="min-w-0 flex-1 rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-900 outline-none transition focus:border-sand-500 focus:ring-2 focus:ring-sand-200"
                bind:value={maxCacheEntriesDraft}
                placeholder="200"
              />
              <button class="secondary-button shrink-0" type="button" onclick={handleSaveMaxCacheEntries}>
                Save
              </button>
            </div>
          </label>

          <section class="space-y-3 rounded-2xl border border-stone-200 bg-white/70 p-4">
            <div>
              <p class="text-sm font-semibold text-stone-900">Mode and recovery</p>
              <p class="text-xs text-stone-500">
                Use Lite or Safe mode when providers, permissions, or offscreen runtime fail and you need a stable recovery path.
              </p>
            </div>
            <div class="grid gap-3 md:grid-cols-2">
              <button class="secondary-button" type="button" onclick={() => handleRuntimeModeChange("lite")}>
                Enter Lite Mode
              </button>
              <button class="secondary-button" type="button" onclick={() => handleRuntimeModeChange("safe")}>
                Enter Safe Mode
              </button>
              <button class="secondary-button" type="button" onclick={() => handleRuntimeModeChange("standard")}>
                Enter Standard Mode
              </button>
              <button class="secondary-button" type="button" onclick={() => handleRuntimeModeChange("enhanced")}>
                Enter Enhanced Mode
              </button>
              <button class="secondary-button md:col-span-2" type="button" onclick={handleResetRuntimeMode}>
                Clear Mode Override
              </button>
            </div>
          </section>

          <section class="space-y-3 rounded-2xl border border-stone-200 bg-white/70 p-4">
            <div>
              <p class="text-sm font-semibold text-stone-900">Reset</p>
              <p class="text-xs text-stone-500">
                Reset actions help recover from stale recipes, bad runtime state, or noisy diagnostics before release.
              </p>
            </div>
            <div class="grid gap-3 md:grid-cols-2">
              <button class="secondary-button" type="button" onclick={handleResetCaches}>
                Reset caches
              </button>
              <button class="secondary-button" type="button" onclick={handleResetProviderStates}>
                Reset provider states
              </button>
              <button class="secondary-button md:col-span-2" type="button" onclick={handleResetAllSettings}>
                Reset all settings
              </button>
            </div>
          </section>
        </section>
      {/if}

      {#if surface === "sidepanel" || surface === "options"}
        <section class="mt-5 space-y-3 rounded-[24px] border border-stone-200/80 bg-stone-50/70 p-4">
          <div>
            <p class="text-sm font-semibold text-stone-900">Current Page Summary</p>
            <p class="text-xs text-stone-500">
              This section reflects the tab session state and the latest resolved capability snapshot.
            </p>
          </div>

          <div class="info-grid mt-0">
            <div class="info-row">
              <span>Injectable</span>
              <strong>{summary.permissionSummary.injectable ? "Yes" : "No"}</strong>
            </div>
            <div class="info-row">
              <span>Permission state</span>
              <strong>
                {summary.permissionSummary.blockedReason ? "Blocked" : "Ready"}
              </strong>
            </div>
            <div class="info-row">
              <span>Current URL</span>
              <strong>{summary.currentPageSummary.url ?? "Unavailable"}</strong>
            </div>
            <div class="info-row">
              <span>Page language</span>
              <strong>{summary.currentPageSummary.pageLanguage ?? "unknown"}</strong>
            </div>
            <div class="info-row">
              <span>Capability source</span>
              <strong>{summary.currentPageSummary.capabilitySource ?? "unknown"}</strong>
            </div>
            <div class="info-row">
              <span>Switch mode</span>
              <strong>{summary.currentPageSummary.switchMode ?? "unknown"}</strong>
            </div>
            <div class="info-row">
              <span>Active provider</span>
              <strong>{summary.currentPageSummary.activeProvider ?? "none"}</strong>
            </div>
            <div class="info-row">
              <span>Selection reason</span>
              <strong>{summary.currentPageSummary.providerSelectionReason ?? "Unavailable"}</strong>
            </div>
            <div class="info-row">
              <span>UI status</span>
              <strong>{summary.currentPageSummary.uiStatus ?? "idle"}</strong>
            </div>
            {#if summary.permissionSummary.blockedReason}
              <p class="text-xs leading-5 text-rose-700">{summary.permissionSummary.blockedReason}</p>
            {/if}
          </div>
        </section>

        <section class="mt-5 space-y-3 rounded-[24px] border border-stone-200/80 bg-stone-50/70 p-4">
          <div>
            <p class="text-sm font-semibold text-stone-900">Cache Summary</p>
            <p class="text-xs text-stone-500">
              Hit and miss counts come from the shared metrics store, while entry counts come from persistent caches.
            </p>
          </div>

          <div class={`grid gap-3 ${compact ? "grid-cols-1" : "grid-cols-3"}`}>
            <article class="rounded-2xl border border-stone-200 bg-white/80 p-4">
              <h3 class="text-sm font-semibold text-stone-900">Capability Cache</h3>
              <p class="mt-2 text-xs text-stone-600">Hits: {summary.cacheSummary.capability.hits}</p>
              <p class="mt-1 text-xs text-stone-600">Misses: {summary.cacheSummary.capability.misses}</p>
              <p class="mt-1 text-xs text-stone-600">Entries: {summary.cacheSummary.capability.entries}</p>
            </article>
            <article class="rounded-2xl border border-stone-200 bg-white/80 p-4">
              <h3 class="text-sm font-semibold text-stone-900">Recipe Cache</h3>
              <p class="mt-2 text-xs text-stone-600">Hits: {summary.cacheSummary.recipe.hits}</p>
              <p class="mt-1 text-xs text-stone-600">Misses: {summary.cacheSummary.recipe.misses}</p>
              <p class="mt-1 text-xs text-stone-600">Entries: {summary.cacheSummary.recipe.entries}</p>
            </article>
            <article class="rounded-2xl border border-stone-200 bg-white/80 p-4">
              <h3 class="text-sm font-semibold text-stone-900">Translation Cache</h3>
              <p class="mt-2 text-xs text-stone-600">Hits: {summary.cacheSummary.translation.hits}</p>
              <p class="mt-1 text-xs text-stone-600">Misses: {summary.cacheSummary.translation.misses}</p>
              <p class="mt-1 text-xs text-stone-600">Entries: {summary.cacheSummary.translation.entries}</p>
            </article>
          </div>
        </section>

        <section class="mt-5 space-y-3 rounded-[24px] border border-stone-200/80 bg-stone-50/70 p-4">
          <div>
            <p class="text-sm font-semibold text-stone-900">Provider Summary</p>
            <p class="text-xs text-stone-500">
              The latest provider selection and runtime status are collected from shared metrics and tab session state.
            </p>
          </div>

          <div class="info-grid mt-0">
            <div class="info-row">
              <span>Last provider selection</span>
              <strong>{summary.lastProviderSelection?.providerId ?? "none"}</strong>
            </div>
            <div class="info-row">
              <span>Selection reason</span>
              <strong>{summary.lastProviderSelection?.reason ?? "Unavailable"}</strong>
            </div>
            <div class="info-row">
              <span>LLM assist invoked</span>
              <strong>{summary.metrics.counters["llm.assist.invoked"] ?? 0}</strong>
            </div>
            <div class="info-row">
              <span>Browser target</span>
              <strong>{summary.browserTarget.family}</strong>
            </div>
            <div class="info-row">
              <span>Offscreen support</span>
              <strong>{summary.browserTarget.supportsOffscreen ? "Yes" : "No"}</strong>
            </div>
            <div class="info-row">
              <span>Side panel support</span>
              <strong>{summary.browserTarget.supportsSidePanel ? "Yes" : "No"}</strong>
            </div>
            <div class="info-row">
              <span>WebGPU support</span>
              <strong>{summary.browserTarget.supportsWebGpu ? "Yes" : "No"}</strong>
            </div>
            <div class="info-row">
              <span>Built-in AI support</span>
              <strong>{summary.browserTarget.supportsBuiltInAi ? "Yes" : "No"}</strong>
            </div>
          </div>

          <div class="space-y-2 rounded-2xl border border-stone-200 bg-white/80 p-3">
            <p class="text-xs font-semibold uppercase tracking-[0.16em] text-stone-500">Browser notes</p>
            <p class="text-xs leading-5 text-stone-600">{summary.browserTarget.browserNote}</p>
            <p class="text-xs leading-5 text-stone-600">{summary.browserTarget.webllmConstraintNote}</p>
          </div>
        </section>

        <section class="mt-5 space-y-3 rounded-[24px] border border-stone-200/80 bg-stone-50/70 p-4">
          <div>
            <p class="text-sm font-semibold text-stone-900">WebLLM Diagnostics</p>
            <p class="text-xs text-stone-500">
              Host, transport, cache reuse, and hardware context are shown here so degraded WebLLM paths stay explainable.
            </p>
          </div>

          <div class="info-grid mt-0">
            <div class="info-row">
              <span>State</span>
              <strong>{summary.webllmDiagnostics?.state ?? "uninitialized"}</strong>
            </div>
            <div class="info-row">
              <span>Model</span>
              <strong>{summary.webllmDiagnostics?.model ?? summary.preferredWebllmModel}</strong>
            </div>
            <div class="info-row">
              <span>Host</span>
              <strong>{summary.webllmDiagnostics?.host ?? "none"}</strong>
            </div>
            <div class="info-row">
              <span>Transport</span>
              <strong>{summary.webllmDiagnostics?.transport ?? "none"}</strong>
            </div>
            <div class="info-row">
              <span>Load source</span>
              <strong>{summary.webllmDiagnostics?.loadSource ?? "unknown"}</strong>
            </div>
            <div class="info-row">
              <span>Last host check</span>
              <strong>{summary.webllmDiagnostics?.hostCheckedAt ?? "Unavailable"}</strong>
            </div>
            <div class="info-row">
              <span>Initialized at</span>
              <strong>{summary.webllmDiagnostics?.initializedAt ?? "Unavailable"}</strong>
            </div>
            <div class="info-row">
              <span>Warmed up at</span>
              <strong>{summary.webllmDiagnostics?.warmedUpAt ?? "Unavailable"}</strong>
            </div>
            <div class="info-row">
              <span>GPU vendor</span>
              <strong>{summary.webllmDiagnostics?.gpuVendor ?? "Unavailable"}</strong>
            </div>
            <div class="info-row">
              <span>Max storage buffer</span>
              <strong>{summary.webllmDiagnostics?.maxStorageBufferBindingSize ?? "Unavailable"}</strong>
            </div>
          </div>

          <div class="space-y-2 rounded-2xl border border-stone-200 bg-white/80 p-3">
            <p class="text-xs leading-5 text-stone-600">{summary.webllmDiagnostics?.browserConstraintNote}</p>
            {#if summary.webllmDiagnostics?.lastError}
              <p class="text-xs leading-5 text-rose-700">{summary.webllmDiagnostics.lastError}</p>
            {/if}
            {#if summary.webllmRuntimeNote}
              <p class="text-xs leading-5 text-stone-600">{summary.webllmRuntimeNote}</p>
            {/if}
          </div>
        </section>

        <section class="mt-5 space-y-3 rounded-[24px] border border-stone-200/80 bg-stone-50/70 p-4">
          <div>
            <p class="text-sm font-semibold text-stone-900">Recent Events / Logs</p>
            <p class="text-xs text-stone-500">
              Recent events are persisted by the shared logger so they can be inspected from the sidepanel and options page.
            </p>
          </div>

          <div class="space-y-2">
            {#if summary.recentLogs.length === 0}
              <p class="text-xs text-stone-500">No recent events recorded yet.</p>
            {:else}
              {#each summary.recentLogs.slice(0, 20) as log (log.id)}
                <article class="rounded-2xl border border-stone-200 bg-white/80 px-3 py-2">
                  <div class="flex items-center justify-between gap-3 text-xs">
                    <strong class="text-stone-900">{log.scope}</strong>
                    <span class="text-stone-400">{log.createdAt}</span>
                  </div>
                  <p class="mt-1 text-xs font-medium uppercase tracking-[0.16em] text-stone-500">{log.level}</p>
                  <p class="mt-1 text-xs leading-5 text-stone-700">{log.message}</p>
                </article>
              {/each}
            {/if}
          </div>
        </section>

        {#if surface === "options"}
          <section class="mt-5 space-y-3 rounded-[24px] border border-stone-200/80 bg-stone-50/70 p-4">
            <div>
              <p class="text-sm font-semibold text-stone-900">Release Checklist</p>
              <p class="text-xs text-stone-500">
                Use this as the final pre-publish pass for native flow, fallback, cache, recovery, permissions, and build readiness.
              </p>
            </div>

            <div class="space-y-2">
              {#each summary.releaseChecklist as item (item.id)}
                <article class="rounded-2xl border border-stone-200 bg-white/80 px-3 py-2">
                  <p class="text-sm font-semibold text-stone-900">{item.title}</p>
                  <p class="mt-1 text-xs leading-5 text-stone-600">{item.description}</p>
                </article>
              {/each}
            </div>

            <div class="space-y-2 rounded-2xl border border-stone-200 bg-white/80 p-3">
              <p class="text-xs font-semibold uppercase tracking-[0.16em] text-stone-500">Verification focus</p>
              {#each summary.verificationHighlights as item, index (`${index}-${item}`)}
                <p class="text-xs leading-5 text-stone-600">{item}</p>
              {/each}
            </div>
          </section>
        {/if}
      {/if}

      <section class="mt-5 space-y-3">
        <div>
          <p class="text-sm font-semibold text-stone-900">
            {surface === "popup" ? "Current page providers" : "Current tab"}
          </p>
          {#if surface !== "popup"}
            <p class="text-xs text-stone-500">
              {summary.currentTabTitle ?? "No active tab title"}
            </p>
            <p class="mt-1 break-all text-xs text-stone-400">
              {summary.currentTabUrl ?? "No active webpage context"}
            </p>
          {/if}
        </div>

        <div class={`grid gap-3 ${compact ? "grid-cols-1" : "grid-cols-2"}`}>
          {#each summary.providers as provider (provider.id)}
            <article class="rounded-2xl border border-stone-200/80 bg-stone-50/80 p-4">
              <div class="flex items-start justify-between gap-3">
                <div>
                  <p class="text-[11px] font-semibold uppercase tracking-[0.2em] text-stone-500">
                    Level {provider.level}
                  </p>
                  <h2 class="mt-1 text-sm font-semibold text-stone-900">{provider.name}</h2>
                  <p class="mt-1 text-xs leading-5 text-stone-500">{provider.description}</p>
                </div>
                <span class={`inline-flex rounded-full border px-2.5 py-1 text-[11px] font-semibold ${providerToneMap[provider.state]}`}>
                  {provider.state}
                </span>
              </div>

              <p class="mt-3 text-xs leading-5 text-stone-600">{provider.detail}</p>

              <div class="mt-3 space-y-1 rounded-2xl border border-stone-200/80 bg-white/80 p-3">
                <div class="flex items-center justify-between gap-3 text-xs text-stone-600">
                  <span>Current pair</span>
                  <strong class="text-stone-900">
                    {summary.currentLanguagePair.source ?? "auto"} -> {summary.currentLanguagePair.target}
                  </strong>
                </div>
                <div class="flex items-center justify-between gap-3 text-xs text-stone-600">
                  <span>Pair supported</span>
                  <strong class={provider.pairSupported ? "text-emerald-700" : "text-rose-700"}>
                    {provider.pairSupported ? "Yes" : "No"}
                  </strong>
                </div>
                {#if provider.pairSupportReason}
                  <p class="text-xs leading-5 text-stone-500">{provider.pairSupportReason}</p>
                {/if}
              </div>

              {#if provider.id === "wasm-nmt"}
                <div class="mt-3 grid gap-2">
                  <button
                    class="secondary-button w-full justify-center"
                    type="button"
                    onclick={handleInitializeWasmNmt}
                    disabled={!summary.wasmNmtEnabled || !provider.canInitialize}
                  >
                    Initialize WASM NMT
                  </button>
                  <button
                    class="secondary-button w-full justify-center"
                    type="button"
                    onclick={handleRetryWasmNmt}
                    disabled={!summary.wasmNmtEnabled || !provider.canRetry}
                  >
                    Retry
                  </button>
                </div>
              {:else if provider.id === "webllm"}
                <div class="mt-3 grid gap-2">
                  <button
                    class="secondary-button w-full justify-center"
                    type="button"
                    onclick={handleInitializeWebllm}
                    disabled={!summary.webllmEnabled || !provider.canInitialize}
                  >
                    Initialize WebLLM
                  </button>
                  <button
                    class="secondary-button w-full justify-center"
                    type="button"
                    onclick={handleWarmupWebllm}
                    disabled={!summary.webllmEnabled || !provider.canWarmup}
                  >
                    Warm up
                  </button>
                  <button
                    class="secondary-button w-full justify-center"
                    type="button"
                    onclick={handleRetryWebllm}
                    disabled={!summary.webllmEnabled || !provider.canRetry}
                  >
                    Retry
                  </button>
                </div>
              {:else}
                <button
                  class="secondary-button mt-3 w-full justify-center"
                  type="button"
                  disabled
                >
                  {provider.actionLabel}
                </button>
              {/if}
            </article>
          {/each}
        </div>
      </section>
    {/if}
  </section>
</main>
