<script lang="ts">
  import LanguageSelector from "../controls/LanguageSelector.svelte";
  import SearchableSelect from "../controls/SearchableSelect.svelte";
  import SettingRow from "../SettingRow.svelte";
  import SettingsSectionHeader from "../SettingsSectionHeader.svelte";
  import ToggleSwitch from "../ToggleSwitch.svelte";
  import type { LanguageBehaviorModel } from "../../lib/settings-page-model";
  import type {
    DefaultPageBehavior,
    DetectionStrictness,
    LocaleNormalizationStrategy,
  } from "~/lib/platform/storage/settings";

  interface Props {
    value: LanguageBehaviorModel;
    onSourceLanguageChange: (value: string) => void | Promise<void>;
    onDefaultPageBehaviorChange: (value: DefaultPageBehavior) => void | Promise<void>;
    onDetectionStrictnessChange: (value: DetectionStrictness) => void | Promise<void>;
    onLocaleNormalizationChange: (value: LocaleNormalizationStrategy) => void | Promise<void>;
    onMinConfidenceChange: (value: number) => void | Promise<void>;
    onShowFloatingSwitcherChange: (value: boolean) => void | Promise<void>;
    onLlmAssistChange: (value: boolean) => void | Promise<void>;
  }

  let {
    value,
    onSourceLanguageChange,
    onDefaultPageBehaviorChange,
    onDetectionStrictnessChange,
    onLocaleNormalizationChange,
    onMinConfidenceChange,
    onShowFloatingSwitcherChange,
    onLlmAssistChange,
  }: Props = $props();
</script>

<div class="settings-group">
  <SettingsSectionHeader
    title="Resolver Inputs"
    description="Control language inference, page switching policy, and how locale matching should be normalized."
  />

  <div class="settings-list">
    <SettingRow
      label="Source language"
      hint="Use auto detect by default or lock the resolver to a specific source language."
    >
      <LanguageSelector
        value={value.sourceLanguage}
        options={value.sourceLanguageOptions}
        placeholder="Choose a source language"
        triggerClass="w-full"
        onSelect={onSourceLanguageChange}
      />
    </SettingRow>

    <SettingRow
      label="Default page behavior"
      hint="How aggressively the extension should switch when a page supports language controls."
    >
      <SearchableSelect
        value={value.defaultPageBehavior}
        options={value.defaultPageBehaviorOptions}
        placeholder="Choose page behavior"
        searchPlaceholder="Search behaviors"
        triggerClass="w-full"
        onSelect={(nextValue) => onDefaultPageBehaviorChange(nextValue as DefaultPageBehavior)}
      />
    </SettingRow>

    <SettingRow
      label="Detection strictness"
      hint="How conservative the resolver should be before acting."
    >
      <SearchableSelect
        value={value.detectionStrictness}
        options={value.detectionOptions}
        placeholder="Choose detection strictness"
        searchPlaceholder="Search strictness modes"
        triggerClass="w-full"
        onSelect={(nextValue) => onDetectionStrictnessChange(nextValue as DetectionStrictness)}
      />
    </SettingRow>

    <SettingRow
      label="Locale normalization strategy"
      hint="How locale variants should be normalized before matching."
    >
      <SearchableSelect
        value={value.localeNormalizationStrategy}
        options={value.normalizationOptions}
        placeholder="Choose a normalization strategy"
        searchPlaceholder="Search normalization modes"
        triggerClass="w-full"
        onSelect={(nextValue) =>
          onLocaleNormalizationChange(nextValue as LocaleNormalizationStrategy)}
      />
    </SettingRow>

    <SettingRow
      label="Min confidence before skipping LLM"
      hint="Lower values make the resolver trust heuristics sooner."
    >
      <input
        class="settings-input"
        type="number"
        min="0"
        max="1"
        step="0.01"
        value={value.minConfidenceForSkippingLlm}
        onchange={(event) => onMinConfidenceChange(Number((event.currentTarget as HTMLInputElement).value))}
      />
    </SettingRow>
  </div>
</div>

<div class="settings-group">
  <SettingsSectionHeader
    title="On-page Assistance"
    description="Keep lightweight helpers visible when native site support or detection needs assistance."
  />

  <div class="settings-list">
    <SettingRow
      label="Show floating switcher"
      hint="Keep the on-page floating language switcher available when supported."
    >
      <div class="settings-toggle-cell">
        <ToggleSwitch checked={value.showFloatingSwitcher} onToggle={onShowFloatingSwitcherChange} />
      </div>
    </SettingRow>

    <SettingRow
      label="LLM-assisted detection"
      hint="Allow LLM assistance to supplement heuristic detection signals."
    >
      <div class="settings-toggle-cell">
        <ToggleSwitch checked={value.llmRecipeAssistEnabled} onToggle={onLlmAssistChange} />
      </div>
    </SettingRow>
  </div>
</div>
