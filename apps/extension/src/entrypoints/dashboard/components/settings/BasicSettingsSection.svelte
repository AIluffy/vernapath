<script lang="ts">
  import BasicBehaviorSection from "./BasicBehaviorSection.svelte";
  import BasicLanguageSection from "./BasicLanguageSection.svelte";
  import BasicPrivacySection from "./BasicPrivacySection.svelte";
  import type { BasicSettingsModel } from "../../lib/settings-page-model";
  import type { DefaultPageBehavior } from "~/lib/domains/settings/store";
  import type { TranslationProviderId } from "~/lib/domains/translation/providers/base";
  import {
    DEFAULT_DASHBOARD_TRANSLATOR,
    type DashboardTranslator,
  } from "../../lib/dashboard-i18n";

  interface Props {
    value: BasicSettingsModel;
    i18n?: DashboardTranslator;
    onDefaultLanguageChange: (value: string) => void | Promise<void>;
    onSourceLanguageChange: (value: string) => void | Promise<void>;
    onShowPageLanguageButtonChange: (value: boolean) => void | Promise<void>;
    onDefaultPageBehaviorChange: (value: DefaultPageBehavior) => void | Promise<void>;
    onUseSiteLanguageWhenAvailableChange: (value: boolean) => void | Promise<void>;
    onTranslationEngineChange: (value: TranslationProviderId) => void | Promise<void>;
    onAskBeforeRemoteProvidersChange: (autoFallback: boolean) => void | Promise<void>;
    onOpenAdvancedEngineSettings: () => void | Promise<void>;
  }

  let {
    value,
    i18n = DEFAULT_DASHBOARD_TRANSLATOR,
    onDefaultLanguageChange,
    onSourceLanguageChange,
    onShowPageLanguageButtonChange,
    onDefaultPageBehaviorChange,
    onUseSiteLanguageWhenAvailableChange,
    onTranslationEngineChange,
    onAskBeforeRemoteProvidersChange,
    onOpenAdvancedEngineSettings,
  }: Props = $props();
</script>

<div class="basic-settings-section">
  <BasicLanguageSection
    value={value.language}
    {i18n}
    {onDefaultLanguageChange}
    {onSourceLanguageChange}
  />

  <BasicBehaviorSection
    value={value.behavior}
    {i18n}
    {onShowPageLanguageButtonChange}
    {onDefaultPageBehaviorChange}
    {onUseSiteLanguageWhenAvailableChange}
  />

  <BasicPrivacySection
    value={value.privacy}
    {i18n}
    {onTranslationEngineChange}
    {onAskBeforeRemoteProvidersChange}
    {onOpenAdvancedEngineSettings}
  />
</div>
