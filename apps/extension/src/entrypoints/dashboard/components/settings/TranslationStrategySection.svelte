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
  import {
    DEFAULT_DASHBOARD_TRANSLATOR,
    type DashboardTranslator,
  } from "../../lib/dashboard-i18n";

  interface Props {
    fallback: FallbackSettingsModel;
    language: LanguageBehaviorModel;
    i18n?: DashboardTranslator;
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
    i18n = DEFAULT_DASHBOARD_TRANSLATOR,
    onNativeFirstChange,
    onDefaultPageBehaviorChange,
    onDetectionStrictnessChange,
    onLocaleNormalizationChange,
    onMinConfidenceChange,
    onLlmAssistChange,
    onOpenEngines,
  }: Props = $props();

  function getToggleAriaLabel(checked: boolean): string {
    return i18n.t(checked ? "settings.toggle.disable" : "settings.toggle.enable");
  }
</script>

<SettingSection
  title={i18n.t("settings.strategy.route.title")}
  description={i18n.t("settings.strategy.route.description")}
>
  <SettingRow
    title={i18n.t("settings.strategy.nativeFirst.title")}
    description={i18n.t("settings.strategy.nativeFirst.description")}
  >
    {#snippet control()}
      <div class="settings-toggle-cell">
        <ToggleSwitch
          checked={fallback.nativeFirst}
          ariaLabel={getToggleAriaLabel(fallback.nativeFirst)}
          onToggle={onNativeFirstChange}
        />
      </div>
    {/snippet}
  </SettingRow>

  <SettingRow
    title={i18n.t("settings.strategy.defaultBehavior.title")}
    description={i18n.t("settings.strategy.defaultBehavior.description")}
  >
    {#snippet control()}
      <SearchableSelect
        value={language.defaultPageBehavior}
        options={language.defaultPageBehaviorOptions}
        placeholder={i18n.t("settings.select.pageBehavior.placeholder")}
        searchPlaceholder={i18n.t("settings.select.pageBehavior.search")}
        emptyLabel={i18n.t("settings.select.empty")}
        triggerClass="w-full"
        onSelect={(nextValue) => onDefaultPageBehaviorChange(nextValue as DefaultPageBehavior)}
      />
    {/snippet}
  </SettingRow>
</SettingSection>

<SettingSection
  title={i18n.t("settings.strategy.backup.title")}
  description={i18n.t("settings.strategy.backup.description")}
>
  <SettingRow
    title={i18n.t("settings.strategy.activeFallback.title")}
    description={i18n.t("settings.strategy.activeFallback.description")}
  >
    {#snippet control()}
      <div class="active-engine-summary">
        <div class="active-engine-mark" aria-hidden="true">
          <Plug />
        </div>
        <div class="active-engine-copy">
          <span>{i18n.t("settings.strategy.activeFallback.engine")}</span>
          <strong>{fallback.selectedProviderName}</strong>
          <small>{i18n.t("settings.strategy.activeFallback.detail")}</small>
        </div>
        <StatusBadge label={i18n.t("settings.strategy.activeFallback.active")} tone="success" />
        <button
          class="settings-action-button settings-action-button--secondary active-engine-manage"
          type="button"
          onclick={onOpenEngines}
        >
          <SlidersHorizontal />
          {i18n.t("settings.strategy.activeFallback.manage")}
        </button>
      </div>
    {/snippet}
  </SettingRow>
</SettingSection>

<SettingSection
  title={i18n.t("settings.strategy.detection.title")}
  description={i18n.t("settings.strategy.detection.description")}
  collapsible
  defaultCollapsed
>
  <SettingRow
    title={i18n.t("settings.strategy.detectionStrictness.title")}
    description={i18n.t("settings.strategy.detectionStrictness.description")}
  >
    {#snippet control()}
      <SearchableSelect
        value={language.detectionStrictness}
        options={language.detectionOptions}
        placeholder={i18n.t("settings.select.strictness.placeholder")}
        searchPlaceholder={i18n.t("settings.select.strictness.search")}
        emptyLabel={i18n.t("settings.select.empty")}
        triggerClass="w-full"
        onSelect={(nextValue) => onDetectionStrictnessChange(nextValue as DetectionStrictness)}
      />
    {/snippet}
  </SettingRow>

  <SettingRow
    title={i18n.t("settings.strategy.normalization.title")}
    description={i18n.t("settings.strategy.normalization.description")}
  >
    {#snippet control()}
      <SearchableSelect
        value={language.localeNormalizationStrategy}
        options={language.normalizationOptions}
        placeholder={i18n.t("settings.select.normalization.placeholder")}
        searchPlaceholder={i18n.t("settings.select.normalization.search")}
        emptyLabel={i18n.t("settings.select.empty")}
        triggerClass="w-full"
        onSelect={(nextValue) =>
          onLocaleNormalizationChange(nextValue as LocaleNormalizationStrategy)}
      />
    {/snippet}
  </SettingRow>

  <SettingRow
    title={i18n.t("settings.strategy.minConfidence.title")}
    description={i18n.t("settings.strategy.minConfidence.description")}
  >
    {#snippet control()}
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
    {/snippet}
  </SettingRow>

  <SettingRow
    title={i18n.t("settings.strategy.llmAssist.title")}
    description={i18n.t("settings.strategy.llmAssist.description")}
  >
    {#snippet control()}
      <div class="settings-toggle-cell">
        <ToggleSwitch
          checked={language.llmRecipeAssistEnabled}
          ariaLabel={getToggleAriaLabel(language.llmRecipeAssistEnabled)}
          onToggle={onLlmAssistChange}
        />
      </div>
    {/snippet}
  </SettingRow>
</SettingSection>
