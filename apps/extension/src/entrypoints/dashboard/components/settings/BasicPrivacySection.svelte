<script lang="ts">
  import SlidersHorizontal from "@lucide/svelte/icons/sliders-horizontal";
  import SettingRow from "../SettingRow.svelte";
  import SettingsSectionHeader from "../SettingsSectionHeader.svelte";
  import ToggleSwitch from "../ToggleSwitch.svelte";
  import type { BasicPrivacySettingsModel } from "../../lib/settings-page-model";
  import type { TranslationProviderId } from "~/lib/domains/translation/providers/base";

  interface Props {
    value: BasicPrivacySettingsModel;
    onTranslationEngineChange: (value: TranslationProviderId) => void | Promise<void>;
    onAskBeforeRemoteProvidersChange: (autoFallback: boolean) => void | Promise<void>;
    onOpenAdvancedEngineSettings: () => void | Promise<void>;
  }

  let {
    value,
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
</script>

<div class="settings-group">
  <SettingsSectionHeader
    title="Privacy & Local"
    description="Choose when page text can leave the browser and where engine details should be managed."
  />

  <div class="settings-list">
    <SettingRow
      label="Prefer local translation"
      hint={`Current translation engine: ${value.selectedTranslationEngineLabel}`}
    >
      <div class="settings-toggle-cell">
        <ToggleSwitch
          checked={value.preferLocalTranslation}
          disabled={!canChangeLocalPreference}
          onToggle={handlePreferLocalTranslationChange}
        />
      </div>
    </SettingRow>

    <SettingRow
      label="Ask before using remote providers"
      hint="Keep remote translation opt-in when local or site language options are not enough."
    >
      <div class="settings-toggle-cell">
        <ToggleSwitch
          checked={value.askBeforeUsingRemoteProviders}
          onToggle={handleAskBeforeRemoteProvidersChange}
        />
      </div>
    </SettingRow>
  </div>

  <div class="settings-summary-panel basic-settings-action-panel">
    <p class="settings-summary-line">
      Engine details, model downloads, and troubleshooting controls live in Advanced.
    </p>
    <button
      class="settings-action-button basic-settings-link"
      type="button"
      onclick={onOpenAdvancedEngineSettings}
    >
      <SlidersHorizontal class="size-4" />
      <span>Open advanced engine settings</span>
    </button>
  </div>
</div>
