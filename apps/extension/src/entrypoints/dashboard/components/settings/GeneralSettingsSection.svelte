<script lang="ts">
  import LanguageSelector from "../controls/LanguageSelector.svelte";
  import SearchableSelect from "../controls/SearchableSelect.svelte";
  import SettingRow from "../SettingRow.svelte";
  import SettingsSectionHeader from "../SettingsSectionHeader.svelte";
  import ToggleSwitch from "../ToggleSwitch.svelte";
  import type { GeneralSettingsModel } from "../../lib/settings-page-model";
  import type { DefaultMode, StartupMode, ThemePreference } from "~/lib/platform/storage/settings";

  interface Props {
    value: GeneralSettingsModel;
    onDefaultLanguageChange: (value: string) => void | Promise<void>;
    onThemeChange: (value: ThemePreference) => void | Promise<void>;
    onDefaultModeChange: (value: DefaultMode) => void | Promise<void>;
    onStartupModeChange: (value: StartupMode) => void | Promise<void>;
    onNativeFirstChange: (value: boolean) => void | Promise<void>;
    onAutoSwitchChange: (value: boolean) => void | Promise<void>;
  }

  let {
    value,
    onDefaultLanguageChange,
    onThemeChange,
    onDefaultModeChange,
    onStartupModeChange,
    onNativeFirstChange,
    onAutoSwitchChange,
  }: Props = $props();
</script>

<div class="settings-group">
  <SettingsSectionHeader
    title="Workspace Defaults"
    description="Set the default browsing posture, theme behavior, and startup policy without leaving the editor."
  />

  <div class="settings-list">
    <SettingRow
      label="Default language"
      hint="Stored as the preferred target language for page switching and translation goals."
    >
      <LanguageSelector
        value={value.defaultTargetLanguage}
        options={value.languageOptions}
        placeholder="Choose a target language"
        triggerClass="w-full"
        onSelect={onDefaultLanguageChange}
      />
    </SettingRow>

    <SettingRow
      label="Theme"
      hint="Controls the dashboard shell appearance for this extension workspace."
    >
      <SearchableSelect
        value={value.themePreference}
        options={value.themeOptions}
        placeholder="Choose a theme"
        searchPlaceholder="Search themes"
        triggerClass="w-full"
        onSelect={(nextValue) => onThemeChange(nextValue as ThemePreference)}
      />
    </SettingRow>

    <SettingRow
      label="Default mode"
      hint="Applies a recommended preset for runtime quality, provider behavior, and automation defaults."
    >
      <SearchableSelect
        value={value.defaultMode}
        options={value.modePresetOptions}
        placeholder="Choose a mode preset"
        searchPlaceholder="Search presets"
        triggerClass="w-full"
        onSelect={(nextValue) => onDefaultModeChange(nextValue as DefaultMode)}
      />
    </SettingRow>

    <SettingRow
      label="App start behavior"
      hint="Maps directly to the runtime startup policy used when the extension initializes."
    >
      <SearchableSelect
        value={value.startupMode}
        options={value.startupBehaviorOptions}
        placeholder="Choose a startup behavior"
        searchPlaceholder="Search startup behaviors"
        triggerClass="w-full"
        onSelect={(nextValue) => onStartupModeChange(nextValue as StartupMode)}
      />
    </SettingRow>
  </div>
</div>

<div class="settings-group">
  <SettingsSectionHeader
    title="Behavior Flags"
    description="These switches control whether the extension prefers native site controls and how aggressively it moves pages toward your defaults."
  />

  <div class="settings-list">
    <SettingRow
      label="Native First"
      hint="Prefer site-native language controls before any translation fallback path."
    >
      <div class="settings-toggle-cell">
        <ToggleSwitch checked={value.nativeFirst} onToggle={onNativeFirstChange} />
      </div>
    </SettingRow>

    <SettingRow
      label="Auto switch to default language"
      hint="Move a supported site toward your preferred language automatically when possible."
    >
      <div class="settings-toggle-cell">
        <ToggleSwitch checked={value.autoSwitchToDefaultLanguage} onToggle={onAutoSwitchChange} />
      </div>
    </SettingRow>
  </div>
</div>
