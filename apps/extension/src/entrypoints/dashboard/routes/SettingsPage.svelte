<script lang="ts">
  import { onMount } from "svelte";
  import Activity from "@lucide/svelte/icons/activity";
  import Bot from "@lucide/svelte/icons/bot";
  import Database from "@lucide/svelte/icons/database";
  import Languages from "@lucide/svelte/icons/languages";
  import Route from "@lucide/svelte/icons/route";
  import SlidersHorizontal from "@lucide/svelte/icons/sliders-horizontal";
  import LanguageSelector from "../components/controls/LanguageSelector.svelte";
  import SearchableSelect from "../components/controls/SearchableSelect.svelte";
  import { STORAGE_KEYS } from "~/lib/storage/keys";
  import {
    COMMON_LANGUAGE_OPTIONS,
    MODE_PRESETS,
    START_BEHAVIOR_OPTIONS,
    THEME_OPTIONS,
    applyModePreset,
    clearAiProviderApiKeyAction,
    clearWasmNmtCachesAction,
    getAppSettingsSummary,
    initializeWasmNmtProvider,
    initializeWebLlmProvider,
    moveProviderPriority,
    openCurrentPageLauncherHint,
    refreshAiCatalogAction,
    refreshAiProviderHealthAction,
    refreshOllamaModels,
    removeAiCustomProviderAction,
    resetAllSettingsAction,
    resetCapabilityCacheAction,
    resetProviderStatesAction,
    resetRecipeCacheAction,
    resetTranslationCacheAction,
    retryWasmNmtProvider,
    retryWebLlmProvider,
    saveAppStartBehavior,
    saveAiCatalogMaxAgeHoursValue,
    saveAiCustomProviderValue,
    saveAiDefaultModelValue,
    saveAiDisabledProvidersValue,
    saveAiEnabledProvidersValue,
    saveAiFallbackModelsValue,
    saveAiProviderApiKeyValue,
    saveAiProviderBaseUrlValue,
    saveAiProviderDefaultModelValue,
    saveAiProviderEnabledValue,
    saveAiRetryCountValue,
    saveAiSmallModelValue,
    saveAiTimeoutValue,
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
    saveProviderBaseUrl,
    saveProviderEnabled,
    saveProviderModel,
    saveProviderTransport,
    saveOllamaHealthCheckIntervalValue,
    savePerformanceTracingEnabledValue,
    savePreferredFallback,
    savePreferOffline,
    savePreferOllamaValue,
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
  } from "../lib/app-settings-summary";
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
  let customProviderId = $state("");
  let customProviderLabel = $state("");
  let customProviderBaseUrl = $state("");
  let customProviderDefaultModel = $state("");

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
  const systemProviders = $derived(
    summary?.providers.filter((provider) => provider.kind === "system") ?? [],
  );
  const managedProviders = $derived(
    summary?.providers.filter(
      (provider) =>
        provider.kind === "provider" &&
        provider.id !== "gateway" &&
        provider.id !== "lmstudio",
    ) ?? [],
  );
  const aiProviders = $derived(summary?.ai.providers ?? []);
  const aiModelOptions = $derived(summary?.ai.modelOptions ?? []);
  const enabledFallbackProviders = $derived(
    managedProviders.filter((provider) => provider.isEnabled && provider.fallbackEligible),
  );
  const preferredFallbackOptions = $derived(
    enabledFallbackProviders.map((provider) => ({
      value: provider.id as TranslationProviderId,
      label: provider.name,
      keywords: [provider.role, ...provider.badges],
    })),
  );
  const blockingChecklistItems = $derived(
    summary?.runtime.releaseChecklist.filter((item) => item.status === "blocked") ?? [],
  );
  const reviewChecklistItems = $derived(
    summary?.runtime.releaseChecklist.filter((item) => item.status === "needs-review") ?? [],
  );

  async function loadSummary() {
    summary = await getAppSettingsSummary();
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
      notice = successMessage ?? `${label} updated.`;
    } catch (error) {
      notice =
        activeSection === "providers"
          ? "Provider settings could not be saved. Check the base URL, model, and transport, then try again. Leave the provider disabled until setup is complete."
          : error instanceof Error
            ? error.message
            : "Something went wrong.";
    } finally {
      busyAction = "";
    }
  }

  function providerRole(providerId: AppSettingsSummary["providers"][number]["id"]): string {
    return summary?.providers.find((provider) => provider.id === providerId)?.role ?? "Fallback provider";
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

  function diagnosticsStatusTone(
    status: "blocked" | "needs-review" | "ready",
  ): "neutral" | "accent" | "success" {
    if (status === "ready") {
      return "success";
    }

    return status === "blocked" ? "accent" : "neutral";
  }

  function aiStatusTone(status: string): "neutral" | "accent" | "success" {
    if (status === "ready") {
      return "success";
    }

    if (
      status === "checking" ||
      status === "initializing" ||
      status === "warming-up" ||
      status === "downloading"
    ) {
      return "accent";
    }

    return "neutral";
  }

  function formatStoredAt(value: string | undefined): string {
    if (!value) {
      return "Never";
    }

    const timestamp = Date.parse(value);
    if (!Number.isFinite(timestamp)) {
      return value;
    }

    return new Date(timestamp).toLocaleString();
  }

  function toAiListId(providerId: string): string {
    return `ai-models-${providerId.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`;
  }

  function getCustomProvider(providerId: string) {
    return summary?.settings.ai.customProviders[providerId];
  }

  async function handleAddCustomProvider() {
    const providerId = customProviderId.trim();
    const baseUrl = customProviderBaseUrl.trim();
    if (!providerId || !baseUrl) {
      notice = "Custom provider requires both provider ID and base URL.";
      return;
    }

    await runAction(
      "Custom provider",
      () =>
        saveAiCustomProviderValue({
          providerId,
          label: customProviderLabel.trim() || providerId,
          baseUrl,
          defaultModel: customProviderDefaultModel.trim() || undefined,
        }),
      `Custom provider ${providerId} saved.`,
    );

    customProviderId = "";
    customProviderLabel = "";
    customProviderBaseUrl = "";
    customProviderDefaultModel = "";
  }

  function providerBaseUrlHint(provider: AppSettingsSummary["providers"][number]): string {
    if (provider.id === "gateway") {
      return "Remote fallback stays opt-in. Add the gateway/base URL before enabling this provider.";
    }

    if (provider.id === "lmstudio") {
      return "Prefilled for a local OpenAI-compatible server. Clear or override it only if your LM Studio endpoint differs.";
    }

    return "Used for local endpoints or remote gateways when this provider needs them.";
  }

  function providerBaseUrlPlaceholder(provider: AppSettingsSummary["providers"][number]): string {
    if (provider.id === "ollama") {
      return "http://127.0.0.1:11434";
    }

    if (provider.id === "lmstudio") {
      return "http://localhost:1234/v1";
    }

    if (provider.id === "gateway") {
      return "https://gateway.example.com";
    }

    return "https://gateway.example.com";
  }

  function providerModelHint(provider: AppSettingsSummary["providers"][number]): string {
    if (provider.id === "gateway") {
      return "Required for configured remote fallback routing through the selected gateway.";
    }

    if (provider.id === "lmstudio") {
      return "Enter the LM Studio model id manually. Discovery and refresh tooling are intentionally not part of this phase.";
    }

    return "Curated providers expose model choice only when runtime behavior depends on it.";
  }

  async function handleOpenCurrentPageLauncherHint() {
    busyAction = "Launcher hint";
    notice = "";

    try {
      const result = await openCurrentPageLauncherHint();
      summary = result.summary;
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
      if (
        areaName === "local" &&
        (STORAGE_KEYS.settings in changes ||
          STORAGE_KEYS.aiCatalog in changes ||
          STORAGE_KEYS.aiCredentials in changes ||
          STORAGE_KEYS.aiHealth in changes)
      ) {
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
          title="Route Status"
          description="Keep native and browser capability cards visible while provider setup stays centralized below."
        />

        <div class="settings-status-grid">
          {#each systemProviders as provider (provider.id)}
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
                {/if}
              </div>
            </article>
          {/each}
        </div>
      </div>

      <div class="settings-group">
        <SettingsSectionHeader
          title="Providers"
          description="Configure deterministic and runtime-specific fallback providers here. AI model routing, OpenAI-compatible endpoints, and provider credentials live in the AI Gateway sections below."
        />

        <div class="settings-status-grid">
          {#each managedProviders as provider (provider.id)}
            <article class="settings-status-panel">
              <div class="settings-status-header">
                <div class="min-w-0">
                  <div class="flex flex-wrap items-center gap-2">
                    <p class="settings-status-title">{provider.name}</p>
                    <span class="settings-status-role">{provider.role}</span>
                    {#each provider.badges as badge (badge)}
                      <span class="settings-status-role">{badge}</span>
                    {/each}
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
                {#if provider.transport}
                  <div class="settings-status-kv-row">
                    <span>Transport</span>
                    <strong>{provider.transport}</strong>
                  </div>
                {/if}
              </div>

              <p class="settings-status-detail">{provider.detail}</p>

              <div class="settings-list">
                <SettingRow
                  label="Enable provider"
                  hint="Remote providers remain opt-in by default."
                >
                  <div class="settings-toggle-cell">
                    <ToggleSwitch
                      checked={provider.isEnabled ?? false}
                      onToggle={(value) =>
                        runAction(
                          `${provider.name} enabled`,
                          () => saveProviderEnabled(provider.id as TranslationProviderId, value),
                          `${provider.name} enabled state updated.`,
                        )}
                    />
                  </div>
                </SettingRow>

                {#if provider.configuration.canConfigureTransport}
                  <SettingRow
                    label="Transport"
                    hint={`Supported: ${provider.supportedTransports.join(", ")}.${provider.recommendedTransport ? ` Recommended: ${provider.recommendedTransport}.` : ""}`}
                  >
                    <select
                      class="settings-input"
                      value={provider.configuration.transport}
                      onchange={(event) =>
                        runAction(
                          `${provider.name} transport`,
                          () =>
                            saveProviderTransport(
                              provider.id as TranslationProviderId,
                              (event.currentTarget as HTMLSelectElement).value as typeof provider.transport,
                            ),
                          `${provider.name} transport updated.`,
                        )}
                    >
                      {#each provider.supportedTransports as transport (transport)}
                        <option value={transport}>{transport}</option>
                      {/each}
                    </select>
                  </SettingRow>
                {/if}

                {#if provider.configuration.canConfigureBaseUrl}
                  <SettingRow
                    label="Base URL"
                    hint={providerBaseUrlHint(provider)}
                  >
                    <input
                      class="settings-input"
                      value={provider.configuration.baseUrl ?? ""}
                      placeholder={providerBaseUrlPlaceholder(provider)}
                      onchange={(event) =>
                        runAction(
                          `${provider.name} base URL`,
                          () =>
                            saveProviderBaseUrl(
                              provider.id as TranslationProviderId,
                              (event.currentTarget as HTMLInputElement).value,
                            ),
                          `${provider.name} base URL updated.`,
                        )}
                    />
                  </SettingRow>
                {/if}

                {#if provider.configuration.canConfigureModel}
                  <SettingRow
                    label="Model"
                    hint={providerModelHint(provider)}
                  >
                    <div>
                      <input
                        class="settings-input"
                        value={provider.configuration.model ??
                          (provider.id === "ollama" ? summary.ollama.selectedModel : "")}
                        list={provider.id === "ollama" ? "ollama-model-options" : undefined}
                        onchange={(event) =>
                          runAction(
                            `${provider.name} model`,
                            () =>
                              saveProviderModel(
                                provider.id as TranslationProviderId,
                                (event.currentTarget as HTMLInputElement).value,
                              ),
                            `${provider.name} model updated.`,
                          )}
                      />
                      {#if provider.id === "ollama"}
                        <datalist id="ollama-model-options">
                          {#each summary.ollama.modelOptions as model (model)}
                            <option value={model}></option>
                          {/each}
                        </datalist>
                      {/if}
                    </div>
                  </SettingRow>
                {/if}
              </div>

              {#if provider.setupRequirements.length > 0}
                <div class="settings-summary-panel">
                  <p class="settings-summary-title">Setup requirements</p>
                  <div class="settings-summary-lines">
                    {#each provider.setupRequirements as requirement (requirement.id)}
                      <p class="settings-summary-line">
                        <strong>{requirement.label}:</strong> {requirement.description}
                      </p>
                    {/each}
                  </div>
                </div>
              {/if}

              {#if provider.safetyNotes.length > 0}
                <div class="settings-summary-panel">
                  <p class="settings-summary-title">Safety and policy</p>
                  <div class="settings-summary-lines">
                    {#each provider.safetyNotes as note (note)}
                      <p class="settings-summary-line">{note}</p>
                    {/each}
                  </div>
                </div>
              {/if}

              <div class="settings-status-actions">
                {#if provider.id === "ollama"}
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
                  <button
                    class="settings-action-button"
                    type="button"
                    onclick={() =>
                      runAction(
                        "WASM cache clear",
                        () => clearWasmNmtCachesAction(),
                        "WASM NMT cached language pairs cleared.",
                      )}
                  >
                    Clear cache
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

                {#if provider.isEnabled && !provider.selectedAsPreferred}
                  <button
                    class="settings-action-button"
                    type="button"
                    onclick={() =>
                      runAction(
                        "Preferred fallback",
                        () => savePreferredFallback(provider.id as TranslationProviderId),
                        `${provider.name} set as preferred fallback.`,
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
          title="AI Gateway"
          description="All AI translation and LLM detection requests now resolve through one model-driven gateway backed by models.dev catalog metadata plus local overlays."
        />

        <div class="settings-summary-panel">
          <div class="settings-summary-lines">
            <div class="settings-status-kv-row">
              <span>Catalog source</span>
              <strong>{summary.ai.catalog.source}</strong>
            </div>
            <div class="settings-status-kv-row">
              <span>Catalog updated</span>
              <strong>{formatStoredAt(summary.ai.catalog.updatedAt)}</strong>
            </div>
            <div class="settings-status-kv-row">
              <span>Providers</span>
              <strong>{summary.ai.catalog.providerCount}</strong>
            </div>
            <div class="settings-status-kv-row">
              <span>Models</span>
              <strong>{summary.ai.catalog.modelCount}</strong>
            </div>
          </div>

          <div class="settings-status-actions mt-4">
            <button
              class="settings-action-button"
              type="button"
              onclick={() =>
                runAction(
                  "AI catalog",
                  () => refreshAiCatalogAction(),
                  "AI catalog refreshed.",
                )}
            >
              Refresh catalog
            </button>
          </div>
        </div>

        <datalist id="ai-model-options">
          {#each aiModelOptions as option (option.value)}
            <option value={option.value}>{option.label}</option>
          {/each}
        </datalist>

        <div class="settings-list">
          <SettingRow
            label="Default model"
            hint="Canonical model ref used for AI translation tasks. Manual entry is allowed."
          >
            <input
              class="settings-input"
              value={summary.ai.model}
              list="ai-model-options"
              onchange={(event) =>
                runAction(
                  "AI default model",
                  () => saveAiDefaultModelValue((event.currentTarget as HTMLInputElement).value),
                  "AI default model updated.",
                )}
            />
          </SettingRow>

          <SettingRow
            label="Small model"
            hint="Used first for structured detection. Leave blank to fall back to the default model."
          >
            <input
              class="settings-input"
              value={summary.ai.smallModel ?? ""}
              list="ai-model-options"
              placeholder="provider/model"
              onchange={(event) =>
                runAction(
                  "AI small model",
                  () => saveAiSmallModelValue((event.currentTarget as HTMLInputElement).value),
                  "AI small model updated.",
                )}
            />
          </SettingRow>

          <SettingRow
            label="Fallback models"
            hint="Ordered comma-separated model chain. The gateway retries a candidate before failing over to the next one."
          >
            <input
              class="settings-input"
              value={summary.ai.fallbackModels.join(", ")}
              placeholder="provider/model, provider/model"
              onchange={(event) =>
                runAction(
                  "AI fallback models",
                  () => saveAiFallbackModelsValue((event.currentTarget as HTMLInputElement).value),
                  "AI fallback chain updated.",
                )}
            />
          </SettingRow>

          <SettingRow
            label="Enabled providers"
            hint="Optional allowlist. Leave blank to allow all providers except those explicitly disabled."
          >
            <input
              class="settings-input"
              value={summary.ai.enabledProviders.join(", ")}
              placeholder="ollama, webllm, openai"
              onchange={(event) =>
                runAction(
                  "AI enabled providers",
                  () => saveAiEnabledProvidersValue((event.currentTarget as HTMLInputElement).value),
                  "AI enabled providers updated.",
                )}
            />
          </SettingRow>

          <SettingRow
            label="Disabled providers"
            hint="Comma-separated denylist. Disabled providers always win over the enabled allowlist."
          >
            <input
              class="settings-input"
              value={summary.ai.disabledProviders.join(", ")}
              placeholder="gateway, lmstudio"
              onchange={(event) =>
                runAction(
                  "AI disabled providers",
                  () => saveAiDisabledProvidersValue((event.currentTarget as HTMLInputElement).value),
                  "AI disabled providers updated.",
                )}
            />
          </SettingRow>

          <SettingRow
            label="Retry count"
            hint="Transport/runtime retries per candidate before the gateway moves on to the next model."
          >
            <input
              class="settings-input"
              type="number"
              min="0"
              max="10"
              step="1"
              value={summary.ai.retryCount}
              onchange={(event) =>
                runAction(
                  "AI retry count",
                  () =>
                    saveAiRetryCountValue(Number((event.currentTarget as HTMLInputElement).value)),
                  "AI retry count updated.",
                )}
            />
          </SettingRow>

          <SettingRow
            label="Timeout (ms)"
            hint="Leave blank to disable gateway timeout enforcement."
          >
            <input
              class="settings-input"
              type="number"
              min="0"
              step="100"
              value={summary.ai.timeoutMs === false ? "" : summary.ai.timeoutMs}
              placeholder="1500"
              onchange={(event) =>
                runAction(
                  "AI timeout",
                  () => {
                    const value = (event.currentTarget as HTMLInputElement).value.trim();
                    return saveAiTimeoutValue(value ? Number(value) : false);
                  },
                  "AI timeout updated.",
                )}
            />
          </SettingRow>

          <SettingRow
            label="Catalog max age (hours)"
            hint="Maximum age for cached models.dev metadata before the extension refreshes it."
          >
            <input
              class="settings-input"
              type="number"
              min="1"
              step="1"
              value={summary.ai.catalogMaxAgeHours}
              onchange={(event) =>
                runAction(
                  "AI catalog age",
                  () =>
                    saveAiCatalogMaxAgeHoursValue(
                      Number((event.currentTarget as HTMLInputElement).value),
                    ),
                  "AI catalog cache policy updated.",
                )}
            />
          </SettingRow>
        </div>
      </div>

      <div class="settings-group">
        <SettingsSectionHeader
          title="AI Catalog Providers"
          description="Catalog-backed providers combine models.dev metadata, local overlays, custom OpenAI-compatible providers, separate credentials, and separate health snapshots."
        />

        <div class="settings-status-grid">
          {#each aiProviders as provider (provider.id)}
            <article class="settings-status-panel">
              <div class="settings-status-header">
                <div class="min-w-0">
                  <div class="flex flex-wrap items-center gap-3">
                    {#if provider.logoUrl}
                      <img
                        class="h-8 w-8 rounded-lg border border-border/60 bg-background/80 p-1 object-contain"
                        src={provider.logoUrl}
                        alt={`${provider.label} logo`}
                      />
                    {/if}
                    <div class="flex flex-wrap items-center gap-2">
                      <p class="settings-status-title">{provider.label}</p>
                      <span class="settings-status-role">{provider.catalogSource}</span>
                      <span class="settings-status-role">{provider.transport}</span>
                      {#if provider.selectedAsDefault}
                        <span class="settings-status-role">Default</span>
                      {/if}
                      {#if provider.selectedAsSmall}
                        <span class="settings-status-role">Small</span>
                      {/if}
                      {#if provider.selectedInFallback}
                        <span class="settings-status-role">Fallback</span>
                      {/if}
                      {#if provider.isCustom}
                        <span class="settings-status-role">{provider.preset ?? "custom"}</span>
                      {/if}
                    </div>
                  </div>
                  <p class="settings-status-copy">
                    Provider ID: {provider.id}
                    {#if provider.baseUrl}
                      · Endpoint: {provider.baseUrl}
                    {/if}
                  </p>
                </div>

                <StatusBadge
                  label={provider.healthStatus.replace(/-/g, " ")}
                  tone={aiStatusTone(provider.healthStatus)}
                />
              </div>

              <div class="settings-status-kv">
                <div class="settings-status-kv-row">
                  <span>Resolved status</span>
                  <strong>{provider.enabled ? "Enabled" : "Disabled"}</strong>
                </div>
                <div class="settings-status-kv-row">
                  <span>Default model</span>
                  <strong>{provider.defaultModel ?? "Unset"}</strong>
                </div>
                <div class="settings-status-kv-row">
                  <span>Health checked</span>
                  <strong>{formatStoredAt(provider.healthCheckedAt)}</strong>
                </div>
                <div class="settings-status-kv-row">
                  <span>Credential</span>
                  <strong>{provider.credential.hasApiKey ? provider.credential.apiKeyMasked : "Not configured"}</strong>
                </div>
              </div>

              {#if provider.healthError}
                <p class="settings-status-detail">{provider.healthError}</p>
              {:else if provider.resolvedBaseUrl}
                <p class="settings-status-detail">Resolved endpoint: {provider.resolvedBaseUrl}</p>
              {/if}

              <div class="settings-list">
                <SettingRow
                  label="Allow provider"
                  hint="This toggle updates the gateway enable/disable lists without touching credentials."
                >
                  <div class="settings-toggle-cell">
                    <ToggleSwitch
                      checked={provider.enabled}
                      onToggle={(value) =>
                        runAction(
                          `${provider.label} availability`,
                          () => saveAiProviderEnabledValue(provider.id, value),
                          `${provider.label} gateway availability updated.`,
                        )}
                    />
                  </div>
                </SettingRow>

                {#if provider.isCustom}
                  <SettingRow
                    label="Label"
                    hint="Display label for this custom OpenAI-compatible provider."
                  >
                    <input
                      class="settings-input"
                      value={getCustomProvider(provider.id)?.label ?? provider.label}
                      onchange={(event) =>
                        runAction(
                          `${provider.label} label`,
                          () =>
                            saveAiCustomProviderValue({
                              ...getCustomProvider(provider.id)!,
                              label: (event.currentTarget as HTMLInputElement).value.trim() || provider.id,
                            }),
                          `${provider.label} label updated.`,
                        )}
                    />
                  </SettingRow>
                {/if}

                {#if provider.transport === "http-api"}
                  <SettingRow
                    label="Base URL"
                    hint="Provider endpoint used by gateway execution and health checks."
                  >
                    <input
                      class="settings-input"
                      value={provider.baseUrl ?? ""}
                      placeholder="https://api.example.com/v1"
                      onchange={(event) =>
                        provider.isCustom
                          ? runAction(
                              `${provider.label} base URL`,
                              () =>
                                saveAiCustomProviderValue({
                                  ...getCustomProvider(provider.id)!,
                                  baseUrl: (event.currentTarget as HTMLInputElement).value.trim(),
                                }),
                              `${provider.label} base URL updated.`,
                            )
                          : runAction(
                              `${provider.label} base URL`,
                              () =>
                                saveAiProviderBaseUrlValue(
                                  provider.id,
                                  (event.currentTarget as HTMLInputElement).value,
                                ),
                              `${provider.label} base URL updated.`,
                            )}
                    />
                  </SettingRow>
                {/if}

                <SettingRow
                  label="Provider default model"
                  hint="Optional provider-level default used when the ordered model chain is empty."
                >
                  <div>
                    <input
                      class="settings-input"
                      value={provider.defaultModel ?? ""}
                      list={toAiListId(provider.id)}
                      placeholder="provider/model or model"
                      onchange={(event) =>
                        provider.isCustom
                          ? runAction(
                              `${provider.label} default model`,
                              () => {
                                const customProvider = getCustomProvider(provider.id)!;
                                const value = (event.currentTarget as HTMLInputElement).value.trim();
                                return saveAiCustomProviderValue({
                                  ...customProvider,
                                  defaultModel: value.includes("/")
                                    ? value.slice(value.indexOf("/") + 1)
                                    : value || undefined,
                                });
                              },
                              `${provider.label} default model updated.`,
                            )
                          : runAction(
                              `${provider.label} default model`,
                              () =>
                                saveAiProviderDefaultModelValue(
                                  provider.id,
                                  (event.currentTarget as HTMLInputElement).value,
                                ),
                              `${provider.label} default model updated.`,
                            )}
                    />
                    <datalist id={toAiListId(provider.id)}>
                      {#each provider.models as model (model.value)}
                        <option value={model.value}>{model.label}</option>
                      {/each}
                    </datalist>
                  </div>
                </SettingRow>

                {#if provider.transport === "http-api"}
                  <SettingRow
                    label="API key"
                    hint="Secrets are stored separately from provider config. Enter a new key to replace the current one."
                  >
                    <input
                      class="settings-input"
                      type="password"
                      placeholder={provider.credential.hasApiKey
                        ? `Stored (${provider.credential.apiKeyMasked})`
                        : "Enter API key"}
                      onchange={(event) =>
                        runAction(
                          `${provider.label} API key`,
                          () =>
                            saveAiProviderApiKeyValue(
                              provider.id,
                              (event.currentTarget as HTMLInputElement).value,
                            ),
                          `${provider.label} API key updated.`,
                        )}
                    />
                  </SettingRow>
                {/if}
              </div>

              <div class="settings-summary-panel">
                <p class="settings-summary-title">Model inventory</p>
                <div class="settings-summary-lines">
                  <p class="settings-summary-line">
                    {provider.availableModels.length > 0
                      ? provider.availableModels.join(", ")
                      : "No discovered models yet. Manual model entry is still allowed."}
                  </p>
                </div>
              </div>

              <div class="settings-status-actions">
                <button
                  class="settings-action-button"
                  type="button"
                  onclick={() =>
                    runAction(
                      `${provider.label} health`,
                      () => refreshAiProviderHealthAction(provider.id),
                      `${provider.label} health refreshed.`,
                    )}
                >
                  Refresh health
                </button>

                {#if provider.transport === "http-api" && provider.credential.hasApiKey}
                  <button
                    class="settings-action-button"
                    type="button"
                    onclick={() =>
                      runAction(
                        `${provider.label} API key`,
                        () => clearAiProviderApiKeyAction(provider.id),
                        `${provider.label} API key cleared.`,
                      )}
                  >
                    Clear API key
                  </button>
                {/if}

                {#if provider.isCustom}
                  <button
                    class="settings-action-button"
                    type="button"
                    onclick={() =>
                      runAction(
                        `${provider.label} remove`,
                        () => removeAiCustomProviderAction(provider.id),
                        `${provider.label} removed.`,
                      )}
                  >
                    Remove provider
                  </button>
                {/if}
              </div>
            </article>
          {/each}
        </div>

        <div class="settings-summary-panel">
          <p class="settings-summary-title">Add custom OpenAI-compatible provider</p>
          <div class="settings-control-stack mt-4">
            <input
              class="settings-input"
              bind:value={customProviderId}
              placeholder="Provider ID, for example my-gateway"
            />
            <input
              class="settings-input"
              bind:value={customProviderLabel}
              placeholder="Display label"
            />
            <input
              class="settings-input"
              bind:value={customProviderBaseUrl}
              placeholder="https://api.example.com/v1"
            />
            <input
              class="settings-input"
              bind:value={customProviderDefaultModel}
              placeholder="Default model ID"
            />
            <button
              class="settings-action-button"
              type="button"
              onclick={handleAddCustomProvider}
            >
              Save custom provider
            </button>
          </div>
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
          description="Choose the preferred fallback provider, quality tradeoff, and deterministic provider priority order for enabled fallback providers."
        />

        {#if enabledFallbackProviders.length === 0}
          <div class="settings-summary-panel">
            <p class="settings-summary-title">No fallback providers enabled</p>
            <div class="settings-summary-lines">
              <p class="settings-summary-line">
                Enable a deterministic fallback provider in Providers before choosing priority or a preferred fallback. AI-backed fallback order now comes from the AI Gateway model chain above.
              </p>
            </div>
          </div>
        {/if}

        <div class="settings-list">
          <SettingRow
            label="Preferred fallback provider"
            hint="Native switching stays outside this list. Pick from enabled fallback providers only."
          >
            <SearchableSelect
              value={summary.settings.preferredFallbackProvider}
              options={preferredFallbackOptions}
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
            hint="Move enabled fallback providers up or down. Native switching is intentionally excluded."
          >
            <div class="settings-control-stack">
              {#each enabledFallbackProviders as provider, index (provider.id)}
                <div class="settings-status-kv-row">
                  <span>
                    {index + 1}. {provider.name}
                    {#if provider.selectedAsPreferred}
                      <span class="settings-status-role">Preferred</span>
                    {/if}
                  </span>
                  <div class="settings-status-actions">
                    <button
                      class="settings-action-button"
                      type="button"
                      disabled={index === 0}
                      onclick={() =>
                        runAction(
                          "Provider priority",
                          () => moveProviderPriority(provider.id as TranslationProviderId, "up"),
                          `${provider.name} moved up.`,
                        )}
                    >
                      Move up
                    </button>
                    <button
                      class="settings-action-button"
                      type="button"
                      disabled={index === enabledFallbackProviders.length - 1}
                      onclick={() =>
                        runAction(
                          "Provider priority",
                          () => moveProviderPriority(provider.id as TranslationProviderId, "down"),
                          `${provider.name} moved down.`,
                        )}
                    >
                      Move down
                    </button>
                  </div>
                </div>
              {/each}

              {#if enabledFallbackProviders.length === 0}
                <p class="settings-summary-line">
                  No enabled fallback providers are available. Enable a provider in the Providers
                  section first.
                </p>
              {/if}

              <p class="settings-summary-line">
                Stored order: {summary.settings.providerPriorityOrder.join(", ")}
              </p>
            </div>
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
            <p class="settings-summary-line">
              Provider class, setup required, blocked by policy, unsupported here, and degraded states all come from the shared diagnostics contract.
            </p>
            <div class="mt-4 space-y-3">
              {#each summary.diagnostics.providerSummary as provider (provider.id)}
                <div class="rounded-2xl border border-border/70 bg-accent/20 p-4">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p class="text-sm font-semibold text-foreground">{provider.name}</p>
                      <p class="mt-1 text-xs uppercase tracking-[0.18em] text-muted-foreground">
                        provider class
                      </p>
                    </div>
                    <StatusBadge tone={providerBadgeTone(summary.providers.find((item) => item.id === provider.id) ?? summary.providers[0])} label={provider.providerClass} />
                  </div>
                  <p class="mt-3 text-sm font-medium text-foreground">{provider.readinessSentence}</p>
                  <p class="mt-2 text-sm text-muted-foreground">
                    <span class="font-medium text-foreground">Next action:</span>
                    <span class="ml-2">{provider.nextAction}</span>
                  </p>
                  <p class="mt-2 text-sm text-muted-foreground">{provider.supportingDetail}</p>
                </div>
              {/each}
            </div>
          </div>

          <div class="settings-summary-panel">
            <p class="settings-summary-title">Runtime summary</p>
            <div class="settings-summary-lines">
              <div class="settings-status-kv-row">
                <span>Latest route</span>
                <strong>{summary.diagnostics.runtimeSummary.latestRoute}</strong>
              </div>
              <div class="settings-status-kv-row">
                <span>Selected provider</span>
                <strong>{summary.diagnostics.runtimeSummary.selectedProvider ?? "No provider selected yet"}</strong>
              </div>
              <div class="settings-status-kv-row">
                <span>Failure reason</span>
                <strong>{summary.diagnostics.runtimeSummary.failureReason ?? "No blocking failure reason recorded"}</strong>
              </div>
              <div class="settings-status-kv-row">
                <span>Runtime mode</span>
                <strong>{summary.diagnostics.runtimeSummary.runtimeMode}</strong>
              </div>
              <div class="settings-status-kv-row">
                <span>Startup behavior</span>
                <strong>{summary.diagnostics.runtimeSummary.startupMode}</strong>
              </div>
              <div class="settings-status-kv-row">
                <span>Browser family</span>
                <strong>{summary.diagnostics.runtimeSummary.browserFamily}</strong>
              </div>
              <div class="settings-status-kv-row">
                <span>Current page</span>
                <strong>{summary.diagnostics.runtimeSummary.currentPageUrl}</strong>
              </div>
              <div class="settings-status-kv-row">
                <span>Permission status</span>
                <strong>{summary.diagnostics.runtimeSummary.permissionStatus}</strong>
              </div>
              {#if summary.diagnostics.runtimeSummary.selectionReason}
                <p class="settings-summary-line">
                  <span class="font-medium text-foreground">Selection reason:</span>
                  <span class="ml-2">{summary.diagnostics.runtimeSummary.selectionReason}</span>
                </p>
              {/if}
              {#if summary.diagnostics.runtimeSummary.supportingDetail}
                <p class="settings-summary-line">{summary.diagnostics.runtimeSummary.supportingDetail}</p>
              {/if}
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

          <div class="settings-summary-panel">
            <p class="settings-summary-title">Blocking</p>
            <p class="settings-summary-line">
              Blocking release-readiness items stay separate from needs review so truthful expected blocks do not read like silent regressions.
            </p>
            <div class="mt-4 space-y-3">
              {#if blockingChecklistItems.length === 0}
                <p class="settings-summary-line">No blocking diagnostics are active right now.</p>
              {:else}
                {#each blockingChecklistItems as item (item.id)}
                  <div class="rounded-2xl border border-border/70 bg-accent/20 p-4">
                    <div class="flex items-center justify-between gap-3">
                      <p class="text-sm font-semibold text-foreground">{item.title}</p>
                      <StatusBadge tone={diagnosticsStatusTone(item.status)} label={item.severity} />
                    </div>
                    <p class="mt-2 text-sm text-muted-foreground">{item.description}</p>
                    <p class="mt-2 text-sm font-medium text-foreground">{item.detail}</p>
                  </div>
                {/each}
              {/if}
            </div>
          </div>

          <div class="settings-summary-panel">
            <p class="settings-summary-title">Needs review</p>
            <p class="settings-summary-line">
              Degraded routing, setup required states, and expected policy blocks land here when fallback truth remains clear.
            </p>
            <div class="mt-4 space-y-3">
              {#if reviewChecklistItems.length === 0}
                <p class="settings-summary-line">No diagnostics are waiting for review.</p>
              {:else}
                {#each reviewChecklistItems as item (item.id)}
                  <div class="rounded-2xl border border-border/70 bg-accent/20 p-4">
                    <div class="flex items-center justify-between gap-3">
                      <p class="text-sm font-semibold text-foreground">{item.title}</p>
                      <StatusBadge tone={diagnosticsStatusTone(item.status)} label={item.status} />
                    </div>
                    <p class="mt-2 text-sm text-muted-foreground">{item.description}</p>
                    <p class="mt-2 text-sm font-medium text-foreground">{item.detail}</p>
                  </div>
                {/each}
              {/if}
            </div>
          </div>
        </div>
      </div>
    {/if}
  </SettingsContent>
</div>
