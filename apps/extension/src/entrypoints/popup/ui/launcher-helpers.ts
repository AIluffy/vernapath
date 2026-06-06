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
import { reportSuppressedError } from "~/lib/support/shared/errors";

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

export function formatRuntimeLabel(value?: string): string {
  if (!value) {
    return "Unknown";
  }

  return value
    .replace(/\+/g, " + ")
    .replace(/-/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

export function formatProviderName(providerId?: string): string {
  if (!providerId) {
    return "Not selected";
  }

  return providerId.replace(/-/g, " ").replace(/\b\w/g, (character) => character.toUpperCase());
}

export function formatTime(value?: string): string {
  if (!value) {
    return "Not recorded";
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

export function formatPayload(payload?: Record<string, unknown>): string {
  if (!payload) {
    return "";
  }

  try {
    return JSON.stringify(payload, null, 2);
  } catch (error: unknown) {
    reportSuppressedError("launcher-helpers", "Failed to format page language payload.", error);
    return "";
  }
}
