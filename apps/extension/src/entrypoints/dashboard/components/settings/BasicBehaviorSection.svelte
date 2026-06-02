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

  function handleOfferSwitchChange(nextValue: boolean) {
    return onDefaultPageBehaviorChange(nextValue ? "ask-first" : "manual-only");
  }

  function getToggleAriaLabel(checked: boolean): string {
    return i18n.t(checked ? "settings.toggle.disable" : "settings.toggle.enable");
  }
</script>

<SettingSection
  title={i18n.t("settings.basic.behavior.title")}
  description={i18n.t("settings.basic.behavior.description")}
>
  <div class="settings-list">
    <SettingRow
      title={i18n.t("settings.basic.behavior.showButton.title")}
      description={i18n.t("settings.basic.behavior.showButton.description")}
    >
      <div class="settings-toggle-cell">
        <ToggleSwitch
          checked={value.showPageLanguageButton}
          ariaLabel={getToggleAriaLabel(value.showPageLanguageButton)}
          onToggle={onShowPageLanguageButtonChange}
        />
      </div>
    </SettingRow>

    <SettingRow
      title={i18n.t("settings.basic.behavior.offerSwitch.title")}
      description={i18n.t("settings.basic.behavior.offerSwitch.description")}
    >
      <div class="settings-toggle-cell">
        <ToggleSwitch
          checked={value.offerSwitchWhenSiteSupportsTargetLanguage}
          ariaLabel={getToggleAriaLabel(value.offerSwitchWhenSiteSupportsTargetLanguage)}
          onToggle={handleOfferSwitchChange}
        />
      </div>
    </SettingRow>

    <SettingRow
      title={i18n.t("settings.basic.behavior.useSite.title")}
      description={i18n.t("settings.basic.behavior.useSite.description")}
    >
      <div class="settings-toggle-cell">
        <ToggleSwitch
          checked={value.useSiteLanguageWhenAvailable}
          ariaLabel={getToggleAriaLabel(value.useSiteLanguageWhenAvailable)}
          onToggle={onUseSiteLanguageWhenAvailableChange}
        />
      </div>
    </SettingRow>
  </div>
</SettingSection>
