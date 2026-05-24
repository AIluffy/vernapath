<script lang="ts">
  import CacheSection from "./CacheSection.svelte";
  import DiagnosticsSection from "./DiagnosticsSection.svelte";
  import FallbackSection from "./FallbackSection.svelte";
  import LanguageBehaviorSection from "./LanguageBehaviorSection.svelte";
  import ProvidersSection from "./ProvidersSection.svelte";
  import WebLlmSection from "./WebLlmSection.svelte";
  import type { SettingsSectionId } from "../../settings-sections";
  import type { SettingsPageModel } from "../../lib/settings-page-model";
  import type { createSettingsActionHandlers } from "../../lib/settings-action-handlers";

  type SettingsActions = ReturnType<typeof createSettingsActionHandlers>;

  interface Props {
    activeSection: SettingsSectionId;
    value: SettingsPageModel;
    busyAction: string;
    mockTranslationEnabled: boolean;
    settingsActions: SettingsActions;
    providerBadgeTone: (providerId: string) => "neutral" | "accent" | "success";
    diagnosticsStatusTone: (
      status: "blocked" | "needs-review" | "ready",
    ) => "neutral" | "accent" | "success";
    onOpenCurrentPageLauncherHint: () => void | Promise<void>;
    onOpenWebLlmSettings: () => void | Promise<void>;
  }

  let {
    activeSection,
    value,
    busyAction,
    mockTranslationEnabled,
    settingsActions,
    providerBadgeTone,
    diagnosticsStatusTone,
    onOpenCurrentPageLauncherHint,
    onOpenWebLlmSettings,
  }: Props = $props();
</script>

{#if activeSection === "translation-engines"}
  <FallbackSection
    value={value.fallback}
    busy={busyAction.startsWith("WebLLM") || busyAction.startsWith("WASM")}
    {...settingsActions.fallback}
    {onOpenWebLlmSettings}
  />

  <ProvidersSection
    value={value.providersExperimental}
    {mockTranslationEnabled}
    {...settingsActions.providers}
    {onOpenCurrentPageLauncherHint}
    {onOpenWebLlmSettings}
  />

  <LanguageBehaviorSection
    value={value.language}
    {...settingsActions.language}
  />
{:else if activeSection === "webllm"}
  <WebLlmSection
    value={value.webllm}
    busy={busyAction.startsWith("WebLLM")}
    {...settingsActions.webllm}
  />
{:else if activeSection === "cache-runtime"}
  <CacheSection
    value={value.cacheExperimental}
    {...settingsActions.cache}
  />
{:else if activeSection === "diagnostics"}
  <DiagnosticsSection
    value={value.diagnostics}
    {providerBadgeTone}
    {diagnosticsStatusTone}
    {...settingsActions.diagnostics}
  />
{/if}
