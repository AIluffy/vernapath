<script lang="ts">
  import { onMount } from "svelte";
  import Activity from "@lucide/svelte/icons/activity";
  import Cpu from "@lucide/svelte/icons/cpu";
  import Database from "@lucide/svelte/icons/database";
  import Route from "@lucide/svelte/icons/route";
  import AdvancedSettingsShell from "../components/settings/AdvancedSettingsShell.svelte";
  import BasicSettingsSection from "../components/settings/BasicSettingsSection.svelte";
  import SettingsContent from "../components/SettingsContent.svelte";
  import SettingsModeSegmentedControl from "../components/SettingsModeSegmentedControl.svelte";
  import SettingsSidebar from "../components/SettingsSidebar.svelte";
  import { STORAGE_KEYS } from "~/lib/platform/storage/keys";
  import { getWebLlmModelOptions, type WebLlmModelOption } from "~/lib/domains/ai/webllm-catalog";
  import { openCurrentPageLauncherHint } from "../lib/app-settings-actions";
  import { getAppSettingsSummary, type AppSettingsSummary } from "../lib/app-settings-summary";
  import {
    buildSettingsPageModel,
    type SettingsPageModel,
  } from "../lib/settings-page-model";
  import { createSettingsActionHandlers } from "../lib/settings-action-handlers";
  import { MOCK_TRANSLATION_ENABLED } from "~/lib/platform/runtime/feature-flags";
  import {
    ADVANCED_SETTINGS_SECTIONS,
    BASIC_SETTINGS_SECTION,
    DEFAULT_ADVANCED_SETTINGS_SECTION_ID,
    DEFAULT_SETTINGS_MODE,
    SETTINGS_MODES,
    type SettingsModeId,
    type SettingsSectionId,
  } from "../settings-sections";

  type StorageChangeMap = Record<string, { oldValue?: unknown; newValue?: unknown }>;
  type WebLlmModelCatalogStatus = "idle" | "loading" | "loaded";

  const sectionIcons = {
    "translation-engines": Route,
    webllm: Cpu,
    "cache-runtime": Database,
    diagnostics: Activity,
  } satisfies Record<SettingsSectionId, typeof Route>;

  let summary = $state<AppSettingsSummary | null>(null);
  let busyAction = $state("");
  let notice = $state("");
  let activeMode = $state<SettingsModeId>(DEFAULT_SETTINGS_MODE);
  let activeSection = $state<SettingsSectionId>(DEFAULT_ADVANCED_SETTINGS_SECTION_ID);
  let summaryRefreshTimer: number | undefined;
  let webllmModelOptions = $state<WebLlmModelOption[]>([]);
  let webllmModelCatalogStatus = $state<WebLlmModelCatalogStatus>("idle");

  const sectionItems = $derived(
    ADVANCED_SETTINGS_SECTIONS.map((section) => ({
      ...section,
      icon: sectionIcons[section.id],
    })),
  );
  const activeSectionMeta = $derived(
    activeMode === "basic"
      ? BASIC_SETTINGS_SECTION
      : (ADVANCED_SETTINGS_SECTIONS.find((section) => section.id === activeSection) ??
        ADVANCED_SETTINGS_SECTIONS[0]),
  );
  const activeSectionNumber = $derived(
    activeMode === "basic"
      ? 1
      : Math.max(
          1,
          ADVANCED_SETTINGS_SECTIONS.findIndex((section) => section.id === activeSection) + 1,
        ),
  );
  const activeSectionCount = $derived(
    activeMode === "basic" ? SETTINGS_MODES.length : ADVANCED_SETTINGS_SECTIONS.length,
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
    activeMode = "advanced";
    activeSection = sectionId;
    if (sectionId === "webllm") {
      void loadWebLlmModelOptions();
    }
  }

  function setActiveMode(mode: SettingsModeId) {
    activeMode = mode;
    if (mode === "advanced" && activeSection === "webllm") {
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
        activeMode === "advanced" && activeSection === "translation-engines"
          ? "Provider settings could not be saved. Check the base URL, model, and transport, then try again. Leave the provider disabled until setup is complete."
          : error instanceof Error
            ? error.message
            : "Something went wrong.";
    } finally {
      busyAction = "";
    }
  }

  const settingsActions = createSettingsActionHandlers(runAction);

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

<SettingsModeSegmentedControl
  modes={SETTINGS_MODES}
  {activeMode}
  onSelect={setActiveMode}
/>

<div class="settings-shell" data-mode={activeMode}>
  {#if activeMode === "advanced"}
    <SettingsSidebar
      items={sectionItems}
      activeId={activeSection}
      onSelect={setActiveSection}
    />
  {/if}

  <SettingsContent
    eyebrow={activeSectionMeta.eyebrow}
    title={activeSectionMeta.title}
    description={activeSectionMeta.description}
    sectionIndex={activeSectionNumber}
    sectionCount={activeSectionCount}
    {notice}
    {busyAction}
    readinessLabel={activeMode === "advanced" ? pageModel?.readinessLabel : undefined}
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
    {:else if activeMode === "basic"}
      <BasicSettingsSection
        value={pageModel.basic}
        {...settingsActions.basic}
        onOpenAdvancedEngineSettings={() => setActiveSection("translation-engines")}
      />
    {:else}
      <AdvancedSettingsShell
        {activeSection}
        value={pageModel}
        {busyAction}
        mockTranslationEnabled={MOCK_TRANSLATION_ENABLED}
        {settingsActions}
        {providerBadgeTone}
        {diagnosticsStatusTone}
        onOpenCurrentPageLauncherHint={handleOpenCurrentPageLauncherHint}
        onOpenWebLlmSettings={() => setActiveSection("webllm")}
      />
    {/if}
  </SettingsContent>
</div>
