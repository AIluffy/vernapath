import { describe, expect, it, vi } from "vite-plus/test";

vi.mock("~/app.config", () => ({
  default: {
    defaultSourceLanguage: "auto",
    defaultTargetLanguage: "zh-CN",
  },
}));

import { DEFAULT_AI_SETTINGS } from "~/lib/domains/ai/settings-store";
import {
  DEFAULT_SYSTEM_TUNING,
  DEFAULT_USER_SETTINGS,
  getSystemTuningSlice,
  getUserSettingsSlice,
} from "~/lib/domains/settings";
import {
  DEFAULT_TRANSLATION_SETTINGS,
  normalizeTranslationSettings,
} from "~/lib/domains/translation/settings-store";
import { getTranslationProviderConfig } from "~/lib/domains/translation/selection";
import { resolveRuntimePolicy } from "../runtime-policy";

describe("runtime policy", () => {
  it("maps defaults into grouped runtime policy", () => {
    const settings = {
      ...DEFAULT_USER_SETTINGS,
      ...DEFAULT_SYSTEM_TUNING,
      ...DEFAULT_TRANSLATION_SETTINGS,
      ai: DEFAULT_AI_SETTINGS,
    };

    const policy = resolveRuntimePolicy(settings);

    expect(policy.user.defaultTargetLanguage).toBe("zh-CN");
    expect(policy.nativeLanguage.nativeFirst).toBe(true);
    expect(policy.translation.activeProviderId).toBe("wasm-nmt");
    expect(policy.providerRuntime.ollama.baseUrl).toBe(
      getTranslationProviderConfig(DEFAULT_TRANSLATION_SETTINGS.translationProvider, "ollama")
        .baseUrl,
    );
    expect(policy.diagnostics.cacheEnabled).toBe(true);
  });

  it("keeps layer slices stable when recomposed", () => {
    const translationSettings = normalizeTranslationSettings({
      translationProvider: {
        ...DEFAULT_TRANSLATION_SETTINGS.translationProvider,
        providerConfigs: {
          ...DEFAULT_TRANSLATION_SETTINGS.translationProvider.providerConfigs,
          webllm: {
            enabled: true,
            transport: "browser-direct",
            model: "custom-webllm",
            loadPolicy: "eager",
          },
        },
      },
    });

    const recomposed = {
      ...getUserSettingsSlice({
        ...DEFAULT_USER_SETTINGS,
        ...DEFAULT_SYSTEM_TUNING,
      }),
      ...getSystemTuningSlice({
        ...DEFAULT_USER_SETTINGS,
        ...DEFAULT_SYSTEM_TUNING,
      }),
      ...translationSettings,
      ai: DEFAULT_AI_SETTINGS,
    };

    expect(recomposed).not.toHaveProperty("preferredWebllmModel");
    expect(recomposed).not.toHaveProperty("webllmAutoWarmup");
    expect(getTranslationProviderConfig(recomposed.translationProvider, "webllm").model).toBe(
      "custom-webllm",
    );
    expect(getTranslationProviderConfig(recomposed.translationProvider, "webllm").loadPolicy).toBe(
      "eager",
    );
    expect(recomposed.recipeCacheEnabled).toBe(DEFAULT_SYSTEM_TUNING.recipeCacheEnabled);
  });

  it("preserves critical fallback behavior fields after normalization", () => {
    const settings = normalizeTranslationSettings({
      translationProvider: {
        ...DEFAULT_TRANSLATION_SETTINGS.translationProvider,
        selection: {
          activeProviderId: "webllm",
          selectedModel: "custom-webllm",
        },
        providerConfigs: {
          ...DEFAULT_TRANSLATION_SETTINGS.translationProvider.providerConfigs,
          webllm: {
            enabled: false,
            transport: "browser-direct",
            model: "custom-webllm",
            loadPolicy: "eager",
          },
        },
      },
    });

    expect(settings).not.toHaveProperty("webllmEnabled");
    expect(settings).not.toHaveProperty("webllmAutoWarmup");
    expect(settings).not.toHaveProperty("preferredWebllmModel");
    expect(getTranslationProviderConfig(settings.translationProvider, "webllm")).toEqual(
      expect.objectContaining({
        enabled: false,
        model: "custom-webllm",
        loadPolicy: "eager",
      }),
    );
  });
});
