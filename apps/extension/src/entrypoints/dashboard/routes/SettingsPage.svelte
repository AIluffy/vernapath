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
  import {
    DEFAULT_DASHBOARD_TRANSLATOR,
    type DashboardTranslator,
  } from "../lib/dashboard-i18n";
  import type { ToastMessageInput } from "../lib/toast";
  import { createSettingsPageController } from "../lib/settings-page-controller.svelte";
  import {
    getSettingsSections,
    type SettingsSectionId,
  } from "../settings-sections";

  interface Props {
    i18n?: DashboardTranslator;
    onToast?: (message: ToastMessageInput) => void;
  }

  const sectionIcons = {
    general: Globe2,
    "translation-strategy": Route,
    engines: Plug,
    "cache-runtime": Database,
    diagnostics: Activity,
  } satisfies Record<SettingsSectionId, typeof Route>;

  let { i18n = DEFAULT_DASHBOARD_TRANSLATOR, onToast }: Props = $props();
  const controller = createSettingsPageController(() => ({ i18n, onToast }));

  const sectionItems = $derived(
    getSettingsSections(i18n).map((section) => ({
      ...section,
      icon: sectionIcons[section.id],
    })),
  );
  const activeSectionMeta = $derived(
    sectionItems.find((section) => section.id === controller.activeSection) ?? sectionItems[0],
  );

  onMount(() => {
    return controller.mount();
  });
</script>

<div class="settings-shell" data-section={controller.activeSection}>
  <SettingsSidebar
    items={sectionItems}
    activeId={controller.activeSection}
    {i18n}
    onSelect={controller.setActiveSection}
  />

  <SettingsContent
    eyebrow={activeSectionMeta.eyebrow}
    title={activeSectionMeta.title}
    description={activeSectionMeta.description}
    notice={controller.errorNotice}
    onNoticeDismiss={controller.dismissErrorNotice}
    issueCount={controller.settingsIssueCount || undefined}
    issueLabel={controller.settingsIssueLabel}
    onIssueClick={() => controller.setActiveSection("diagnostics")}
    wide={controller.activeSection === "engines"}
    {i18n}
  >
    {#if !controller.summary || !controller.pageModel}
      <div class="settings-summary-panel">
        <p class="settings-summary-title">{i18n.t("settings.loading.title")}</p>
        <div class="settings-summary-lines">
          <p class="settings-summary-line">
            {i18n.t("settings.loading.copy")}
          </p>
        </div>
      </div>
    {:else if controller.activeSection === "general"}
      <BasicSettingsSection
        value={controller.pageModel.basic}
        {i18n}
        {...controller.settingsActions.basic}
        onOpenAdvancedEngineSettings={() => controller.setActiveSection("engines")}
      />
    {:else if controller.activeSection === "translation-strategy"}
      <TranslationStrategySection
        fallback={controller.pageModel.fallback}
        language={controller.pageModel.language}
        {i18n}
        onNativeFirstChange={controller.settingsActions.fallback.onNativeFirstChange}
        onDefaultPageBehaviorChange={controller.settingsActions.language.onDefaultPageBehaviorChange}
        onDetectionStrictnessChange={controller.settingsActions.language.onDetectionStrictnessChange}
        onLocaleNormalizationChange={controller.settingsActions.language.onLocaleNormalizationChange}
        onMinConfidenceChange={controller.settingsActions.language.onMinConfidenceChange}
        onLlmAssistChange={controller.settingsActions.language.onLlmAssistChange}
        onOpenEngines={() => controller.setActiveSection("engines")}
      />
    {:else if controller.activeSection === "engines"}
      <ProviderWorkspaceSection
        value={controller.pageModel.providerWorkspace}
        customProviders={controller.pageModel.providersExperimental.customProviders}
        actions={controller.settingsActions.providerWorkspace}
        busy={controller.busyAction.startsWith("WebLLM") || controller.busyAction.startsWith("WASM")}
        {i18n}
      />
    {:else if controller.activeSection === "cache-runtime"}
      <CacheSection
        value={controller.pageModel.cacheExperimental}
        {i18n}
        {...controller.settingsActions.cache}
      />
    {:else if controller.activeSection === "diagnostics"}
      <DiagnosticsSection
        value={controller.pageModel.diagnostics}
        {i18n}
        onRefresh={controller.loadSummary}
        {...controller.settingsActions.diagnostics}
      />
    {/if}
  </SettingsContent>
</div>
