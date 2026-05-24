<script lang="ts">
  import BasicBehaviorSection from "./BasicBehaviorSection.svelte";
  import BasicLanguageSection from "./BasicLanguageSection.svelte";
  import BasicPrivacySection from "./BasicPrivacySection.svelte";
  import type { BasicSettingsModel } from "../../lib/settings-page-model";
  import type { DefaultPageBehavior } from "~/lib/domains/settings/store";
  import type { TranslationProviderId } from "~/lib/domains/translation/providers/base";

  interface Props {
    value: BasicSettingsModel;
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
    {onDefaultLanguageChange}
    {onSourceLanguageChange}
  />

  <BasicBehaviorSection
    value={value.behavior}
    {onShowPageLanguageButtonChange}
    {onDefaultPageBehaviorChange}
    {onUseSiteLanguageWhenAvailableChange}
  />

  <BasicPrivacySection
    value={value.privacy}
    {onTranslationEngineChange}
    {onAskBeforeRemoteProvidersChange}
    {onOpenAdvancedEngineSettings}
  />
</div>
