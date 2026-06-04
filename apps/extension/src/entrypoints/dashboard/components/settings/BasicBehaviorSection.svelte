<script lang="ts">
  import SettingRow from "../SettingRow.svelte";
  import SettingSection from "../SettingSection.svelte";
  import ToggleSwitch from "../ToggleSwitch.svelte";
  import type { BasicBehaviorSettingsModel } from "../../lib/settings-page-model";
  import type { DefaultPageBehavior } from "~/lib/domains/settings/store";
  import {
    DEFAULT_DASHBOARD_TRANSLATOR,
    type DashboardTranslator,
  } from "../../lib/dashboard-i18n";

  interface Props {
    value: BasicBehaviorSettingsModel;
    i18n?: DashboardTranslator;
    onShowPageLanguageButtonChange: (value: boolean) => void | Promise<void>;
    onDefaultPageBehaviorChange: (value: DefaultPageBehavior) => void | Promise<void>;
    onUseSiteLanguageWhenAvailableChange: (value: boolean) => void | Promise<void>;
  }

  let {
    value,
    i18n = DEFAULT_DASHBOARD_TRANSLATOR,
    onShowPageLanguageButtonChange,
    onDefaultPageBehaviorChange,
    onUseSiteLanguageWhenAvailableChange,
  }: Props = $props();

  const siteLanguageSwitchEnabled = $derived(
    value.useSiteLanguageWhenAvailable && value.offerSwitchWhenSiteSupportsTargetLanguage,
  );

  async function handleSiteLanguageSwitchChange(nextValue: boolean) {
    await onUseSiteLanguageWhenAvailableChange(nextValue);
    await onDefaultPageBehaviorChange(nextValue ? "ask-first" : "manual-only");
  }

  function getToggleAriaLabel(checked: boolean): string {
    return i18n.t(checked ? "settings.toggle.disable" : "settings.toggle.enable");
  }
</script>

<SettingSection
  title={i18n.t("settings.basic.behavior.title")}
  description={i18n.t("settings.basic.behavior.description")}
>
  <SettingRow
    title={i18n.t("settings.basic.behavior.showButton.title")}
    description={i18n.t("settings.basic.behavior.showButton.description")}
  >
    {#snippet control()}
      <div class="settings-toggle-cell">
        <ToggleSwitch
          checked={value.showPageLanguageButton}
          ariaLabel={getToggleAriaLabel(value.showPageLanguageButton)}
          onToggle={onShowPageLanguageButtonChange}
        />
      </div>
    {/snippet}
  </SettingRow>

  <SettingRow
    title={i18n.t("settings.basic.behavior.useSite.title")}
    description={i18n.t("settings.basic.behavior.useSite.description")}
  >
    {#snippet control()}
      <div class="settings-toggle-cell">
        <ToggleSwitch
          checked={siteLanguageSwitchEnabled}
          ariaLabel={getToggleAriaLabel(siteLanguageSwitchEnabled)}
          onToggle={handleSiteLanguageSwitchChange}
        />
      </div>
    {/snippet}
  </SettingRow>
</SettingSection>
