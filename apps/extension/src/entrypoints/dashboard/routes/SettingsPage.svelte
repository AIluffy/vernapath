<script lang="ts">
  import { onMount } from "svelte";
  import Activity from "@lucide/svelte/icons/activity";
  import Database from "@lucide/svelte/icons/database";
  import Globe2 from "@lucide/svelte/icons/globe-2";
  import Plug from "@lucide/svelte/icons/plug";
  import Route from "@lucide/svelte/icons/route";
  import BasicSettingsSection from "../components/settings/BasicSettingsSection.svelte";
  import SettingsContent from "../components/SettingsContent.svelte";
  import SettingsSidebar from "../components/SettingsSidebar.svelte";
  import TranslationStrategySection from "../components/settings/TranslationStrategySection.svelte";
  import CacheSection from "../components/settings/CacheSection.svelte";
  import DiagnosticsSection from "../components/settings/DiagnosticsSection.svelte";
  import ProviderWorkspaceSection from "../components/settings/ProviderWorkspaceSection.svelte";
  import { STORAGE_KEYS } from "~/lib/platform/storage/keys";
  import type { WebLlmModelOption } from "~/lib/domains/ai/webllm-catalog";
  import { getAppSettingsSummary, type AppSettingsSummary } from "../lib/app-settings-summary";
  import {
    buildSettingsPageModel,
    type SettingsPageModel,
  } from "../lib/settings-page-model";
  import { createSettingsActionHandlers } from "../lib/settings-action-handlers";
  import {
    DEFAULT_SETTINGS_SECTION_ID,
    SETTINGS_SECTIONS,
    type SettingsSectionId,
  } from "../settings-sections";

  type StorageChangeMap = Record<string, { oldValue?: unknown; newValue?: unknown }>;
  type WebLlmModelCatalogStatus = "idle" | "loading" | "loaded";
  const WEBLLM_CONNECT_ACTION_LABEL = "WebLLM connect";

  const sectionIcons = {
    general: Globe2,
    "translation-strategy": Route,
    engines: Plug,
    "cache-runtime": Database,
    diagnostics: Activity,
  } satisfies Record<SettingsSectionId, typeof Route>;

  let summary = $state<AppSettingsSummary | null>(null);
  let busyAction = $state("");
  let errorNotice = $state("");
  let activeSection = $state<SettingsSectionId>(DEFAULT_SETTINGS_SECTION_ID);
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
    Math.max(1, SETTINGS_SECTIONS.findIndex((section) => section.id === activeSection) + 1),
  );
  const activeSectionCount = $derived(SETTINGS_SECTIONS.length);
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
      const { getWebLlmModelOptions } = await import("~/lib/domains/ai/webllm-catalog");
      webllmModelOptions = await getWebLlmModelOptions();
      webllmModelCatalogStatus = "loaded";
    } catch (error) {
      webllmModelCatalogStatus = "idle";
      errorNotice =
        error instanceof Error
          ? error.message
          : "WebLLM model catalog could not be loaded.";
    }
  }

  function setActiveSection(sectionId: SettingsSectionId) {
    activeSection = sectionId;
    if (sectionId === "engines") {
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

  function getRuntimeStateFingerprint(value: unknown): string {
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
      getRuntimeStateFingerprint(stateChange?.oldValue) !==
      getRuntimeStateFingerprint(stateChange?.newValue)
    );
  }

  function shouldUseRawEngineError(label: string): boolean {
    return (
      label.endsWith(" local server") ||
      label.startsWith("WASM ") ||
      label.startsWith("WebLLM ")
    );
  }

  async function runAction(
    label: string,
    action: () => Promise<AppSettingsSummary>,
  ) {
    busyAction = label;
    errorNotice = "";

    try {
      summary = await action();
      if (label === WEBLLM_CONNECT_ACTION_LABEL) {
        void loadWebLlmModelOptions();
      }
      return true;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Something went wrong.";
      errorNotice =
        shouldUseRawEngineError(label)
          ? errorMessage
          : activeSection === "engines"
          ? "Provider settings could not be saved. Check the base URL, model, and transport, then try again. Leave the provider disabled until setup is complete."
          : errorMessage;
      return false;
    } finally {
      busyAction = "";
    }
  }

  const settingsActions = createSettingsActionHandlers(runAction);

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

<div class="settings-shell" data-section={activeSection}>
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
    sectionCount={activeSectionCount}
    notice={errorNotice}
    {busyAction}
    readinessLabel={pageModel?.readinessLabel}
    wide={activeSection === "engines"}
  >
    {#if !summary || !pageModel}
      <div class="settings-summary-panel">
        <p class="settings-summary-title">Loading</p>
        <div class="settings-summary-lines">
          <p class="settings-summary-line">
            Collecting language preferences and saved settings.
          </p>
        </div>
      </div>
    {:else if activeSection === "general"}
      <BasicSettingsSection
        value={pageModel.basic}
        {...settingsActions.basic}
        onOpenAdvancedEngineSettings={() => setActiveSection("engines")}
      />
    {:else if activeSection === "translation-strategy"}
      <TranslationStrategySection
        fallback={pageModel.fallback}
        language={pageModel.language}
        onNativeFirstChange={settingsActions.fallback.onNativeFirstChange}
        onDefaultPageBehaviorChange={settingsActions.language.onDefaultPageBehaviorChange}
        onDetectionStrictnessChange={settingsActions.language.onDetectionStrictnessChange}
        onLocaleNormalizationChange={settingsActions.language.onLocaleNormalizationChange}
        onMinConfidenceChange={settingsActions.language.onMinConfidenceChange}
        onLlmAssistChange={settingsActions.language.onLlmAssistChange}
        onOpenEngines={() => setActiveSection("engines")}
      />
    {:else if activeSection === "engines"}
      <ProviderWorkspaceSection
        value={pageModel.providerWorkspace}
        customProviders={pageModel.providersExperimental.customProviders}
        actions={settingsActions.providerWorkspace}
        busy={busyAction.startsWith("WebLLM") || busyAction.startsWith("WASM")}
      />
    {:else if activeSection === "cache-runtime"}
      <CacheSection
        value={pageModel.cacheExperimental}
        {...settingsActions.cache}
      />
    {:else if activeSection === "diagnostics"}
      <DiagnosticsSection
        value={pageModel.diagnostics}
        {providerBadgeTone}
        {diagnosticsStatusTone}
        {...settingsActions.diagnostics}
      />
    {/if}
  </SettingsContent>
</div>
