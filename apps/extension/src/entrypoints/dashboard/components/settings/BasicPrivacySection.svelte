<script lang="ts">
  import SlidersHorizontal from "@lucide/svelte/icons/sliders-horizontal";
  import SettingRow from "../SettingRow.svelte";
  import SettingSection from "../SettingSection.svelte";
  import ToggleSwitch from "../ToggleSwitch.svelte";
  import type { BasicPrivacySettingsModel } from "../../lib/settings-page-model";
  import type { TranslationProviderId } from "~/lib/domains/translation/providers/registry";
  import {
    DEFAULT_DASHBOARD_TRANSLATOR,
    type DashboardTranslator,
  } from "../../lib/dashboard-i18n";

  interface Props {
    value: BasicPrivacySettingsModel;
    i18n?: DashboardTranslator;
    onTranslationEngineChange: (value: TranslationProviderId) => void | Promise<void>;
    onAskBeforeRemoteProvidersChange: (autoFallback: boolean) => void | Promise<void>;
    onOpenAdvancedEngineSettings: () => void | Promise<void>;
  }

  let {
    value,
    i18n = DEFAULT_DASHBOARD_TRANSLATOR,
    onTranslationEngineChange,
    onAskBeforeRemoteProvidersChange,
    onOpenAdvancedEngineSettings,
  }: Props = $props();

  const canChangeLocalPreference = $derived(
    Boolean(value.localTranslationEngineId && value.remoteTranslationEngineId),
  );

  function handlePreferLocalTranslationChange(nextValue: boolean) {
    const engineId = nextValue ? value.localTranslationEngineId : value.remoteTranslationEngineId;

    if (!engineId) {
      return;
    }

    return onTranslationEngineChange(engineId);
  }

  function handleAskBeforeRemoteProvidersChange(nextValue: boolean) {
    return onAskBeforeRemoteProvidersChange(!nextValue);
  }

  function getToggleAriaLabel(checked: boolean): string {
    return i18n.t(checked ? "settings.toggle.disable" : "settings.toggle.enable");
  }
</script>

<SettingSection
  title={i18n.t("settings.basic.privacy.title")}
  description={i18n.t("settings.basic.privacy.description")}
>
  {#snippet footer()}
    <div class="basic-settings-action-panel">
      <p class="settings-summary-line">
        {i18n.t("settings.basic.privacy.enginePanel")}
      </p>
      <button
        class="settings-action-button basic-settings-link"
        type="button"
        onclick={onOpenAdvancedEngineSettings}
      >
        <SlidersHorizontal class="size-4" />
        <span>{i18n.t("settings.basic.privacy.openEngines")}</span>
      </button>
    </div>
  {/snippet}

  <SettingRow
    title={i18n.t("settings.basic.privacy.preferLocal.title")}
    description={i18n.t("settings.basic.privacy.preferLocal.description")}
    disabled={!canChangeLocalPreference}
  >
    {#snippet meta()}
      {i18n.t("settings.basic.privacy.currentEngine", {
        engine: value.selectedTranslationEngineLabel,
      })}
    {/snippet}

    {#snippet control()}
      <div class="settings-toggle-cell">
        <ToggleSwitch
          checked={value.preferLocalTranslation}
          disabled={!canChangeLocalPreference}
          ariaLabel={getToggleAriaLabel(value.preferLocalTranslation)}
          onToggle={handlePreferLocalTranslationChange}
        />
      </div>
    {/snippet}
  </SettingRow>

  <SettingRow
    title={i18n.t("settings.basic.privacy.askRemote.title")}
    description={i18n.t("settings.basic.privacy.askRemote.description")}
  >
    {#snippet control()}
      <div class="settings-toggle-cell">
        <ToggleSwitch
          checked={value.askBeforeUsingRemoteProviders}
          ariaLabel={getToggleAriaLabel(value.askBeforeUsingRemoteProviders)}
          onToggle={handleAskBeforeRemoteProvidersChange}
        />
      </div>
    {/snippet}
  </SettingRow>
</SettingSection>
