import { describe, expect, it, vi } from "vite-plus/test";

const actions = vi.hoisted(() => ({
  applyModePreset: vi.fn(),
  clearAiProviderApiKeyAction: vi.fn(),
  clearWasmNmtCachesAction: vi.fn(),
  initializeWasmNmtProvider: vi.fn(),
  initializeWebLlmProvider: vi.fn(),
  refreshAiCatalogAction: vi.fn(),
  refreshAiProviderHealthAction: vi.fn(),
  refreshOllamaModels: vi.fn(),
  removeAiCustomProviderAction: vi.fn(),
  resetAllSettingsAction: vi.fn(),
  resetCapabilityCacheAction: vi.fn(),
  resetProviderStatesAction: vi.fn(),
  resetRecipeCacheAction: vi.fn(),
  resetTranslationCacheAction: vi.fn(),
  retryWasmNmtProvider: vi.fn(),
  retryWebLlmProvider: vi.fn(),
  saveAiCatalogMaxAgeHoursValue: vi.fn(),
  saveAiCustomProviderValue: vi.fn(),
  saveAiDisabledProvidersValue: vi.fn(),
  saveAiEnabledProvidersValue: vi.fn(),
  saveAiProviderApiKeyValue: vi.fn(),
  saveAiProviderBaseUrlValue: vi.fn(),
  saveAiProviderDefaultModelValue: vi.fn(),
  saveAiProviderEnabledValue: vi.fn(),
  saveAiRetryCountValue: vi.fn(),
  saveAiSmallModelValue: vi.fn(),
  saveAiTimeoutValue: vi.fn(),
  saveAppStartBehavior: vi.fn(),
  saveAutoSwitchToDefaultLanguage: vi.fn(),
  saveCacheEnabledValue: vi.fn(),
  saveDebugValue: vi.fn(),
  saveDefaultLanguage: vi.fn(),
  saveDefaultPageBehaviorValue: vi.fn(),
  saveDetectionStrictnessValue: vi.fn(),
  saveDiagnosticsEnabledValue: vi.fn(),
  saveLlmRecipeAssistValue: vi.fn(),
  saveLocaleNormalizationStrategyValue: vi.fn(),
  saveMaxCacheEntriesValue: vi.fn(),
  saveMaxRecentLogsValue: vi.fn(),
  saveMinConfidenceValue: vi.fn(),
  saveNativeFirstEnabled: vi.fn(),
  saveOllamaAutoDetectValue: vi.fn(),
  saveOllamaHealthCheckIntervalValue: vi.fn(),
  savePerformanceTracingEnabledValue: vi.fn(),
  savePreferredWebllmModelValue: vi.fn(),
  saveRecipeCacheEnabledValue: vi.fn(),
  saveRecipeCacheTtlValue: vi.fn(),
  saveSelectedFallbackProviderConfigFieldValue: vi.fn(),
  saveSelectedFallbackProviderValue: vi.fn(),
  saveShowFloatingSwitcherValue: vi.fn(),
  saveSourceLanguageValue: vi.fn(),
  saveThemePreferenceValue: vi.fn(),
  saveTranslationCacheEnabledValue: vi.fn(),
  saveWasmNmtAutoInitializeValue: vi.fn(),
  saveWasmNmtEnabledValue: vi.fn(),
  saveWebllmAutoWarmupValue: vi.fn(),
  saveWebllmEnabledValue: vi.fn(),
  testOllamaConnection: vi.fn(),
  warmupWebLlmProvider: vi.fn(),
}));

vi.mock("../app-settings-actions", () => actions);

import { createSettingsActionHandlers } from "../settings-action-handlers";

describe("createSettingsActionHandlers", () => {
  it("returns the runAction promise so callers can await save completion", async () => {
    const savePromise = Promise.resolve({ settings: {} });
    const runActionPromise = Promise.resolve();
    actions.saveAiCustomProviderValue.mockReturnValue(savePromise);
    const runAction = vi.fn((_label, action) => {
      void action();
      return runActionPromise;
    });
    const handlers = createSettingsActionHandlers(runAction);

    const result = handlers.providers.onAiCustomProviderChange({
      providerId: "custom",
      label: "Custom",
      baseUrl: "https://api.example.test/v1",
    });

    expect(result).toBe(runActionPromise);
    await expect(result).resolves.toBeUndefined();
    expect(runAction).toHaveBeenCalledWith(
      "Custom provider custom",
      expect.any(Function),
      "custom saved.",
    );
  });
});
