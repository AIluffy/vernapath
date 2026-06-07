import type { StoredWasmNmtRuntimeState } from "~/lib/domains/translation/providers/wasm-nmt-runtime";
import {
  getTranslationProviderConfig,
  type TranslationProviderSettings,
} from "~/lib/domains/translation/selection";
import {
  createWasmNmtRuntimeLoadModel,
  type WasmNmtRuntimeLoadModel,
} from "~/lib/support/observability/runtime-load-models";
import type { AppSettingsSnapshot } from "~/lib/support/app-settings-snapshot";

export type FloatingWasmNmtModelLoad = WasmNmtRuntimeLoadModel;

function getTranslationProviderSettings(
  settings:
    | Pick<AppSettingsSnapshot, "translationProvider">
    | {
        translationProvider: TranslationProviderSettings;
      },
): TranslationProviderSettings {
  return settings.translationProvider;
}

export function createFloatingWasmNmtModelLoad(
  settings:
    | Pick<AppSettingsSnapshot, "translationProvider">
    | {
        translationProvider: TranslationProviderSettings;
      },
  runtimeState: StoredWasmNmtRuntimeState | null,
  languagePair: { sourceLanguage?: string; targetLanguage: string },
): FloatingWasmNmtModelLoad | null {
  const translationProvider = getTranslationProviderSettings(settings);
  if (translationProvider.selection.activeProviderId !== "wasm-nmt") {
    return null;
  }

  return createWasmNmtRuntimeLoadModel({
    activeProviderId: translationProvider.selection.activeProviderId,
    runtimeState,
    ...languagePair,
    initializeActionLabels: {
      cached: "Load pair",
      missing: "Download pair",
    },
  });
}

export function shouldAutoLoadFloatingWasmNmtModel(
  settings:
    | Pick<AppSettingsSnapshot, "translationProvider">
    | {
        translationProvider: TranslationProviderSettings;
      },
  modelLoad: FloatingWasmNmtModelLoad | null,
): boolean {
  const translationProvider = getTranslationProviderSettings(settings);
  const providerConfig = getTranslationProviderConfig(translationProvider, "wasm-nmt");

  return (
    translationProvider.selection.activeProviderId === "wasm-nmt" &&
    providerConfig.loadPolicy === "on-select" &&
    modelLoad?.action === "initialize" &&
    !modelLoad.busy &&
    !modelLoad.ready
  );
}
