<script lang="ts">
  import Plug from "@lucide/svelte/icons/plug";
  import SlidersHorizontal from "@lucide/svelte/icons/sliders-horizontal";
  import SearchableSelect from "../controls/SearchableSelect.svelte";
  import SettingRow from "../SettingRow.svelte";
  import SettingSection from "../SettingSection.svelte";
  import StatusBadge from "../StatusBadge.svelte";
  import ToggleSwitch from "../ToggleSwitch.svelte";
  import type {
    FallbackSettingsModel,
    LanguageBehaviorModel,
  } from "../../lib/settings-page-model";
  import type {
    DefaultPageBehavior,
    DetectionStrictness,
    LocaleNormalizationStrategy,
  } from "~/lib/domains/settings/store";

  interface Props {
    fallback: FallbackSettingsModel;
    language: LanguageBehaviorModel;
    onNativeFirstChange: (value: boolean) => void | Promise<void>;
    onDefaultPageBehaviorChange: (value: DefaultPageBehavior) => void | Promise<void>;
    onDetectionStrictnessChange: (value: DetectionStrictness) => void | Promise<void>;
    onLocaleNormalizationChange: (value: LocaleNormalizationStrategy) => void | Promise<void>;
    onMinConfidenceChange: (value: number) => void | Promise<void>;
    onLlmAssistChange: (value: boolean) => void | Promise<void>;
    onOpenEngines: () => void | Promise<void>;
  }

  let {
    fallback,
    language,
    onNativeFirstChange,
    onDefaultPageBehaviorChange,
    onDetectionStrictnessChange,
    onLocaleNormalizationChange,
    onMinConfidenceChange,
    onLlmAssistChange,
    onOpenEngines,
  }: Props = $props();
</script>

<SettingSection
  title="Language Route"
  description="Control how VernaPath decides between the site's own language path and a fallback translation engine."
>
  <div class="settings-list">
    <SettingRow
      title="Use site language when available"
      description="Resolve site language controls before using a translation engine."
    >
      <div class="settings-toggle-cell">
        <ToggleSwitch checked={fallback.nativeFirst} onToggle={onNativeFirstChange} />
      </div>
    </SettingRow>

    <SettingRow
      title="Active fallback"
      description="Only this provider runs when page language switching is not available."
    >
      <div class="active-engine-summary">
        <div class="active-engine-mark" aria-hidden="true">
          <Plug />
        </div>
        <div class="active-engine-copy">
          <span>Engine</span>
          <strong>{fallback.selectedProviderName}</strong>
          <small>Fallback translation provider</small>
        </div>
        <StatusBadge label="Active" tone="success" />
        <button class="settings-action-button active-engine-manage" type="button" onclick={onOpenEngines}>
          <SlidersHorizontal />
          Manage
        </button>
      </div>
    </SettingRow>

    <SettingRow
      title="Default page behavior"
      description="How aggressively the extension should switch when a page supports language controls."
    >
      <SearchableSelect
        value={language.defaultPageBehavior}
        options={language.defaultPageBehaviorOptions}
        placeholder="Choose page behavior"
        searchPlaceholder="Search behaviors"
        triggerClass="w-full"
        onSelect={(nextValue) => onDefaultPageBehaviorChange(nextValue as DefaultPageBehavior)}
      />
    </SettingRow>
  </div>
</SettingSection>

<SettingSection
  title="Detection"
  description="Tune the resolver only when pages are frequently misread or require stricter matching."
>
  <div class="settings-list">
    <SettingRow
      title="Detection strictness"
      description="How conservative the resolver should be before acting."
    >
      <SearchableSelect
        value={language.detectionStrictness}
        options={language.detectionOptions}
        placeholder="Choose detection strictness"
        searchPlaceholder="Search strictness modes"
        triggerClass="w-full"
        onSelect={(nextValue) => onDetectionStrictnessChange(nextValue as DetectionStrictness)}
      />
    </SettingRow>

    <SettingRow
      title="Locale normalization strategy"
      description="How locale variants should be normalized before matching."
    >
      <SearchableSelect
        value={language.localeNormalizationStrategy}
        options={language.normalizationOptions}
        placeholder="Choose a normalization strategy"
        searchPlaceholder="Search normalization modes"
        triggerClass="w-full"
        onSelect={(nextValue) =>
          onLocaleNormalizationChange(nextValue as LocaleNormalizationStrategy)}
      />
    </SettingRow>

    <SettingRow
      title="Minimum confidence before skipping LLM"
      description="Lower values make the resolver trust heuristics sooner."
    >
      <input
        class="settings-input"
        type="number"
        min="0"
        max="1"
        step="0.01"
        value={language.minConfidenceForSkippingLlm}
        onchange={(event) =>
          onMinConfidenceChange(Number((event.currentTarget as HTMLInputElement).value))}
      />
    </SettingRow>

    <SettingRow
      title="LLM-assisted detection"
      description="Allow LLM assistance to supplement heuristic detection signals."
    >
      <div class="settings-toggle-cell">
        <ToggleSwitch checked={language.llmRecipeAssistEnabled} onToggle={onLlmAssistChange} />
      </div>
    </SettingRow>
  </div>
</SettingSection>
