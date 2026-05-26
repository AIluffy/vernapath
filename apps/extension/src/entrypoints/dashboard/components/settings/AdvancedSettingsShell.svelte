<script lang="ts">
  import CacheSection from "./CacheSection.svelte";
  import DiagnosticsSection from "./DiagnosticsSection.svelte";
  import LanguageBehaviorSection from "./LanguageBehaviorSection.svelte";
  import ProviderWorkspaceSection from "./ProviderWorkspaceSection.svelte";
  import type { SettingsSectionId } from "../../settings-sections";
  import type { SettingsPageModel } from "../../lib/settings-page-model";
  import type { createSettingsActionHandlers } from "../../lib/settings-action-handlers";

  type SettingsActions = ReturnType<typeof createSettingsActionHandlers>;

  interface Props {
    activeSection: SettingsSectionId;
    value: SettingsPageModel;
    busyAction: string;
    settingsActions: SettingsActions;
    providerBadgeTone: (providerId: string) => "neutral" | "accent" | "success";
    diagnosticsStatusTone: (
      status: "blocked" | "needs-review" | "ready",
    ) => "neutral" | "accent" | "success";
  }

  let {
    activeSection,
    value,
    busyAction,
    settingsActions,
    providerBadgeTone,
    diagnosticsStatusTone,
  }: Props = $props();
</script>

{#if activeSection === "translation-engines"}
  <ProviderWorkspaceSection
    value={value.providerWorkspace}
    customProviders={value.providersExperimental.customProviders}
    actions={settingsActions.providerWorkspace}
    busy={busyAction.startsWith("WebLLM") || busyAction.startsWith("WASM")}
  />

  <LanguageBehaviorSection
    value={value.language}
    {...settingsActions.language}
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
