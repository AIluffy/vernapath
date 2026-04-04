<script lang="ts">
  import { onMount } from "svelte";
  import Activity from "@lucide/svelte/icons/activity";
  import Bot from "@lucide/svelte/icons/bot";
  import Database from "@lucide/svelte/icons/database";
  import Languages from "@lucide/svelte/icons/languages";
  import Route from "@lucide/svelte/icons/route";
  import SlidersHorizontal from "@lucide/svelte/icons/sliders-horizontal";
  import LanguageSelector from "~/components/language/LanguageSelector.svelte";
  import SearchableSelect from "~/components/selectors/SearchableSelect.svelte";
  import { STORAGE_KEYS } from "~/lib/storage/keys";
  import {
    COMMON_LANGUAGE_OPTIONS,
    MODE_PRESETS,
    START_BEHAVIOR_OPTIONS,
    THEME_OPTIONS,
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
    saveDefaultPageBehaviorValue,
    saveDetectionStrictnessValue,
    saveDiagnosticsEnabledValue,
    saveLlmRecipeAssistValue,
    saveLocaleNormalizationStrategyValue,
    saveMaxCacheEntriesValue,
    saveMaxRecentLogsValue,
    saveMaxRetryCount,
    saveMinConfidenceValue,
    saveNativeFirstEnabled,
    saveOllamaAutoDetectValue,
    saveOllamaBaseUrlAndPort,
    saveOllamaHealthCheckIntervalValue,
    savePerformanceTracingEnabledValue,
    savePreferredFallback,
    savePreferredOllamaModelValue,
    savePreferredWebllmModelValue,
    savePreferOffline,
    savePreferOllamaValue,
    saveProviderPriority,
    saveQualityStrategyValue,
    saveRecipeCacheEnabledValue,
    saveRecipeCacheTtlValue,
    saveShowFloatingSwitcherValue,
    saveSourceLanguageValue,
    saveThemePreferenceValue,
    saveTranslationCacheEnabledValue,
    saveWasmNmtAutoInitializeValue,
    saveWasmNmtEnabledValue,
    saveWebllmAutoWarmupValue,
    testOllamaConnection,
    warmupWebLlmProvider,
    type AppSettingsSummary,
  } from "~/lib/shared/app-settings-summary";
  import { MOCK_TRANSLATION_ENABLED } from "~/lib/runtime/feature-flags";
  import type {
    DefaultMode,
    DefaultPageBehavior,
    DetectionStrictness,
    LocaleNormalizationStrategy,
    QualityStrategy,
    StartupMode,
    ThemePreference,
  } from "~/lib/storage/settings";
  import type { TranslationProviderId } from "~/lib/translation/providers/base";
  import SettingRow from "../components/SettingRow.svelte";
  import SettingsContent from "../components/SettingsContent.svelte";
  import SettingsSectionHeader from "../components/SettingsSectionHeader.svelte";
  import SettingsSidebar from "../components/SettingsSidebar.svelte";
  import StatusBadge from "../components/StatusBadge.svelte";
  import ToggleSwitch from "../components/ToggleSwitch.svelte";
  import { SETTINGS_SECTIONS, type SettingsSectionId } from "../settings-sections";

  const themeSelectOptions: Array<{ value: ThemePreference; label: string; keywords?: string[] }> =
    THEME_OPTIONS.map((option) => ({
      value: option.value,
      label: option.label,
      keywords:
        option.value === "system"
          ? ["auto", "os", "appearance"]
          : [option.value, "appearance"],
    }));

  const modePresetOptions: Array<{ value: DefaultMode; label: string; keywords?: string[] }> =
    Object.values(MODE_PRESETS).map((preset) => ({
      value: preset.id,
      label: preset.title,
      keywords: [preset.useCase, preset.strategy, preset.description],
    }));

  const startupBehaviorOptions: Array<{ value: StartupMode; label: string; keywords?: string[] }> =
    START_BEHAVIOR_OPTIONS.map((option) => ({
      value: option.value,
      label: option.label,
      keywords:
        option.value === "lite"
          ? ["minimal", "lightweight"]
          : option.value === "auto"
            ? ["adaptive", "balanced"]
            : ["eager", "warmup", "quality"],
    }));

  const detectionOptions: Array<{
    value: DetectionStrictness;
    label: string;
    keywords?: string[];
  }> = [
    { value: "relaxed", label: "Relaxed", keywords: ["faster", "lenient"] },
    { value: "balanced", label: "Balanced", keywords: ["default", "recommended"] },
    { value: "strict", label: "Strict", keywords: ["conservative", "careful"] },
  ] as const;

  const normalizationOptions: Array<{
    value: LocaleNormalizationStrategy;
    label: string;
    keywords?: string[];
  }> = [
    { value: "smart", label: "Smart", keywords: ["recommended", "normalized"] },
    { value: "exact", label: "Exact", keywords: ["strict", "full locale"] },
    { value: "base-locale", label: "Base Locale", keywords: ["language only", "variants"] },
  ] as const;

  const qualityOptions: Array<{ value: QualityStrategy; label: string; keywords?: string[] }> = [
    { value: "speed", label: "Speed", keywords: ["fast", "low latency"] },
    { value: "balanced", label: "Balanced", keywords: ["default", "recommended"] },
    { value: "quality", label: "Quality", keywords: ["best output", "higher latency"] },
  ] as const;

  const defaultPageBehaviorOptions: Array<{
    value: DefaultPageBehavior;
    label: string;
    keywords?: string[];
  }> = [
    { value: "unavailable-only", label: "Unavailable only", keywords: ["recommended", "native-first"] },
    { value: "ask-first", label: "Ask first", keywords: ["confirm", "prompt"] },
    { value: "always-switch", label: "Always switch", keywords: ["automatic", "aggressive"] },
    { value: "manual-only", label: "Manual only", keywords: ["never auto", "hands-on"] },
  ];

  const sourceLanguageOptions = [
    { code: "auto", label: "Auto detect" },
    ...COMMON_LANGUAGE_OPTIONS,
  ];
  const fallbackProviderOptions = [
    { value: "ollama", label: "Ollama", keywords: ["local server"] },
    { value: "wasm-nmt", label: "WASM NMT", keywords: ["offline", "browser"] },
    { value: "webllm", label: "WebLLM", keywords: ["webgpu", "browser"] },
    ...(MOCK_TRANSLATION_ENABLED
      ? [{ value: "mock", label: "Mock", keywords: ["test"] }]
      : []),
  ];

  const sectionIcons = {
    general: SlidersHorizontal,
    providers: Bot,
    language: Languages,
    fallback: Route,
    cache: Database,
    diagnostics: Activity,
  } satisfies Record<SettingsSectionId, typeof SlidersHorizontal>;

  let summary = $state<AppSettingsSummary | null>(null);
  let busyAction = $state("");
  let notice = $state("");
  let activeSection = $state<SettingsSectionId>("general");
  let providerPriorityDraft = $state("");
  let ollamaBaseUrl = $state("");
  let ollamaPort = $state("");
  let ollamaModelDraft = $state("");
  let webllmModelDraft = $state("");

  const sectionItems = $derived(
    SETTINGS_SECTIONS.map((section) => ({
      ...section,
      icon: sectionIcons[section.id],
    })),
  );

  const activeSectionMeta = $derived(
    SETTINGS_SECTIONS.find((section) => section.id === activeSection) ?? SETTINGS_SECTIONS[0],
  );
  const activeSectionNumber = $derived(
    Math.max(
      1,
      SETTINGS_SECTIONS.findIndex((section) => section.id === activeSection) + 1,
    ),
  );
  const readinessLabel = $derived(
    summary ? `${summary.onboarding.completion}% environment ready` : undefined,
  );

  function syncDrafts(nextSummary: AppSettingsSummary) {
    providerPriorityDraft = nextSummary.settings.providerPriorityOrder.join(", ");
    ollamaBaseUrl = nextSummary.ollama.baseUrl;
    ollamaPort = nextSummary.ollama.port;
    ollamaModelDraft = nextSummary.settings.preferredOllamaModel || nextSummary.ollama.selectedModel;
    webllmModelDraft = nextSummary.settings.preferredWebllmModel;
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

  function providerBadgeTone(
    provider: AppSettingsSummary["providers"][number],
  ): "neutral" | "accent" | "success" {
    if (provider.state === "ready") {
      return "success";
    }

    if (provider.state === "unsupported" || provider.state === "offline" || provider.state === "not-installed") {
      return "neutral";
    }

    return "accent";
  }

  function visibleProviders(providers: AppSettingsSummary["providers"]) {
    return providers.filter(
      (provider) =>
        provider.id === "native-site-switch" ||
        provider.id === "browser-built-in-translation" ||
        provider.id === "ollama" ||
        provider.id === "webllm" ||
        provider.id === "wasm-nmt" ||
        (MOCK_TRANSLATION_ENABLED && provider.id === "mock"),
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

    const handleStorageChange = (
      changes: Record<string, { newValue?: unknown }>,
      areaName: string,
    ) => {
      if (areaName === "local" && STORAGE_KEYS.settings in changes) {
        void loadSummary();
      }
    };

    browser.storage.onChanged.addListener(handleStorageChange);

    return () => {
      browser.storage.onChanged.removeListener(handleStorageChange);
    };
  });
</script>

<div class="settings-shell">
  <SettingsSidebar
    items={sectionItems}
    activeId={activeSection}
    onSelect={(sectionId) => (activeSection = sectionId)}
  />

  <SettingsContent
    eyebrow={activeSectionMeta.eyebrow}
    title={activeSectionMeta.title}
    description={activeSectionMeta.description}
    sectionIndex={activeSectionNumber}
    sectionCount={SETTINGS_SECTIONS.length}
    {notice}
    {busyAction}
    readinessLabel={readinessLabel}
  >
    {#if !summary}
      <div class="settings-summary-panel">
        <p class="settings-summary-title">Loading</p>
        <div class="settings-summary-lines">
          <p class="settings-summary-line">Collecting storage-backed preferences, runtime summaries, provider states, and diagnostics.</p>
        </div>
      </div>
    {:else if activeSection === "general"}
      <div class="settings-group">
        <SettingsSectionHeader
          title="Workspace Defaults"
          description="Set the default browsing posture, theme behavior, and startup policy without leaving the editor."
        />

        <div class="settings-list">
          <SettingRow
            label="Default language"
            hint="Stored as the preferred target language for page switching and translation goals."
          >
            <LanguageSelector
              value={summary.settings.defaultTargetLanguage}
              options={COMMON_LANGUAGE_OPTIONS}
              placeholder="Choose a target language"
              triggerClass="w-full"
              onSelect={(value) =>
                runAction(
                  "Default language",
                  () => saveDefaultLanguage(value),
                  "Default language updated.",
                )}
            />
          </SettingRow>

          <SettingRow
            label="Theme"
            hint="Controls the dashboard shell appearance for this extension workspace."
          >
            <SearchableSelect
              value={summary.settings.themePreference}
              options={themeSelectOptions}
              placeholder="Choose a theme"
              searchPlaceholder="Search themes"
              triggerClass="w-full"
              onSelect={(value) =>
                runAction(
                  "Theme",
                  () => saveThemePreferenceValue(value as ThemePreference),
                  "Theme preference updated.",
                )}
            />
          </SettingRow>

          <SettingRow
            label="Default mode"
            hint="Applies a recommended preset for runtime quality, provider behavior, and automation defaults."
          >
            <SearchableSelect
              value={summary.settings.defaultMode}
              options={modePresetOptions}
              placeholder="Choose a mode preset"
              searchPlaceholder="Search presets"
              triggerClass="w-full"
              onSelect={(value) =>
                runAction(
                  "Default mode",
                  () => applyModePreset(value as DefaultMode),
                  "Mode preset updated.",
                )}
            />
          </SettingRow>

          <SettingRow
            label="App start behavior"
            hint="Maps directly to the runtime startup policy used when the extension initializes."
          >
            <SearchableSelect
              value={summary.settings.startupMode}
              options={startupBehaviorOptions}
              placeholder="Choose a startup behavior"
              searchPlaceholder="Search startup behaviors"
              triggerClass="w-full"
              onSelect={(value) =>
                runAction(
                  "App start behavior",
                  () => saveAppStartBehavior(value as StartupMode),
                  "Startup behavior updated.",
                )}
            />
          </SettingRow>
        </div>
      </div>

      <div class="settings-group">
        <SettingsSectionHeader
          title="Behavior Flags"
          description="These switches control whether the extension prefers native site controls and how aggressively it moves pages toward your defaults."
        />

        <div class="settings-list">
          <SettingRow
            label="Native First"
            hint="Prefer site-native language controls before any translation fallback path."
          >
            <div class="settings-toggle-cell">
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
          </SettingRow>

          <SettingRow
            label="Auto switch to default language"
            hint="Move a supported site toward your preferred language automatically when possible."
          >
            <div class="settings-toggle-cell">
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
          </SettingRow>
        </div>
      </div>
    {:else if activeSection === "providers"}
      <div class="settings-group">
        <SettingsSectionHeader
          title="Provider Status"
          description="Inspect provider readiness in a compact operations view and trigger provider-specific actions without leaving settings."
        />

        <div class="settings-status-grid">
          {#each visibleProviders(summary.providers) as provider (provider.id)}
            <article class="settings-status-panel">
              <div class="settings-status-header">
                <div class="min-w-0">
                  <div class="flex flex-wrap items-center gap-2">
                    <p class="settings-status-title">{provider.name}</p>
                    <span class="settings-status-role">{providerRole(provider.id)}</span>
                  </div>
                  <p class="settings-status-copy">{provider.description}</p>
                </div>

                <StatusBadge
                  label={provider.state.replace(/-/g, " ")}
                  tone={providerBadgeTone(provider)}
                />
              </div>

              <div class="settings-status-kv">
                <div class="settings-status-kv-row">
                  <span>Availability</span>
                  <strong>{providerAvailability(provider)}</strong>
                </div>
                <div class="settings-status-kv-row">
                  <span>Action</span>
                  <strong>{provider.actionLabel}</strong>
                </div>
              </div>

              <p class="settings-status-detail">{provider.detail}</p>

              <div class="settings-status-actions">
                {#if provider.id === "native-site-switch"}
                  <button
                    class="settings-action-button"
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
                  <button
                    class="settings-action-button"
                    type="button"
                    onclick={handleOpenCurrentPageLauncherHint}
                  >
                    Open launcher hint
                  </button>
                {:else if provider.id === "browser-built-in-translation"}
                  <button
                    class="settings-action-button"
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
                    class="settings-action-button"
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
                    class="settings-action-button"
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
                    class="settings-action-button"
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
                    class="settings-action-button"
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
                    class="settings-action-button"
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
                    class="settings-action-button"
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
                    class="settings-action-button"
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
                    class="settings-action-button"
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
                {:else if MOCK_TRANSLATION_ENABLED && provider.id === "mock"}
                  <button
                    class="settings-action-button"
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
            </article>
          {/each}
        </div>
      </div>

      <div class="settings-group">
        <SettingsSectionHeader
          title="Provider Defaults"
          description="Persist endpoint and model preferences used by managed fallback providers."
        />

        <div class="settings-list">
          <SettingRow label="Ollama base URL" hint="Host part of the stored Ollama endpoint.">
            <input class="settings-input" bind:value={ollamaBaseUrl} />
          </SettingRow>

          <SettingRow label="Ollama port" hint="Port used when building the stored endpoint URL.">
            <input class="settings-input" bind:value={ollamaPort} />
          </SettingRow>

          <SettingRow
            label="Preferred Ollama model"
            hint="Saved as the preferred local server model when available."
          >
            <div>
              <input
                class="settings-input"
                bind:value={ollamaModelDraft}
                list="ollama-model-options"
                onchange={() =>
                  runAction(
                    "Preferred Ollama model",
                    () => savePreferredOllamaModelValue(ollamaModelDraft.trim()),
                    "Preferred Ollama model updated.",
                  )}
              />
              <datalist id="ollama-model-options">
                {#each summary.ollama.modelOptions as model (model)}
                  <option value={model}></option>
                {/each}
              </datalist>
            </div>
          </SettingRow>

          <SettingRow
            label="Preferred WebLLM model"
            hint="Controls the default in-browser enhancement model."
          >
            <input
              class="settings-input"
              bind:value={webllmModelDraft}
              onchange={() =>
                runAction(
                  "Preferred WebLLM model",
                  () => savePreferredWebllmModelValue(webllmModelDraft.trim()),
                  "Preferred WebLLM model updated.",
                )}
            />
          </SettingRow>

          <SettingRow
            label="Persist endpoint"
            hint="Save the current Ollama host and port fields back into storage."
          >
            <div class="settings-control-stack">
              <button
                class="settings-action-button"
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
            </div>
          </SettingRow>
        </div>
      </div>

      <div class="settings-group">
        <SettingsSectionHeader
          title="Fallback Bias"
          description="Small preference flags that influence how managed provider routing behaves."
        />

        <div class="settings-list">
          <SettingRow
            label="Prefer Ollama"
            hint="Bias managed fallback toward the local Ollama server when possible."
          >
            <div class="settings-toggle-cell">
              <ToggleSwitch
                checked={summary.settings.preferOllama}
                onToggle={(value) =>
                  runAction(
                    "Prefer Ollama",
                    () => savePreferOllamaValue(value),
                    "Prefer Ollama updated.",
                  )}
              />
            </div>
          </SettingRow>

          <SettingRow
            label="Ollama auto detect"
            hint="Allow the settings summary to auto-select the detected model when possible."
          >
            <div class="settings-toggle-cell">
              <ToggleSwitch
                checked={summary.settings.ollamaAutoDetect}
                onToggle={(value) =>
                  runAction(
                    "Ollama auto detect",
                    () => saveOllamaAutoDetectValue(value),
                    "Ollama auto detect updated.",
                  )}
              />
            </div>
          </SettingRow>
        </div>
      </div>
    {:else if activeSection === "language"}
      <div class="settings-group">
        <SettingsSectionHeader
          title="Resolver Inputs"
          description="Control language inference, page switching policy, and how locale matching should be normalized."
        />

        <div class="settings-list">
          <SettingRow
            label="Source language"
            hint="Use auto detect by default or lock the resolver to a specific source language."
          >
            <LanguageSelector
              value={summary.settings.sourceLanguage}
              options={sourceLanguageOptions}
              placeholder="Choose a source language"
              triggerClass="w-full"
              onSelect={(value) =>
                runAction(
                  "Source language",
                  () => saveSourceLanguageValue(value),
                  "Source language updated.",
                )}
            />
          </SettingRow>

          <SettingRow
            label="Default page behavior"
            hint="How aggressively the extension should switch when a page supports language controls."
          >
            <SearchableSelect
              value={summary.settings.defaultPageBehavior}
              options={defaultPageBehaviorOptions}
              placeholder="Choose page behavior"
              searchPlaceholder="Search behaviors"
              triggerClass="w-full"
              onSelect={(value) =>
                runAction(
                  "Default page behavior",
                  () => saveDefaultPageBehaviorValue(value as DefaultPageBehavior),
                  "Default page behavior updated.",
                )}
            />
          </SettingRow>

          <SettingRow
            label="Detection strictness"
            hint="How conservative the resolver should be before acting."
          >
            <SearchableSelect
              value={summary.settings.detectionStrictness}
              options={detectionOptions}
              placeholder="Choose detection strictness"
              searchPlaceholder="Search strictness modes"
              triggerClass="w-full"
              onSelect={(value) =>
                runAction(
                  "Detection strictness",
                  () => saveDetectionStrictnessValue(value as DetectionStrictness),
                  "Detection strictness updated.",
                )}
            />
          </SettingRow>

          <SettingRow
            label="Locale normalization strategy"
            hint="How locale variants should be normalized before matching."
          >
            <SearchableSelect
              value={summary.settings.localeNormalizationStrategy}
              options={normalizationOptions}
              placeholder="Choose a normalization strategy"
              searchPlaceholder="Search normalization modes"
              triggerClass="w-full"
              onSelect={(value) =>
                runAction(
                  "Locale normalization",
                  () => saveLocaleNormalizationStrategyValue(value as LocaleNormalizationStrategy),
                  "Locale normalization strategy updated.",
                )}
            />
          </SettingRow>

          <SettingRow
            label="Min confidence before skipping LLM"
            hint="Lower values make the resolver trust heuristics sooner."
          >
            <input
              class="settings-input"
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
          </SettingRow>
        </div>
      </div>

      <div class="settings-group">
        <SettingsSectionHeader
          title="On-page Assistance"
          description="Keep lightweight helpers visible when native site support or detection needs assistance."
        />

        <div class="settings-list">
          <SettingRow
            label="Show floating switcher"
            hint="Keep the on-page floating language switcher available when supported."
          >
            <div class="settings-toggle-cell">
              <ToggleSwitch
                checked={summary.settings.showFloatingSwitcher}
                onToggle={(value) =>
                  runAction(
                    "Floating switcher",
                    () => saveShowFloatingSwitcherValue(value),
                    "Floating switcher preference updated.",
                  )}
              />
            </div>
          </SettingRow>

          <SettingRow
            label="LLM-assisted detection"
            hint="Allow LLM assistance to supplement heuristic detection signals."
          >
            <div class="settings-toggle-cell">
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
          </SettingRow>
        </div>
      </div>
    {:else if activeSection === "fallback"}
      <div class="settings-group">
        <SettingsSectionHeader
          title="Routing Order"
          description="Choose the preferred fallback provider, quality tradeoff, and deterministic provider priority order."
        />

        <div class="settings-list">
          <SettingRow
            label="Preferred fallback provider"
            hint="The first managed fallback provider to prefer when available."
          >
            <SearchableSelect
              value={summary.settings.preferredFallbackProvider}
              options={fallbackProviderOptions}
              placeholder="Choose a fallback provider"
              searchPlaceholder="Search providers"
              triggerClass="w-full"
              onSelect={(value) =>
                runAction(
                  "Preferred fallback provider",
                  () => savePreferredFallback(value as TranslationProviderId),
                  "Preferred fallback provider updated.",
                )}
            />
          </SettingRow>

          <SettingRow
            label="Quality strategy"
            hint="High-level quality tradeoff when choosing a fallback path."
          >
            <SearchableSelect
              value={summary.settings.qualityStrategy}
              options={qualityOptions}
              placeholder="Choose a quality strategy"
              searchPlaceholder="Search quality modes"
              triggerClass="w-full"
              onSelect={(value) =>
                runAction(
                  "Quality strategy",
                  () => saveQualityStrategyValue(value as QualityStrategy),
                  "Quality strategy updated.",
                )}
            />
          </SettingRow>

          <SettingRow
            label="Provider priority order"
            hint="Comma-separated priority order. Example: ollama, wasm-nmt, webllm"
          >
            <input
              class="settings-input"
              bind:value={providerPriorityDraft}
              onchange={() =>
                runAction(
                  "Provider priority",
                  () => saveProviderPriority(parseProviderPriorityOrderInput(providerPriorityDraft)),
                  "Provider priority order updated.",
                )}
            />
          </SettingRow>

          <SettingRow
            label="Max retry"
            hint="Number of retries before the runtime gives up on a managed fallback path."
          >
            <input
              class="settings-input"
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
          </SettingRow>
        </div>
      </div>

      <div class="settings-group">
        <SettingsSectionHeader
          title="Automation Flags"
          description="Decide how eagerly the runtime should verify hints, trigger fallback, and bias toward offline-capable providers."
        />

        <div class="settings-list">
          <SettingRow
            label="Prefer offline fallback"
            hint="Bias fallback routing toward offline-capable providers when possible."
          >
            <div class="settings-toggle-cell">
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
          </SettingRow>

          <SettingRow
            label="Auto verify"
            hint="Allow the extension to automatically verify stronger recipe hints."
          >
            <div class="settings-toggle-cell">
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
          </SettingRow>

          <SettingRow
            label="Auto fallback"
            hint="Allow the runtime to fallback automatically when native switching is insufficient."
          >
            <div class="settings-toggle-cell">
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
          </SettingRow>
        </div>
      </div>
    {:else if activeSection === "cache"}
      <div class="settings-group">
        <SettingsSectionHeader
          title="Cache Toggles"
          description="Turn core cache layers and warmup behavior on or off without expanding into large card sections."
        />

        <div class="settings-list">
          <SettingRow
            label="Capability cache"
            hint="Use storage-backed capability cache as the main page capability snapshot layer."
          >
            <div class="settings-toggle-cell">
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
          </SettingRow>

          <SettingRow
            label="Recipe cache"
            hint="Allow recipe hints to stay cached for future pages."
          >
            <div class="settings-toggle-cell">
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
          </SettingRow>

          <SettingRow
            label="Translation cache"
            hint="Keep translation results available for repeated page segments."
          >
            <div class="settings-toggle-cell">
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
          </SettingRow>

          <SettingRow
            label="WebLLM auto warmup"
            hint="Automatically warm WebLLM when the enhanced path becomes active."
          >
            <div class="settings-toggle-cell">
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
          </SettingRow>
        </div>
      </div>

      <div class="settings-group">
        <SettingsSectionHeader
          title="Retention Limits"
          description="Compact numeric inputs for cache retention, entry count, health checks, and offline baseline controls."
        />

        <div class="settings-list">
          <SettingRow
            label="Cache TTL (hours)"
            hint="Current unified TTL input is wired to recipe cache retention."
          >
            <input
              class="settings-input"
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
          </SettingRow>

          <SettingRow label="Max entries" hint="Cap for recent cache persistence.">
            <input
              class="settings-input"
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
          </SettingRow>

          <SettingRow
            label="WASM NMT enabled"
            hint="Enable or disable the offline baseline fallback provider."
          >
            <div class="settings-toggle-cell">
              <ToggleSwitch
                checked={summary.settings.wasmNmtEnabled}
                onToggle={(value) =>
                  runAction(
                    "WASM enable",
                    () => saveWasmNmtEnabledValue(value),
                    "WASM NMT enabled state updated.",
                  )}
              />
            </div>
          </SettingRow>

          <SettingRow
            label="WASM auto initialize"
            hint="Initialize the offline baseline automatically when the runtime needs it."
          >
            <div class="settings-toggle-cell">
              <ToggleSwitch
                checked={summary.settings.wasmNmtAutoInitialize}
                onToggle={(value) =>
                  runAction(
                    "WASM auto init",
                    () => saveWasmNmtAutoInitializeValue(value),
                    "WASM auto initialize updated.",
                  )}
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
            <button
              class="settings-action-button"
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
              class="settings-action-button"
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
              class="settings-action-button"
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
              class="settings-action-button"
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
              class="settings-action-button"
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
        </div>
      </div>
    {:else if activeSection === "diagnostics"}
      <div class="settings-group">
        <SettingsSectionHeader
          title="Persistent Diagnostics"
          description="Keep logging and trace controls in the same editor style as the rest of settings."
        />

        <div class="settings-list">
          <SettingRow
            label="Enable debug logs"
            hint="Write verbose runtime logs for diagnostics and recovery work."
          >
            <div class="settings-toggle-cell">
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
          </SettingRow>

          <SettingRow
            label="Enable diagnostics"
            hint="Keep diagnostics-specific storage and surfaces enabled."
          >
            <div class="settings-toggle-cell">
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
          </SettingRow>

          <SettingRow
            label="Performance tracing"
            hint="Persist more runtime timing information for deeper troubleshooting."
          >
            <div class="settings-toggle-cell">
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
          </SettingRow>

          <SettingRow
            label="Max recent logs"
            hint="Controls how many recent log entries stay visible in summaries."
          >
            <input
              class="settings-input"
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
          </SettingRow>
        </div>
      </div>

      <div class="settings-group">
        <SettingsSectionHeader
          title="Runtime Summaries"
          description="Compact operational summaries stay visible as inset panels instead of large decorative cards."
        />

        <div class="settings-summary-grid">
          <div class="settings-summary-panel">
            <p class="settings-summary-title">Provider summary</p>
            <div class="settings-summary-lines">
              {#each summary.diagnostics.providerSummary as line (line)}
                <p class="settings-summary-line">{line}</p>
              {/each}
            </div>
          </div>

          <div class="settings-summary-panel">
            <p class="settings-summary-title">Runtime summary</p>
            <div class="settings-summary-lines">
              {#each summary.diagnostics.runtimeSummary as line (line)}
                <p class="settings-summary-line">{line}</p>
              {/each}
            </div>
          </div>

          <div class="settings-summary-panel">
            <p class="settings-summary-title">Recent errors</p>
            <div class="settings-error-list">
              {#if summary.diagnostics.recentErrors.length === 0}
                <p class="settings-summary-line">No recent warnings or errors recorded.</p>
              {:else}
                {#each summary.diagnostics.recentErrors as event (event.id)}
                  <div class="settings-error-item">
                    <p class="settings-summary-title">
                      {event.level} · {event.scope}
                    </p>
                    <p class="mt-2 text-sm font-medium text-foreground">{event.message}</p>
                    <p class="mt-2 text-xs text-muted-foreground">{event.createdAt}</p>
                  </div>
                {/each}
              {/if}
            </div>
          </div>

          <div class="settings-summary-panel">
            <p class="settings-summary-title">Cache stats</p>
            <div class="settings-summary-lines">
              {#each summary.diagnostics.cacheStats as stat (stat.key)}
                <div class="settings-status-kv-row">
                  <span>{stat.key}</span>
                  <strong>{stat.value}</strong>
                </div>
              {/each}
            </div>
          </div>
        </div>
      </div>
    {/if}
  </SettingsContent>
</div>
