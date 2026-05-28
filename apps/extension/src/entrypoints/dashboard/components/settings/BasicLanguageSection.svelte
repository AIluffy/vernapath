<script lang="ts">
  import LanguageSelector from "../controls/LanguageSelector.svelte";
  import SettingRow from "../SettingRow.svelte";
  import SettingSection from "../SettingSection.svelte";
  import type { BasicLanguageSettingsModel } from "../../lib/settings-page-model";

  interface Props {
    value: BasicLanguageSettingsModel;
    onDefaultLanguageChange: (value: string) => void | Promise<void>;
    onSourceLanguageChange: (value: string) => void | Promise<void>;
  }

  let { value, onDefaultLanguageChange, onSourceLanguageChange }: Props = $props();
</script>

<SettingSection
  title="Language"
  description="Set the language you want pages to use and how the original page language should be read."
>
  <div class="settings-list">
    <SettingRow
      title="Default target language"
      description="Pages and translations use this as your preferred reading language."
    >
      <LanguageSelector
        value={value.defaultTargetLanguage}
        options={value.targetLanguageOptions}
        placeholder="Choose a target language"
        triggerClass="w-full"
        onSelect={onDefaultLanguageChange}
      />
    </SettingRow>

    <SettingRow
      title="Source language"
      description="Auto detect works best for most pages. Choose a language only when pages are often misread."
    >
      <LanguageSelector
        value={value.sourceLanguage}
        options={value.sourceLanguageOptions}
        placeholder="Auto detect"
        triggerClass="w-full"
        onSelect={onSourceLanguageChange}
      />
    </SettingRow>
  </div>
</SettingSection>
