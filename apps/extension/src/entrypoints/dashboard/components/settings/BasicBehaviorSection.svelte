<script lang="ts">
  import SettingRow from "../SettingRow.svelte";
  import SettingsSectionHeader from "../SettingsSectionHeader.svelte";
  import ToggleSwitch from "../ToggleSwitch.svelte";
  import type { BasicBehaviorSettingsModel } from "../../lib/settings-page-model";
  import type { DefaultPageBehavior } from "~/lib/domains/settings/store";

  interface Props {
    value: BasicBehaviorSettingsModel;
    onShowPageLanguageButtonChange: (value: boolean) => void | Promise<void>;
    onDefaultPageBehaviorChange: (value: DefaultPageBehavior) => void | Promise<void>;
    onUseSiteLanguageWhenAvailableChange: (value: boolean) => void | Promise<void>;
  }

  let {
    value,
    onShowPageLanguageButtonChange,
    onDefaultPageBehaviorChange,
    onUseSiteLanguageWhenAvailableChange,
  }: Props = $props();

  function handleOfferSwitchChange(nextValue: boolean) {
    return onDefaultPageBehaviorChange(nextValue ? "ask-first" : "manual-only");
  }
</script>

<div class="settings-group">
  <SettingsSectionHeader
    title="Page Behavior"
    description="Keep language help available on the page without making every visit feel like setup work."
  />

  <div class="settings-list">
    <SettingRow
      label="Show page language button"
      hint="Show the on-page button when this extension can help with the page language."
    >
      <div class="settings-toggle-cell">
        <ToggleSwitch
          checked={value.showPageLanguageButton}
          onToggle={onShowPageLanguageButtonChange}
        />
      </div>
    </SettingRow>

    <SettingRow
      label="Offer switch when a site supports target language"
      hint="Offer a switch instead of silently changing the page."
    >
      <div class="settings-toggle-cell">
        <ToggleSwitch
          checked={value.offerSwitchWhenSiteSupportsTargetLanguage}
          onToggle={handleOfferSwitchChange}
        />
      </div>
    </SettingRow>

    <SettingRow
      label="Use site language when available"
      hint="Use the site's own language controls before translating page text."
    >
      <div class="settings-toggle-cell">
        <ToggleSwitch
          checked={value.useSiteLanguageWhenAvailable}
          onToggle={onUseSiteLanguageWhenAvailableChange}
        />
      </div>
    </SettingRow>
  </div>
</div>
