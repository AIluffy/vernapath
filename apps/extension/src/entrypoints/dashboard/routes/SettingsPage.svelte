<script lang="ts">
  import { onMount } from "svelte";
  import Activity from "@lucide/svelte/icons/activity";
  import Bot from "@lucide/svelte/icons/bot";
  import Cpu from "@lucide/svelte/icons/cpu";
  import Database from "@lucide/svelte/icons/database";
  import Languages from "@lucide/svelte/icons/languages";
  import Route from "@lucide/svelte/icons/route";
  import SlidersHorizontal from "@lucide/svelte/icons/sliders-horizontal";
  import CacheSection from "../components/settings/CacheSection.svelte";
  import DiagnosticsSection from "../components/settings/DiagnosticsSection.svelte";
  import FallbackSection from "../components/settings/FallbackSection.svelte";
  import GeneralSettingsSection from "../components/settings/GeneralSettingsSection.svelte";
  import LanguageBehaviorSection from "../components/settings/LanguageBehaviorSection.svelte";
  import ProvidersSection from "../components/settings/ProvidersSection.svelte";
  import WebLlmSection from "../components/settings/WebLlmSection.svelte";
  import SettingsContent from "../components/SettingsContent.svelte";
  import SettingsSidebar from "../components/SettingsSidebar.svelte";
  import { STORAGE_KEYS } from "~/lib/platform/storage/keys";
  import { getWebLlmModelOptions, type WebLlmModelOption } from "~/lib/domains/ai/webllm-catalog";
  import {
    applyModePreset,
    clearAiProviderApiKeyAction,
    clearWasmNmtCachesAction,
    initializeWasmNmtProvider,
    initializeWebLlmProvider,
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
    saveAiDisabledProvidersValue,
    saveAiEnabledProvidersValue,
    saveAiProviderApiKeyValue,
    saveAiProviderBaseUrlValue,
    saveAiProviderDefaultModelValue,
    saveAiProviderEnabledValue,
    saveAiRetryCountValue,
    saveAiSmallModelValue,
    saveAiTimeoutValue,
    saveAutoSwitchToDefaultLanguage,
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
    saveMinConfidenceValue,
    saveNativeFirstEnabled,
    saveOllamaAutoDetectValue,
    saveOllamaHealthCheckIntervalValue,
    savePerformanceTracingEnabledValue,
    savePreferredWebllmModelValue,
    saveRecipeCacheEnabledValue,
    saveRecipeCacheTtlValue,
    saveSelectedFallbackProviderConfigFieldValue,
    saveSelectedFallbackProviderValue,
    saveShowFloatingSwitcherValue,
    saveSourceLanguageValue,
    saveThemePreferenceValue,
    saveTranslationCacheEnabledValue,
    saveWasmNmtAutoInitializeValue,
    saveWasmNmtEnabledValue,
    saveWebllmAutoWarmupValue,
    saveWebllmEnabledValue,
    testOllamaConnection,
    warmupWebLlmProvider,
  } from "../lib/app-settings-actions";
  import { getAppSettingsSummary, type AppSettingsSummary } from "../lib/app-settings-summary";
  import {
    buildSettingsPageModel,
    type SettingsPageModel,
  } from "../lib/settings-page-model";
  import { MOCK_TRANSLATION_ENABLED } from "~/lib/platform/runtime/feature-flags";
  import type {
    DefaultMode,
    DefaultPageBehavior,
    DetectionStrictness,
    LocaleNormalizationStrategy,
    StartupMode,
    ThemePreference,
  } from "~/lib/platform/storage/settings";
  import type { OpenAiCompatibleProviderConfig } from "~/lib/domains/ai/types";
  import type { TranslationProviderId } from "~/lib/domains/translation/providers/base";
  import { SETTINGS_SECTIONS, type SettingsSectionId } from "../settings-sections";

  type StorageChangeMap = Record<string, { oldValue?: unknown; newValue?: unknown }>;
  type WebLlmModelCatalogStatus = "idle" | "loading" | "loaded";

  const sectionIcons = {
    general: SlidersHorizontal,
    providers: Bot,
    webllm: Cpu,
    language: Languages,
    fallback: Route,
    cache: Database,
    diagnostics: Activity,
  } satisfies Record<SettingsSectionId, typeof SlidersHorizontal>;

  let summary = $state<AppSettingsSummary | null>(null);
  let busyAction = $state("");
  let notice = $state("");
  let activeSection = $state<SettingsSectionId>("general");
  let summaryRefreshTimer: number | undefined;
  let webllmModelOptions = $state<WebLlmModelOption[]>([]);
  let webllmModelCatalogStatus = $state<WebLlmModelCatalogStatus>("idle");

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
  const pageModel = $derived<SettingsPageModel | null>(
    summary ? buildSettingsPageModel(summary, { webllmModelOptions }) : null,
  );

  async function loadSummary() {
    summary = await getAppSettingsSummary();
  }

  async function loadWebLlmModelOptions() {
    if (webllmModelCatalogStatus !== "idle") {
      return;
    }

    webllmModelCatalogStatus = "loading";
    try {
      webllmModelOptions = await getWebLlmModelOptions();
      webllmModelCatalogStatus = "loaded";
    } catch (error) {
      webllmModelCatalogStatus = "idle";
      notice =
        error instanceof Error
          ? error.message
          : "WebLLM model catalog could not be loaded.";
    }
  }

  function setActiveSection(sectionId: SettingsSectionId) {
    activeSection = sectionId;
    if (sectionId === "webllm") {
      void loadWebLlmModelOptions();
    }
  }

  function scheduleSummaryLoad() {
    if (summaryRefreshTimer) {
      window.clearTimeout(summaryRefreshTimer);
    }

    summaryRefreshTimer = window.setTimeout(() => {
      summaryRefreshTimer = undefined;
      void loadSummary();
    }, 100);
  }

  function getWebLlmStateFingerprint(value: unknown): string {
    if (!value || typeof value !== "object") {
      return "";
    }

    const state = value as {
      wasmNmtRuntimeState?: unknown;
      webllmCachedModels?: unknown;
      webllmRuntimeState?: unknown;
    };

    return JSON.stringify({
      wasmNmtRuntimeState: state.wasmNmtRuntimeState ?? null,
      webllmRuntimeState: state.webllmRuntimeState ?? null,
      webllmCachedModels: state.webllmCachedModels ?? null,
    });
  }

  function hasSummaryStorageChange(changes: StorageChangeMap) {
    if (
      STORAGE_KEYS.settings in changes ||
      STORAGE_KEYS.aiCatalog in changes ||
      STORAGE_KEYS.aiCredentials in changes ||
      STORAGE_KEYS.aiHealth in changes
    ) {
      return true;
    }

    const stateChange = changes[STORAGE_KEYS.state];
    return (
      getWebLlmStateFingerprint(stateChange?.oldValue) !==
      getWebLlmStateFingerprint(stateChange?.newValue)
    );
  }

  async function runAction(
    label: string,
    action: () => Promise<AppSettingsSummary>,
    successMessage?: string,
  ) {
    busyAction = label;
    notice = "";

    try {
      summary = await action();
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

  function providerBadgeTone(providerId: string): "neutral" | "accent" | "success" {
    const provider = summary?.providers.find((item) => item.id === providerId);
    if (!provider) {
      return "neutral";
    }

    if (provider.state === "ready") {
      return "success";
    }

    if (
      provider.state === "unsupported" ||
      provider.state === "offline" ||
      provider.state === "not-installed"
    ) {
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

  onMount(() => {
    void loadSummary();

    const handleStorageChange = (
      changes: StorageChangeMap,
      areaName: string,
    ) => {
      if (areaName === "local" && hasSummaryStorageChange(changes)) {
        scheduleSummaryLoad();
      }
    };

    browser.storage.onChanged.addListener(handleStorageChange);

    return () => {
      if (summaryRefreshTimer) {
        window.clearTimeout(summaryRefreshTimer);
      }

      browser.storage.onChanged.removeListener(handleStorageChange);
    };
  });

</script>

<div class="settings-shell">
  <SettingsSidebar
    items={sectionItems}
    activeId={activeSection}
    onSelect={setActiveSection}
  />

  <SettingsContent
    eyebrow={activeSectionMeta.eyebrow}
    title={activeSectionMeta.title}
    description={activeSectionMeta.description}
    sectionIndex={activeSectionNumber}
    sectionCount={SETTINGS_SECTIONS.length}
    {notice}
    {busyAction}
    readinessLabel={pageModel?.readinessLabel}
  >
    {#if !summary || !pageModel}
      <div class="settings-summary-panel">
        <p class="settings-summary-title">Loading</p>
        <div class="settings-summary-lines">
          <p class="settings-summary-line">
            Collecting storage-backed preferences, runtime summaries, provider states, and diagnostics.
          </p>
        </div>
      </div>
    {:else if activeSection === "general"}
      <GeneralSettingsSection
        value={pageModel.general}
        onDefaultLanguageChange={(value) =>
          runAction("Default language", () => saveDefaultLanguage(value), "Default language updated.")}
        onThemeChange={(value) =>
          runAction("Theme", () => saveThemePreferenceValue(value), "Theme preference updated.")}
        onDefaultModeChange={(value) =>
          runAction("Default mode", () => applyModePreset(value), "Mode preset updated.")}
        onStartupModeChange={(value) =>
          runAction("App start behavior", () => saveAppStartBehavior(value), "Startup behavior updated.")}
        onNativeFirstChange={(value) =>
          runAction("Native First", () => saveNativeFirstEnabled(value), "Native First updated.")}
        onAutoSwitchChange={(value) =>
          runAction("Auto switch", () => saveAutoSwitchToDefaultLanguage(value), "Auto switch preference updated.")}
      />
    {:else if activeSection === "providers"}
      <ProvidersSection
        value={pageModel.providersExperimental}
        mockTranslationEnabled={MOCK_TRANSLATION_ENABLED}
        onNativeFirstToggle={(value) =>
          runAction("Native First", () => saveNativeFirstEnabled(value), "Native First toggled.")}
        onOpenCurrentPageLauncherHint={handleOpenCurrentPageLauncherHint}
        onApplyLitePreset={() =>
          runAction("Lite preset", () => applyModePreset("lite"), "Lite preset applied.")}
        onTestOllamaConnection={() =>
          runAction("Ollama connection", () => testOllamaConnection(), "Ollama connection status refreshed.")}
        onRefreshOllamaModels={() =>
          runAction("Ollama models", () => refreshOllamaModels(), "Ollama model list refreshed.")}
        onOpenWebLlmSettings={() => setActiveSection("webllm")}
        onInitializeWasm={() =>
          runAction("WASM initialize", () => initializeWasmNmtProvider(), "WASM NMT initialization triggered.")}
        onRetryWasm={() =>
          runAction("WASM retry", () => retryWasmNmtProvider(), "WASM NMT retry triggered.")}
        onClearWasmCaches={() =>
          runAction("WASM cache clear", () => clearWasmNmtCachesAction(), "WASM NMT cached language pairs cleared.")}
        onReselectMockProvider={() =>
          runAction("Mock provider", () => saveSelectedFallbackProviderValue("mock"), "Mock provider selected.")}
        onRefreshAiCatalog={() =>
          runAction("AI catalog", () => refreshAiCatalogAction(), "AI catalog refreshed.")}
        onAiSmallModelChange={(value) =>
          runAction("AI small model", () => saveAiSmallModelValue(value), "AI small model updated.")}
        onAiEnabledProvidersChange={(value) =>
          runAction("AI enabled providers", () => saveAiEnabledProvidersValue(value), "AI enabled providers updated.")}
        onAiDisabledProvidersChange={(value) =>
          runAction("AI disabled providers", () => saveAiDisabledProvidersValue(value), "AI disabled providers updated.")}
        onAiRetryCountChange={(value) =>
          runAction("AI retry count", () => saveAiRetryCountValue(value), "AI retry count updated.")}
        onAiTimeoutChange={(value) =>
          runAction("AI timeout", () => saveAiTimeoutValue(value), "AI timeout updated.")}
        onAiCatalogMaxAgeChange={(value) =>
          runAction("AI catalog age", () => saveAiCatalogMaxAgeHoursValue(value), "AI catalog cache policy updated.")}
        onAiProviderEnabledChange={(providerId, value) =>
          runAction(`${providerId} availability`, () => saveAiProviderEnabledValue(providerId, value), `${providerId} gateway availability updated.`)}
        onAiCustomProviderChange={(config: OpenAiCompatibleProviderConfig) =>
          runAction(`Custom provider ${config.providerId}`, () => saveAiCustomProviderValue(config), `${config.providerId} saved.`)}
        onAiProviderBaseUrlChange={(providerId, value) =>
          runAction(`${providerId} base URL`, () => saveAiProviderBaseUrlValue(providerId, value), `${providerId} base URL updated.`)}
        onAiProviderDefaultModelChange={(providerId, value) =>
          runAction(`${providerId} default model`, () => saveAiProviderDefaultModelValue(providerId, value), `${providerId} default model updated.`)}
        onAiProviderApiKeyChange={(providerId, value) =>
          runAction(`${providerId} API key`, () => saveAiProviderApiKeyValue(providerId, value), `${providerId} API key updated.`)}
        onRefreshAiProviderHealth={(providerId) =>
          runAction(`${providerId} health`, () => refreshAiProviderHealthAction(providerId), `${providerId} health refreshed.`)}
        onClearAiProviderApiKey={(providerId) =>
          runAction(`${providerId} API key`, () => clearAiProviderApiKeyAction(providerId), `${providerId} API key cleared.`)}
        onRemoveAiCustomProvider={(providerId) =>
          runAction(`${providerId} remove`, () => removeAiCustomProviderAction(providerId), `${providerId} removed.`)}
        onOllamaAutoDetectChange={(value) =>
          runAction("Ollama auto detect", () => saveOllamaAutoDetectValue(value), "Ollama auto detect updated.")}
      />
    {:else if activeSection === "webllm"}
      <WebLlmSection
        value={pageModel.webllm}
        busy={busyAction.startsWith("WebLLM")}
        onEnabledChange={(value) =>
          runAction("WebLLM enable", () => saveWebllmEnabledValue(value), "WebLLM enabled state updated.")}
        onAutoWarmupChange={(value) =>
          runAction("WebLLM auto warmup", () => saveWebllmAutoWarmupValue(value), "WebLLM auto warmup updated.")}
        onModelChange={(value) =>
          runAction("WebLLM model", () => savePreferredWebllmModelValue(value), "WebLLM model updated.")}
        onUseAsFallback={() =>
          runAction("WebLLM fallback", () => saveSelectedFallbackProviderValue("webllm"), "WebLLM selected for fallback translation.")}
        onInitialize={() =>
          runAction("WebLLM download", () => initializeWebLlmProvider(), "WebLLM model download triggered.")}
        onWarmup={() =>
          runAction("WebLLM warmup", () => warmupWebLlmProvider(), "WebLLM warmup triggered.")}
        onRetry={() =>
          runAction("WebLLM retry", () => retryWebLlmProvider(), "WebLLM retry triggered.")}
      />
    {:else if activeSection === "language"}
      <LanguageBehaviorSection
        value={pageModel.language}
        onSourceLanguageChange={(value) =>
          runAction("Source language", () => saveSourceLanguageValue(value), "Source language updated.")}
        onDefaultPageBehaviorChange={(value) =>
          runAction("Default page behavior", () => saveDefaultPageBehaviorValue(value), "Default page behavior updated.")}
        onDetectionStrictnessChange={(value) =>
          runAction("Detection strictness", () => saveDetectionStrictnessValue(value), "Detection strictness updated.")}
        onLocaleNormalizationChange={(value) =>
          runAction("Locale normalization", () => saveLocaleNormalizationStrategyValue(value), "Locale normalization strategy updated.")}
        onMinConfidenceChange={(value) =>
          runAction("Min confidence", () => saveMinConfidenceValue(value), "Minimum confidence updated.")}
        onShowFloatingSwitcherChange={(value) =>
          runAction("Floating switcher", () => saveShowFloatingSwitcherValue(value), "Floating switcher preference updated.")}
        onLlmAssistChange={(value) =>
          runAction("LLM recipe assist", () => saveLlmRecipeAssistValue(value), "LLM-assisted detection updated.")}
      />
    {:else if activeSection === "fallback"}
      <FallbackSection
        value={pageModel.fallback}
        busy={busyAction.startsWith("WebLLM") || busyAction.startsWith("WASM")}
        onNativeFirstChange={(value) =>
          runAction("Native First", () => saveNativeFirstEnabled(value), "Native First updated.")}
        onSelectedProviderChange={(value: TranslationProviderId) =>
          runAction("Selected fallback provider", () => saveSelectedFallbackProviderValue(value), "Selected fallback provider updated.")}
        onProviderConfigFieldChange={(providerId, fieldKey, value) =>
          runAction(
            `${providerId} ${fieldKey}`,
            () => saveSelectedFallbackProviderConfigFieldValue(providerId, fieldKey, value),
            `${fieldKey} updated.`,
          )}
        onInitializeWebLlm={() =>
          runAction("WebLLM download", () => initializeWebLlmProvider(), "WebLLM model download triggered.")}
        onRetryWebLlm={() =>
          runAction("WebLLM retry", () => retryWebLlmProvider(), "WebLLM retry triggered.")}
        onInitializeWasmNmt={() =>
          runAction("WASM NMT download", () => initializeWasmNmtProvider(), "WASM NMT language pair download triggered.")}
        onRetryWasmNmt={() =>
          runAction("WASM NMT retry", () => retryWasmNmtProvider(), "WASM NMT retry triggered.")}
      />
    {:else if activeSection === "cache"}
      <CacheSection
        value={pageModel.cacheExperimental}
        onCacheEnabledChange={(value) =>
          runAction("Capability cache", () => saveCacheEnabledValue(value), "Capability cache updated.")}
        onRecipeCacheEnabledChange={(value) =>
          runAction("Recipe cache", () => saveRecipeCacheEnabledValue(value), "Recipe cache updated.")}
        onTranslationCacheEnabledChange={(value) =>
          runAction("Translation cache", () => saveTranslationCacheEnabledValue(value), "Translation cache updated.")}
        onRecipeCacheTtlChange={(value) =>
          runAction("Cache TTL", () => saveRecipeCacheTtlValue(value), "Cache TTL updated.")}
        onMaxCacheEntriesChange={(value) =>
          runAction("Max cache entries", () => saveMaxCacheEntriesValue(value), "Max cache entries updated.")}
        onOllamaHealthCheckIntervalChange={(value) =>
          runAction("Ollama health interval", () => saveOllamaHealthCheckIntervalValue(value), "Ollama health check interval updated.")}
        onWasmEnabledChange={(value) =>
          runAction("WASM enable", () => saveWasmNmtEnabledValue(value), "WASM NMT enabled state updated.")}
        onWasmAutoInitializeChange={(value) =>
          runAction("WASM auto init", () => saveWasmNmtAutoInitializeValue(value), "WASM auto initialize updated.")}
        onResetCapabilityCache={() =>
          runAction("Reset capability cache", () => resetCapabilityCacheAction(), "Capability cache reset.")}
        onResetRecipeCache={() =>
          runAction("Reset recipe cache", () => resetRecipeCacheAction(), "Recipe cache reset.")}
        onResetTranslationCache={() =>
          runAction("Reset translation cache", () => resetTranslationCacheAction(), "Translation cache reset.")}
        onResetProviderStates={() =>
          runAction("Reset provider states", () => resetProviderStatesAction(), "Provider states reset.")}
        onResetAllSettings={() =>
          runAction("Reset all settings", () => resetAllSettingsAction(), "All settings reset to defaults.")}
      />
    {:else if activeSection === "diagnostics"}
      <DiagnosticsSection
        value={pageModel.diagnostics}
        {providerBadgeTone}
        {diagnosticsStatusTone}
        onDebugChange={(value) =>
          runAction("Debug logs", () => saveDebugValue(value), "Debug logging updated.")}
        onDiagnosticsEnabledChange={(value) =>
          runAction("Diagnostics", () => saveDiagnosticsEnabledValue(value), "Diagnostics updated.")}
        onPerformanceTracingChange={(value) =>
          runAction("Performance tracing", () => savePerformanceTracingEnabledValue(value), "Performance tracing updated.")}
        onMaxRecentLogsChange={(value) =>
          runAction("Max recent logs", () => saveMaxRecentLogsValue(value), "Max recent logs updated.")}
      />
    {/if}
  </SettingsContent>
</div>
