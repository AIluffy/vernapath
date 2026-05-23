<script lang="ts">
  import SettingRow from "../SettingRow.svelte";
  import SettingsSectionHeader from "../SettingsSectionHeader.svelte";
  import ToggleSwitch from "../ToggleSwitch.svelte";
  import type { ProvidersExperimentalModel } from "../../lib/settings-page-model";

  interface Props {
    value: ProvidersExperimentalModel;
    onOllamaAutoDetectChange?: (value: boolean) => void | Promise<void>;
  }

  let { value, onOllamaAutoDetectChange }: Props = $props();
</script>

<div class="settings-group">
  <SettingsSectionHeader
    title="Provider Details"
    description="Provider-specific controls still live here, but the routing source of truth is now the canonical fallback translation selection."
  />

  <div class="settings-list">
    <SettingRow
      label="Ollama auto detect"
      hint="Allow the settings summary to auto-select the detected model when possible."
    >
      <div class="settings-toggle-cell">
        <ToggleSwitch
          checked={value.ollama.autoDetect}
          onToggle={(nextValue) => onOllamaAutoDetectChange?.(nextValue)}
        />
      </div>
    </SettingRow>
  </div>
</div>
