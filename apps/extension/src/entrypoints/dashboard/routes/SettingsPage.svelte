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
  import { openCurrentPageLauncherHint } from "../lib/app-settings-actions";
  import { getAppSettingsSummary, type AppSettingsSummary } from "../lib/app-settings-summary";
  import {
    buildSettingsPageModel,
    type SettingsPageModel,
  } from "../lib/settings-page-model";
  import { createSettingsActionHandlers } from "../lib/settings-action-handlers";
  import { MOCK_TRANSLATION_ENABLED } from "~/lib/platform/runtime/feature-flags";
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
        {...settingsActions.general}
      />
    {:else if activeSection === "providers"}
      <ProvidersSection
        value={pageModel.providersExperimental}
        mockTranslationEnabled={MOCK_TRANSLATION_ENABLED}
        {...settingsActions.providers}
        onOpenCurrentPageLauncherHint={handleOpenCurrentPageLauncherHint}
        onOpenWebLlmSettings={() => setActiveSection("webllm")}
      />
    {:else if activeSection === "webllm"}
      <WebLlmSection
        value={pageModel.webllm}
        busy={busyAction.startsWith("WebLLM")}
        {...settingsActions.webllm}
      />
    {:else if activeSection === "language"}
      <LanguageBehaviorSection
        value={pageModel.language}
        {...settingsActions.language}
      />
    {:else if activeSection === "fallback"}
      <FallbackSection
        value={pageModel.fallback}
        busy={busyAction.startsWith("WebLLM") || busyAction.startsWith("WASM")}
        {...settingsActions.fallback}
      />
    {:else if activeSection === "cache"}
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
