<script lang="ts">
  import { onMount } from "svelte";
  import appConfig from "~/app.config";
  import type { DashboardPageRoute } from "~/lib/browser/dashboard-page";
  import {
    COMMON_LANGUAGE_OPTIONS,
    MODE_PRESETS,
    START_BEHAVIOR_OPTIONS,
    applyModePreset,
    getAppSettingsSummary,
    initializeWasmNmtProvider,
    initializeWebLlmProvider,
    openCurrentPageLauncherHint,
    parseProviderPriorityOrderInput,
    refreshOllamaModels,
    resetAllSettingsAction,
    resetCapabilityCacheAction,
    resetProviderStatesAction,
    resetRecipeCacheAction,
    resetTranslationCacheAction,
    retryWasmNmtProvider,
    retryWebLlmProvider,
    saveAppStartBehavior,
    saveAutoFallbackValue,
    saveAutoSwitchToDefaultLanguage,
    saveAutoVerifyValue,
    saveCacheEnabledValue,
    saveDebugValue,
    saveDefaultLanguage,
    saveDetectionStrictnessValue,
    saveDiagnosticsEnabledValue,
    saveLlmRecipeAssistValue,
    saveLocaleNormalizationStrategyValue,
    saveMaxCacheEntriesValue,
    saveMaxRecentLogsValue,
    saveMaxRetryCount,
    saveMinConfidenceValue,
    saveNativeFirstEnabled,
    saveOllamaBaseUrlAndPort,
    saveOllamaHealthCheckIntervalValue,
    savePerformanceTracingEnabledValue,
    savePreferredFallback,
    savePreferOffline,
    saveProviderPriority,
    saveQualityStrategyValue,
    saveRecipeCacheEnabledValue,
    saveRecipeCacheTtlValue,
    saveTranslationCacheEnabledValue,
    saveWasmNmtAutoInitializeValue,
    saveWasmNmtEnabledValue,
    saveWebllmAutoWarmupValue,
    testOllamaConnection,
    warmupWebLlmProvider,
    type AppSettingsSummary,
  } from "~/lib/shared/app-settings-summary";
  import type { TranslationProviderId } from "~/lib/translation/providers/base";
  import AppShell from "../components/AppShell.svelte";
  import FormField from "../components/FormField.svelte";
  import ProviderCard from "../components/ProviderCard.svelte";
  import SectionCard from "../components/SectionCard.svelte";
  import ToggleSwitch from "../components/ToggleSwitch.svelte";

  interface Props {
    navigate: (route: DashboardPageRoute) => void;
  }

  const detectionOptions = [
    { value: "relaxed", label: "Relaxed" },
    { value: "balanced", label: "Balanced" },
    { value: "strict", label: "Strict" },
  ] as const;

  const normalizationOptions = [
    { value: "smart", label: "Smart" },
    { value: "exact", label: "Exact" },
    { value: "base-locale", label: "Base Locale" },
  ] as const;

  const qualityOptions = [
    { value: "speed", label: "Speed" },
    { value: "balanced", label: "Balanced" },
    { value: "quality", label: "Quality" },
  ] as const;

  let { navigate }: Props = $props();
  let summary = $state<AppSettingsSummary | null>(null);
  let busyAction = $state("");
  let notice = $state("");
  let providerPriorityDraft = $state("");
  let ollamaBaseUrl = $state("");
  let ollamaPort = $state("");

  function syncDrafts(nextSummary: AppSettingsSummary) {
    providerPriorityDraft = nextSummary.settings.providerPriorityOrder.join(", ");
    ollamaBaseUrl = nextSummary.ollama.baseUrl;
    ollamaPort = nextSummary.ollama.port;
  }

  async function loadSummary() {
    const nextSummary = await getAppSettingsSummary();
    summary = nextSummary;
    syncDrafts(nextSummary);
  }

  async function runAction(
    label: string,
    action: () => Promise<AppSettingsSummary>,
    successMessage?: string,
  ) {
    busyAction = label;
    notice = "";

    try {
      const nextSummary = await action();
      summary = nextSummary;
      syncDrafts(nextSummary);
      notice = successMessage ?? `${label} updated.`;
    } catch (error) {
      notice = error instanceof Error ? error.message : "Something went wrong.";
    } finally {
      busyAction = "";
    }
  }

  function providerRole(providerId: AppSettingsSummary["providers"][number]["id"]): string {
    if (providerId === "native-site-switch") {
      return "Primary site-native route";
    }
    if (providerId === "browser-built-in-translation") {
      return "Capability summary only";
    }
    if (providerId === "ollama") {
      return "Preferred local server fallback";
    }
    if (providerId === "webllm") {
      return "In-browser enhancement";
    }
    if (providerId === "wasm-nmt") {
      return "Offline baseline fallback";
    }
    return "Deterministic last-resort fallback";
  }

  function providerAvailability(provider: AppSettingsSummary["providers"][number]): string {
    if (provider.supported === false) {
      return "Unavailable";
    }

    if (provider.state === "ready") {
      return "Ready";
    }

    if (provider.state === "unsupported") {
      return "Unsupported";
    }

    return "Conditional";
  }

  function visibleProviders(providers: AppSettingsSummary["providers"]) {
    return providers.filter(
      (provider) =>
        provider.id === "native-site-switch" ||
        provider.id === "browser-built-in-translation" ||
        provider.id === "ollama" ||
        provider.id === "webllm" ||
        provider.id === "wasm-nmt" ||
        provider.id === "mock",
    );
  }

  async function handleOpenCurrentPageLauncherHint() {
    busyAction = "Launcher hint";
    notice = "";

    try {
      const result = await openCurrentPageLauncherHint();
      summary = result.summary;
      syncDrafts(result.summary);
      notice = result.message;
    } catch (error) {
      notice = error instanceof Error ? error.message : "Unable to open page launcher hint.";
    } finally {
      busyAction = "";
    }
  }

  onMount(() => {
    void loadSummary();
  });
</script>

<AppShell
  activeRoute="settings"
  eyebrow="Dashboard page"
  title={appConfig.pageTitles.settings}
  copy="This page is now the real settings surface for language policy, providers, caching, and diagnostics. Dashboard keeps the runtime console, while Settings owns persistent configuration."
  routeLabel="Persistent settings"
  routeTone="success"
  onNavigate={navigate}
>
  {#if !summary}
    <SectionCard
      eyebrow="Loading"
      title="Reading extension settings."
      copy="Collecting storage-backed preferences, runtime summaries, provider states, and diagnostics."
      badgeLabel="Please wait"
      badgeTone="accent"
    />
  {:else}
    <div class="grid gap-4">
      {#if notice}
        <SectionCard
          eyebrow="Latest update"
          title="Settings change recorded."
          copy={notice}
          badgeLabel={busyAction || "Ready"}
          badgeTone="accent"
        />
      {/if}

      <SectionCard
        eyebrow="General"
        title="Baseline behavior"
        copy="Set the language goal, keep Native First aligned with that goal, and decide how much capability the app should prepare up front."
        badgeLabel={MODE_PRESETS[summary.settings.defaultMode].title}
        badgeTone="success"
      >
        <div class="field-grid">
          <FormField label="Default language" hint="Stored as the preferred target language.">
            <select
              class="select-input"
              value={summary.settings.defaultTargetLanguage}
              onchange={(event) =>
                runAction(
                  "Default language",
                  () => saveDefaultLanguage((event.currentTarget as HTMLSelectElement).value),
                  "Default language updated.",
                )}
            >
              {#each COMMON_LANGUAGE_OPTIONS as option (option.code)}
                <option value={option.code}>{option.label}</option>
              {/each}
            </select>
          </FormField>

          <FormField label="Default mode" hint="Applies the mode preset and its recommended defaults.">
            <select
              class="select-input"
              value={summary.settings.defaultMode}
              onchange={(event) =>
                runAction(
                  "Default mode",
                  () => applyModePreset((event.currentTarget as HTMLSelectElement).value as "lite" | "balanced" | "quality"),
                  "Mode preset updated.",
                )}
            >
              {#each Object.values(MODE_PRESETS) as preset (preset.id)}
                <option value={preset.id}>{preset.title}</option>
              {/each}
            </select>
          </FormField>
        </div>

        <div class="field-grid">
          <div class="toggle-row">
            <div>
              <p class="text-sm font-semibold text-stone-900">Native First</p>
              <p class="toggle-copy">
                Prefer site-native language controls before any translation fallback path.
              </p>
            </div>
            <ToggleSwitch
              checked={summary.settings.nativeFirst}
              onToggle={(value) =>
                runAction(
                  "Native First",
                  () => saveNativeFirstEnabled(value),
                  "Native First updated.",
                )}
            />
          </div>

          <div class="toggle-row">
            <div>
              <p class="text-sm font-semibold text-stone-900">Auto switch to default language</p>
              <p class="toggle-copy">
                Entering a supported site should move toward your default language automatically.
              </p>
            </div>
            <ToggleSwitch
              checked={summary.settings.autoSwitchToDefaultLanguage}
              onToggle={(value) =>
                runAction(
                  "Auto switch",
                  () => saveAutoSwitchToDefaultLanguage(value),
                  "Auto switch preference updated.",
                )}
            />
          </div>
        </div>

        <FormField
          label="App start behavior"
          hint="Maps directly to the existing startup policy used by the runtime."
        >
          <select
            class="select-input"
            value={summary.settings.startupMode}
            onchange={(event) =>
              runAction(
                "App start behavior",
                () =>
                  saveAppStartBehavior(
                    (event.currentTarget as HTMLSelectElement).value as "lite" | "auto" | "enhanced",
                  ),
                "Startup behavior updated.",
              )}
          >
            {#each START_BEHAVIOR_OPTIONS as option (option.value)}
              <option value={option.value}>{option.label}</option>
            {/each}
          </select>
        </FormField>
      </SectionCard>

      <SectionCard
        eyebrow="Providers"
        title="Provider availability and quick actions"
        copy="These cards summarize provider status without pushing provider-specific implementation into the page. Quick actions route through the unified settings façade."
        badgeLabel={`${visibleProviders(summary.providers).length} cards`}
      >
        <div class="grid gap-4 xl:grid-cols-2">
          {#each visibleProviders(summary.providers) as provider (provider.id)}
            <ProviderCard
              {provider}
              availability={providerAvailability(provider)}
              role={providerRole(provider.id)}
            >
              <div class="flex flex-wrap gap-3">
                {#if provider.id === "native-site-switch"}
                  <button
                    class="secondary-button"
                    type="button"
                    onclick={() =>
                      runAction(
                        "Native First",
                        () => saveNativeFirstEnabled(!summary!.settings.nativeFirst),
                        "Native First toggled.",
                      )}
                  >
                    {summary.settings.nativeFirst ? "Disable Native First" : "Enable Native First"}
                  </button>
                  <button class="secondary-button" type="button" onclick={handleOpenCurrentPageLauncherHint}>
                    Open current page launcher hint
                  </button>
                {:else if provider.id === "browser-built-in-translation"}
                  <button
                    class="secondary-button"
                    type="button"
                    onclick={() =>
                      runAction(
                        "Lite preset",
                        () => applyModePreset("lite"),
                        "Lite preset applied.",
                      )}
                  >
                    Apply Lite preset
                  </button>
                {:else if provider.id === "ollama"}
                  <button
                    class="secondary-button"
                    type="button"
                    onclick={() =>
                      runAction(
                        "Ollama connection",
                        () => testOllamaConnection(),
                        "Ollama connection status refreshed.",
                      )}
                  >
                    Test connection
                  </button>
                  <button
                    class="secondary-button"
                    type="button"
                    onclick={() =>
                      runAction(
                        "Ollama models",
                        () => refreshOllamaModels(),
                        "Ollama model list refreshed.",
                      )}
                  >
                    Refresh models
                  </button>
                  <button
                    class="secondary-button"
                    type="button"
                    onclick={() =>
                      runAction(
                        "Preferred fallback",
                        () => savePreferredFallback("ollama"),
                        "Ollama set as preferred fallback.",
                      )}
                  >
                    Set preferred fallback
                  </button>
                {:else if provider.id === "webllm"}
                  <button
                    class="secondary-button"
                    type="button"
                    onclick={() =>
                      runAction(
                        "WebLLM initialize",
                        () => initializeWebLlmProvider(),
                        "WebLLM initialization triggered.",
                      )}
                  >
                    Initialize
                  </button>
                  <button
                    class="secondary-button"
                    type="button"
                    onclick={() =>
                      runAction(
                        "WebLLM warmup",
                        () => warmupWebLlmProvider(),
                        "WebLLM warmup triggered.",
                      )}
                  >
                    Warmup
                  </button>
                  <button
                    class="secondary-button"
                    type="button"
                    onclick={() =>
                      runAction(
                        "WebLLM retry",
                        () => retryWebLlmProvider(),
                        "WebLLM retry triggered.",
                      )}
                  >
                    Retry
                  </button>
                {:else if provider.id === "wasm-nmt"}
                  <button
                    class="secondary-button"
                    type="button"
                    onclick={() =>
                      runAction(
                        "WASM initialize",
                        () => initializeWasmNmtProvider(),
                        "WASM NMT initialization triggered.",
                      )}
                  >
                    Initialize
                  </button>
                  <button
                    class="secondary-button"
                    type="button"
                    onclick={() =>
                      runAction(
                        "WASM retry",
                        () => retryWasmNmtProvider(),
                        "WASM NMT retry triggered.",
                      )}
                  >
                    Retry
                  </button>
                {:else if provider.id === "mock"}
                  <button
                    class="secondary-button"
                    type="button"
                    onclick={() =>
                      runAction(
                        "Mock fallback",
                        () => savePreferredFallback("mock"),
                        "Mock set as preferred fallback.",
                      )}
                  >
                    Set preferred fallback
                  </button>
                {/if}
              </div>
            </ProviderCard>
          {/each}
        </div>
      </SectionCard>

      <SectionCard
        eyebrow="Language & Switching"
        title="Detection and switching strategy"
        copy="Control how aggressive language inference should be, when LLM assistance helps, and whether the extension should verify or auto-fallback on your behalf."
        badgeLabel="Routing policy"
      >
        <div class="field-grid">
          <FormField label="Detection strictness" hint="How conservative the resolver should be before acting.">
            <select
              class="select-input"
              value={summary.settings.detectionStrictness}
              onchange={(event) =>
                runAction(
                  "Detection strictness",
                  () =>
                    saveDetectionStrictnessValue(
                      (event.currentTarget as HTMLSelectElement).value as "relaxed" | "balanced" | "strict",
                    ),
                  "Detection strictness updated.",
                )}
            >
              {#each detectionOptions as option (option.value)}
                <option value={option.value}>{option.label}</option>
              {/each}
            </select>
          </FormField>

          <FormField label="Locale normalization strategy" hint="How locale variants should be normalized before matching.">
            <select
              class="select-input"
              value={summary.settings.localeNormalizationStrategy}
              onchange={(event) =>
                runAction(
                  "Locale normalization",
                  () =>
                    saveLocaleNormalizationStrategyValue(
                      (event.currentTarget as HTMLSelectElement).value as "smart" | "exact" | "base-locale",
                    ),
                  "Locale normalization strategy updated.",
                )}
            >
              {#each normalizationOptions as option (option.value)}
                <option value={option.value}>{option.label}</option>
              {/each}
            </select>
          </FormField>
        </div>

        <div class="field-grid">
          <div class="toggle-row">
            <div>
              <p class="text-sm font-semibold text-stone-900">Recipe cache</p>
              <p class="toggle-copy">Allow site recipe hints to be reused across matching pages.</p>
            </div>
            <ToggleSwitch
              checked={summary.settings.recipeCacheEnabled}
              onToggle={(value) =>
                runAction(
                  "Recipe cache",
                  () => saveRecipeCacheEnabledValue(value),
                  "Recipe cache preference updated.",
                )}
            />
          </div>

          <div class="toggle-row">
            <div>
              <p class="text-sm font-semibold text-stone-900">LLM-assisted detection</p>
              <p class="toggle-copy">Allow LLM assistance to supplement heuristic detection signals.</p>
            </div>
            <ToggleSwitch
              checked={summary.settings.llmRecipeAssistEnabled}
              onToggle={(value) =>
                runAction(
                  "LLM recipe assist",
                  () => saveLlmRecipeAssistValue(value),
                  "LLM-assisted detection updated.",
                )}
            />
          </div>

          <div class="toggle-row">
            <div>
              <p class="text-sm font-semibold text-stone-900">Auto verify</p>
              <p class="toggle-copy">Allow the extension to automatically verify stronger recipe hints.</p>
            </div>
            <ToggleSwitch
              checked={summary.settings.autoVerify}
              onToggle={(value) =>
                runAction(
                  "Auto verify",
                  () => saveAutoVerifyValue(value),
                  "Auto verify updated.",
                )}
            />
          </div>

          <div class="toggle-row">
            <div>
              <p class="text-sm font-semibold text-stone-900">Auto fallback</p>
              <p class="toggle-copy">Allow the runtime to fallback automatically when native switching is insufficient.</p>
            </div>
            <ToggleSwitch
              checked={summary.settings.autoFallback}
              onToggle={(value) =>
                runAction(
                  "Auto fallback",
                  () => saveAutoFallbackValue(value),
                  "Auto fallback updated.",
                )}
            />
          </div>
        </div>

        <FormField label="Min confidence before skipping LLM" hint="Lower values make the resolver trust heuristics sooner.">
          <input
            class="text-input"
            type="number"
            min="0"
            max="1"
            step="0.01"
            value={summary.settings.minConfidenceForSkippingLlm}
            onchange={(event) =>
              runAction(
                "Min confidence",
                () => saveMinConfidenceValue(Number((event.currentTarget as HTMLInputElement).value)),
                "Minimum confidence updated.",
              )}
          />
        </FormField>
      </SectionCard>

      <SectionCard
        eyebrow="Translation & Fallback"
        title="Fallback routing defaults"
        copy="Choose the preferred fallback provider, control offline bias, and decide how hard the runtime should push for quality before giving up."
        badgeLabel={summary.settings.preferredFallbackProvider}
        badgeTone="accent"
      >
        <div class="field-grid">
          <FormField label="Preferred fallback provider" hint="The first managed fallback provider to prefer when available.">
            <select
              class="select-input"
              value={summary.settings.preferredFallbackProvider}
              onchange={(event) =>
                runAction(
                  "Preferred fallback provider",
                  () =>
                    savePreferredFallback(
                      (event.currentTarget as HTMLSelectElement).value as TranslationProviderId,
                    ),
                  "Preferred fallback provider updated.",
                )}
            >
              <option value="ollama">Ollama</option>
              <option value="wasm-nmt">WASM NMT</option>
              <option value="webllm">WebLLM</option>
              <option value="mock">Mock</option>
            </select>
          </FormField>

          <FormField label="Quality strategy" hint="High-level quality tradeoff when choosing a fallback path.">
            <select
              class="select-input"
              value={summary.settings.qualityStrategy}
              onchange={(event) =>
                runAction(
                  "Quality strategy",
                  () =>
                    saveQualityStrategyValue(
                      (event.currentTarget as HTMLSelectElement).value as "speed" | "balanced" | "quality",
                    ),
                  "Quality strategy updated.",
                )}
            >
              {#each qualityOptions as option (option.value)}
                <option value={option.value}>{option.label}</option>
              {/each}
            </select>
          </FormField>
        </div>

        <FormField
          label="Provider priority order"
          hint="Comma-separated priority order. Example: ollama, wasm-nmt, webllm, mock"
        >
          <input
            class="text-input"
            bind:value={providerPriorityDraft}
            onchange={() =>
              runAction(
                "Provider priority",
                () => saveProviderPriority(parseProviderPriorityOrderInput(providerPriorityDraft)),
                "Provider priority order updated.",
              )}
          />
        </FormField>

        <div class="field-grid">
          <div class="toggle-row">
            <div>
              <p class="text-sm font-semibold text-stone-900">Prefer offline fallback</p>
              <p class="toggle-copy">Bias fallback routing toward offline-capable providers when possible.</p>
            </div>
            <ToggleSwitch
              checked={summary.settings.preferOfflineFallback}
              onToggle={(value) =>
                runAction(
                  "Prefer offline fallback",
                  () => savePreferOffline(value),
                  "Offline fallback preference updated.",
                )}
            />
          </div>

          <FormField label="Max retry" hint="Number of retries before the runtime gives up on a managed fallback path.">
            <input
              class="text-input"
              type="number"
              min="0"
              max="10"
              step="1"
              value={summary.settings.maxRetry}
              onchange={(event) =>
                runAction(
                  "Max retry",
                  () => saveMaxRetryCount(Number((event.currentTarget as HTMLInputElement).value)),
                  "Maximum retry count updated.",
                )}
            />
          </FormField>
        </div>
      </SectionCard>

      <SectionCard
        eyebrow="Cache & Runtime"
        title="Persistence, warmup, and reset controls"
        copy="Tune cache behavior, lightweight runtime defaults, Ollama health checks, and one-click reset actions for the current extension state."
        badgeLabel="Runtime hygiene"
      >
        <div class="field-grid">
          <div class="toggle-row">
            <div>
              <p class="text-sm font-semibold text-stone-900">Capability cache</p>
              <p class="toggle-copy">Use storage-backed capability cache as the main page capability snapshot layer.</p>
            </div>
            <ToggleSwitch
              checked={summary.settings.cacheEnabled}
              onToggle={(value) =>
                runAction(
                  "Capability cache",
                  () => saveCacheEnabledValue(value),
                  "Capability cache updated.",
                )}
            />
          </div>

          <div class="toggle-row">
            <div>
              <p class="text-sm font-semibold text-stone-900">Recipe cache</p>
              <p class="toggle-copy">Allow recipe hints to stay cached for future pages.</p>
            </div>
            <ToggleSwitch
              checked={summary.settings.recipeCacheEnabled}
              onToggle={(value) =>
                runAction(
                  "Recipe cache",
                  () => saveRecipeCacheEnabledValue(value),
                  "Recipe cache updated.",
                )}
            />
          </div>

          <div class="toggle-row">
            <div>
              <p class="text-sm font-semibold text-stone-900">Translation cache</p>
              <p class="toggle-copy">Keep translation results available for repeated page segments.</p>
            </div>
            <ToggleSwitch
              checked={summary.settings.translationCacheEnabled}
              onToggle={(value) =>
                runAction(
                  "Translation cache",
                  () => saveTranslationCacheEnabledValue(value),
                  "Translation cache updated.",
                )}
            />
          </div>

          <div class="toggle-row">
            <div>
              <p class="text-sm font-semibold text-stone-900">WebLLM auto warmup</p>
              <p class="toggle-copy">Automatically warm WebLLM when the enhanced path becomes active.</p>
            </div>
            <ToggleSwitch
              checked={summary.settings.webllmAutoWarmup}
              onToggle={(value) =>
                runAction(
                  "WebLLM auto warmup",
                  () => saveWebllmAutoWarmupValue(value),
                  "WebLLM auto warmup updated.",
                )}
            />
          </div>
        </div>

        <div class="field-grid">
          <FormField label="Cache TTL (hours)" hint="Current unified TTL input is wired to recipe cache retention.">
            <input
              class="text-input"
              type="number"
              min="1"
              step="1"
              value={summary.settings.recipeCacheTtlHours}
              onchange={(event) =>
                runAction(
                  "Cache TTL",
                  () => saveRecipeCacheTtlValue(Number((event.currentTarget as HTMLInputElement).value)),
                  "Cache TTL updated.",
                )}
            />
          </FormField>

          <FormField label="Max entries" hint="Cap for recent cache persistence.">
            <input
              class="text-input"
              type="number"
              min="10"
              step="10"
              value={summary.settings.maxCacheEntries}
              onchange={(event) =>
                runAction(
                  "Max cache entries",
                  () => saveMaxCacheEntriesValue(Number((event.currentTarget as HTMLInputElement).value)),
                  "Max cache entries updated.",
                )}
            />
          </FormField>

          <FormField label="Ollama base URL" hint="Host part of the stored Ollama endpoint.">
            <input class="text-input" bind:value={ollamaBaseUrl} />
          </FormField>

          <FormField label="Ollama port" hint="Port used when building the stored endpoint URL.">
            <input class="text-input" bind:value={ollamaPort} />
          </FormField>

          <FormField label="Ollama health check interval (minutes)" hint="Persistence only for now; available to future health workflows.">
            <input
              class="text-input"
              type="number"
              min="1"
              step="1"
              value={summary.settings.ollamaHealthCheckIntervalMinutes}
              onchange={(event) =>
                runAction(
                  "Ollama health interval",
                  () =>
                    saveOllamaHealthCheckIntervalValue(
                      Number((event.currentTarget as HTMLInputElement).value),
                    ),
                  "Ollama health check interval updated.",
                )}
            />
          </FormField>

          <FormField label="WASM NMT controls" hint="Keep offline baseline initialization behavior manageable from settings.">
            <div class="grid gap-3">
              <button
                class="secondary-button"
                type="button"
                onclick={() =>
                  runAction(
                    "WASM enable",
                    () => saveWasmNmtEnabledValue(!summary!.settings.wasmNmtEnabled),
                    "WASM NMT enabled state updated.",
                  )}
              >
                {summary.settings.wasmNmtEnabled ? "Disable WASM NMT" : "Enable WASM NMT"}
              </button>
              <button
                class="secondary-button"
                type="button"
                onclick={() =>
                  runAction(
                    "WASM auto init",
                    () =>
                      saveWasmNmtAutoInitializeValue(!summary!.settings.wasmNmtAutoInitialize),
                    "WASM auto initialize updated.",
                  )}
              >
                {summary.settings.wasmNmtAutoInitialize
                  ? "Disable WASM auto initialize"
                  : "Enable WASM auto initialize"}
              </button>
            </div>
          </FormField>
        </div>

        <div class="flex flex-wrap gap-3">
          <button
            class="secondary-button"
            type="button"
            onclick={() =>
              runAction(
                "Ollama endpoint",
                () => saveOllamaBaseUrlAndPort(ollamaBaseUrl, ollamaPort),
                "Ollama endpoint saved.",
              )}
          >
            Save Ollama endpoint
          </button>
          <button
            class="secondary-button"
            type="button"
            onclick={() =>
              runAction(
                "Reset capability cache",
                () => resetCapabilityCacheAction(),
                "Capability cache reset.",
              )}
          >
            Reset capability cache
          </button>
          <button
            class="secondary-button"
            type="button"
            onclick={() =>
              runAction(
                "Reset recipe cache",
                () => resetRecipeCacheAction(),
                "Recipe cache reset.",
              )}
          >
            Reset recipe cache
          </button>
          <button
            class="secondary-button"
            type="button"
            onclick={() =>
              runAction(
                "Reset translation cache",
                () => resetTranslationCacheAction(),
                "Translation cache reset.",
              )}
          >
            Reset translation cache
          </button>
          <button
            class="secondary-button"
            type="button"
            onclick={() =>
              runAction(
                "Reset provider states",
                () => resetProviderStatesAction(),
                "Provider states reset.",
              )}
          >
            Reset provider states
          </button>
          <button
            class="secondary-button"
            type="button"
            onclick={() =>
              runAction(
                "Reset all settings",
                () => resetAllSettingsAction(),
                "All settings reset to defaults.",
              )}
          >
            Reset all settings
          </button>
        </div>
      </SectionCard>

      <SectionCard
        eyebrow="Diagnostics"
        title="Logging, summaries, and recent issues"
        copy="Persistent diagnostics stay in settings, while the runtime summary below gives you a compact view of provider status, recent errors, and cache shape."
        badgeLabel={`${summary.diagnostics.recentErrors.length} issues`}
        badgeTone="accent"
      >
        <div class="field-grid">
          <div class="toggle-row">
            <div>
              <p class="text-sm font-semibold text-stone-900">Enable debug logs</p>
              <p class="toggle-copy">Write verbose runtime logs for diagnostics and recovery work.</p>
            </div>
            <ToggleSwitch
              checked={summary.settings.debug}
              onToggle={(value) =>
                runAction(
                  "Debug logs",
                  () => saveDebugValue(value),
                  "Debug logging updated.",
                )}
            />
          </div>

          <div class="toggle-row">
            <div>
              <p class="text-sm font-semibold text-stone-900">Enable diagnostics</p>
              <p class="toggle-copy">Keep diagnostics-specific storage and surfaces enabled.</p>
            </div>
            <ToggleSwitch
              checked={summary.settings.diagnosticsEnabled}
              onToggle={(value) =>
                runAction(
                  "Diagnostics",
                  () => saveDiagnosticsEnabledValue(value),
                  "Diagnostics updated.",
                )}
            />
          </div>

          <div class="toggle-row">
            <div>
              <p class="text-sm font-semibold text-stone-900">Performance tracing</p>
              <p class="toggle-copy">Persist more runtime timing information for deeper troubleshooting.</p>
            </div>
            <ToggleSwitch
              checked={summary.settings.performanceTracingEnabled}
              onToggle={(value) =>
                runAction(
                  "Performance tracing",
                  () => savePerformanceTracingEnabledValue(value),
                  "Performance tracing updated.",
                )}
            />
          </div>

          <FormField label="Max recent logs" hint="Controls how many recent log entries stay visible in summaries.">
            <input
              class="text-input"
              type="number"
              min="5"
              step="1"
              value={summary.settings.maxRecentLogs}
              onchange={(event) =>
                runAction(
                  "Max recent logs",
                  () => saveMaxRecentLogsValue(Number((event.currentTarget as HTMLInputElement).value)),
                  "Max recent logs updated.",
                )}
            />
          </FormField>
        </div>

        <div class="grid gap-4 xl:grid-cols-2">
          <div class="mini-card">
            <p class="field-label">Provider summary</p>
            <div class="mt-3 grid gap-2">
              {#each summary.diagnostics.providerSummary as line (line)}
                <p class="text-sm leading-6 text-stone-600">{line}</p>
              {/each}
            </div>
          </div>

          <div class="mini-card">
            <p class="field-label">Runtime summary</p>
            <div class="mt-3 grid gap-2">
              {#each summary.diagnostics.runtimeSummary as line (line)}
                <p class="text-sm leading-6 text-stone-600">{line}</p>
              {/each}
            </div>
          </div>

          <div class="mini-card">
            <p class="field-label">Recent errors</p>
            <div class="mt-3 grid gap-3">
              {#if summary.diagnostics.recentErrors.length === 0}
                <p class="text-sm leading-6 text-stone-600">No recent warnings or errors recorded.</p>
              {:else}
                {#each summary.diagnostics.recentErrors as event (event.id)}
                  <div class="rounded-2xl border border-stone-200/80 bg-white/80 p-3">
                    <p class="text-xs font-semibold uppercase tracking-[0.18em] text-stone-500">
                      {event.level} · {event.scope}
                    </p>
                    <p class="mt-2 text-sm font-semibold text-stone-900">{event.message}</p>
                    <p class="mt-2 text-xs leading-5 text-stone-500">{event.createdAt}</p>
                  </div>
                {/each}
              {/if}
            </div>
          </div>

          <div class="mini-card">
            <p class="field-label">Cache stats</p>
            <div class="mt-3 grid gap-2">
              {#each summary.diagnostics.cacheStats as stat (stat.key)}
                <div class="info-row">
                  <span>{stat.key}</span>
                  <strong>{stat.value}</strong>
                </div>
              {/each}
            </div>
          </div>
        </div>
      </SectionCard>
    </div>
  {/if}
</AppShell>
