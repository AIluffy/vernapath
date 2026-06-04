<script lang="ts">
  import LanguageSelector from "../controls/LanguageSelector.svelte";
  import SettingRow from "../SettingRow.svelte";
  import SettingSection from "../SettingSection.svelte";
  import type { BasicLanguageSettingsModel } from "../../lib/settings-page-model";
  import {
    DEFAULT_DASHBOARD_TRANSLATOR,
    type DashboardTranslator,
  } from "../../lib/dashboard-i18n";

  interface Props {
    value: BasicLanguageSettingsModel;
    i18n?: DashboardTranslator;
    onDefaultLanguageChange: (value: string) => void | Promise<void>;
    onSourceLanguageChange: (value: string) => void | Promise<void>;
  }

  let {
    value,
    i18n = DEFAULT_DASHBOARD_TRANSLATOR,
    onDefaultLanguageChange,
    onSourceLanguageChange,
  }: Props = $props();
</script>

<SettingSection
  title={i18n.t("settings.basic.language.title")}
  description={i18n.t("settings.basic.language.description")}
>
  <SettingRow
    title={i18n.t("settings.basic.language.defaultTarget.title")}
    description={i18n.t("settings.basic.language.defaultTarget.description")}
  >
    {#snippet control()}
      <LanguageSelector
        value={value.defaultTargetLanguage}
        options={value.targetLanguageOptions}
        placeholder={i18n.t("settings.basic.language.targetPlaceholder")}
        searchPlaceholder={i18n.t("settings.select.language")}
        emptyLabel={i18n.t("settings.select.language.empty")}
        triggerClass="w-full"
        onSelect={onDefaultLanguageChange}
      />
    {/snippet}
  </SettingRow>

  <SettingRow
    title={i18n.t("settings.basic.language.source.title")}
    description={i18n.t("settings.basic.language.source.description")}
  >
    {#snippet control()}
      <LanguageSelector
        value={value.sourceLanguage}
        options={value.sourceLanguageOptions}
        placeholder={i18n.t("settings.basic.language.sourcePlaceholder")}
        searchPlaceholder={i18n.t("settings.select.language")}
        emptyLabel={i18n.t("settings.select.language.empty")}
        triggerClass="w-full"
        onSelect={onSourceLanguageChange}
      />
    {/snippet}
  </SettingRow>
</SettingSection>
