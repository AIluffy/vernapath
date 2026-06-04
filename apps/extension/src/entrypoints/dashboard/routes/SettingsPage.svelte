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
  import { STORAGE_ITEMS } from "~/lib/platform/storage/items";
  import type { WebLlmModelOption } from "~/lib/domains/ai/webllm-catalog";
  import {
    DEFAULT_DASHBOARD_TRANSLATOR,
    type DashboardTranslator,
  } from "../lib/dashboard-i18n";
  import type { AlertAction, AlertMessage, ErrorDisplaySource } from "../lib/error-display";
  import { formatProviderError, formatRuntimeError } from "../lib/error-display";
  import type { ToastMessageInput } from "../lib/toast";
  import { getAppSettingsSummary, type AppSettingsSummary } from "../lib/app-settings-summary";
  import { registerDashboardTabSync } from "../lib/dashboard-tab-sync";
  import {
    buildSettingsPageModel,
    type SettingsPageModel,
  } from "../lib/settings-page-model";
  import { createSettingsActionHandlers } from "../lib/settings-action-handlers";
  import {
    DEFAULT_SETTINGS_SECTION_ID,
    getSettingsSections,
    type SettingsSectionId,
  } from "../settings-sections";

  interface Props {
    i18n?: DashboardTranslator;
    onToast?: (message: ToastMessageInput) => void;
  }

  type WebLlmModelCatalogStatus = "idle" | "loading" | "loaded";
  const WEBLLM_CONNECT_ACTION_LABEL = "WebLLM connect";

  const sectionIcons = {
    general: Globe2,
    "translation-strategy": Route,
    engines: Plug,
    "cache-runtime": Database,
    diagnostics: Activity,
  } satisfies Record<SettingsSectionId, typeof Route>;

  let { i18n = DEFAULT_DASHBOARD_TRANSLATOR, onToast }: Props = $props();
  let summary = $state<AppSettingsSummary | null>(null);
  let busyAction = $state("");
  let errorNotice = $state<AlertMessage | null>(null);
  let activeSection = $state<SettingsSectionId>(DEFAULT_SETTINGS_SECTION_ID);
  let summaryRefreshTimer: number | undefined;
  let webllmModelOptions = $state<WebLlmModelOption[]>([]);
  let webllmModelCatalogStatus = $state<WebLlmModelCatalogStatus>("idle");

  const sectionItems = $derived(
    getSettingsSections(i18n).map((section) => ({
      ...section,
      icon: sectionIcons[section.id],
    })),
  );
  const activeSectionMeta = $derived(
    sectionItems.find((section) => section.id === activeSection) ?? sectionItems[0],
  );
  const pageModel = $derived<SettingsPageModel | null>(
    summary ? buildSettingsPageModel(summary, { i18n, webllmModelOptions }) : null,
  );
  const settingsIssueCount = $derived(
    summary
      ? summary.runtime.releaseChecklist.filter(
          (item) => item.status === "blocked" || item.status === "needs-review",
        ).length
      : 0,
  );
  const settingsIssueLabel = $derived(
    settingsIssueCount > 0 ? pageModel?.readinessLabel : undefined,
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
      errorNotice = withErrorActions(formatRuntimeError(error, i18n), () =>
        loadWebLlmModelOptions(),
      );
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

  function shouldUseRuntimeError(label: string): boolean {
    return (
      label.endsWith(" local server") ||
      label.startsWith("WASM ") ||
      label.startsWith("WebLLM ")
    );
  }

  function createRetryAction(retry: () => void | Promise<void>): AlertAction {
    return {
      label: i18n.t("alert.action.retry"),
      onClick: retry,
      disabled: Boolean(busyAction),
    };
  }

  function createDiagnosticsAction(): AlertAction {
    return {
      label: i18n.t("alert.action.viewDiagnostics"),
      onClick: () => setActiveSection("diagnostics"),
    };
  }

  function withErrorActions(
    message: AlertMessage,
    retry?: () => void | Promise<void>,
  ): AlertMessage {
    return {
      ...message,
      actions: [
        ...(retry ? [createRetryAction(retry)] : []),
        createDiagnosticsAction(),
      ],
    };
  }

  function getActionErrorSource(label: string): ErrorDisplaySource {
    if (label.startsWith("WASM ")) {
      return "wasm-nmt-registry";
    }

    if (label.endsWith(" local server") || label.startsWith("WebLLM ")) {
      return "runtime";
    }

    return activeSection === "engines" ? "provider-save" : "provider";
  }

  async function runAction(
    label: string,
    action: () => Promise<AppSettingsSummary>,
    successMessage?: string,
  ) {
    busyAction = label;
    errorNotice = null;

    try {
      summary = await action();
      if (label === WEBLLM_CONNECT_ACTION_LABEL) {
        void loadWebLlmModelOptions();
      }
      if (successMessage) {
        onToast?.({
          variant: "success",
          title: i18n.t("alert.success.title"),
          description: successMessage,
        });
      }
      return true;
    } catch (error) {
      const source = getActionErrorSource(label);
      const formattedError = shouldUseRuntimeError(label)
        ? formatRuntimeError(error, i18n, source)
        : formatProviderError(error, i18n, source);
      errorNotice = withErrorActions(formattedError, async () => {
        await runAction(label, action, successMessage);
      });
      return false;
    } finally {
      busyAction = "";
    }
  }

  const settingsActions = createSettingsActionHandlers(runAction);

  onMount(() => {
    void loadSummary();

    const unwatchSettings = STORAGE_ITEMS.settings.watch(() => scheduleSummaryLoad());
    const unwatchAiCatalog = STORAGE_ITEMS.aiCatalog.watch(() => scheduleSummaryLoad());
    const unwatchAiCredentials = STORAGE_ITEMS.aiCredentials.watch(() => scheduleSummaryLoad());
    const unwatchAiHealth = STORAGE_ITEMS.aiHealth.watch(() => scheduleSummaryLoad());
    const unwatchState = STORAGE_ITEMS.state.watch((newValue, oldValue) => {
      if (getRuntimeStateFingerprint(oldValue) !== getRuntimeStateFingerprint(newValue)) {
        scheduleSummaryLoad();
      }
    });
    const stopTabSync = registerDashboardTabSync(() => loadSummary());

    return () => {
      if (summaryRefreshTimer) {
        window.clearTimeout(summaryRefreshTimer);
      }

      unwatchSettings();
      unwatchAiCatalog();
      unwatchAiCredentials();
      unwatchAiHealth();
      unwatchState();
      stopTabSync();
    };
  });

</script>

<div class="settings-shell" data-section={activeSection}>
  <SettingsSidebar
    items={sectionItems}
    activeId={activeSection}
    {i18n}
    onSelect={setActiveSection}
  />

  <SettingsContent
    eyebrow={activeSectionMeta.eyebrow}
    title={activeSectionMeta.title}
    description={activeSectionMeta.description}
    notice={errorNotice}
    onNoticeDismiss={() => (errorNotice = null)}
    issueCount={settingsIssueCount || undefined}
    issueLabel={settingsIssueLabel}
    onIssueClick={() => setActiveSection("diagnostics")}
    wide={activeSection === "engines"}
    {i18n}
  >
    {#if !summary || !pageModel}
      <div class="settings-summary-panel">
        <p class="settings-summary-title">{i18n.t("settings.loading.title")}</p>
        <div class="settings-summary-lines">
          <p class="settings-summary-line">
            {i18n.t("settings.loading.copy")}
          </p>
        </div>
      </div>
    {:else if activeSection === "general"}
      <BasicSettingsSection
        value={pageModel.basic}
        {i18n}
        {...settingsActions.basic}
        onOpenAdvancedEngineSettings={() => setActiveSection("engines")}
      />
    {:else if activeSection === "translation-strategy"}
      <TranslationStrategySection
        fallback={pageModel.fallback}
        language={pageModel.language}
        {i18n}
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
        {i18n}
      />
    {:else if activeSection === "cache-runtime"}
      <CacheSection
        value={pageModel.cacheExperimental}
        {i18n}
        {...settingsActions.cache}
      />
    {:else if activeSection === "diagnostics"}
      <DiagnosticsSection
        value={pageModel.diagnostics}
        {i18n}
        onRefresh={loadSummary}
        {...settingsActions.diagnostics}
      />
    {/if}
  </SettingsContent>
</div>
