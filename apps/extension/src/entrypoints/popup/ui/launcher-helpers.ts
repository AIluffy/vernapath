import type { StoredWasmNmtRuntimeState } from "~/lib/domains/translation/providers/wasm-nmt-runtime";
import {
  getFallbackProviderConfig,
  type FallbackTranslationSettings,
} from "~/lib/domains/translation/selection";
import {
  createWasmNmtRuntimeLoadModel,
  type WasmNmtRuntimeLoadModel,
} from "~/lib/support/observability/runtime-load-models";
import type { AppSettingsSnapshot } from "~/lib/support/app-settings-snapshot";
import { reportSuppressedError } from "~/lib/support/shared/errors";

export type FloatingWasmNmtModelLoad = WasmNmtRuntimeLoadModel;

function getFallbackTranslationSettings(
  settings:
    | Pick<AppSettingsSnapshot, "fallbackTranslation">
    | {
        fallbackTranslation: FallbackTranslationSettings;
      },
): FallbackTranslationSettings {
  return settings.fallbackTranslation;
}

export function createFloatingWasmNmtModelLoad(
  settings:
    | Pick<AppSettingsSnapshot, "fallbackTranslation">
    | {
        fallbackTranslation: FallbackTranslationSettings;
      },
  runtimeState: StoredWasmNmtRuntimeState | null,
  languagePair: { sourceLanguage?: string; targetLanguage: string },
): FloatingWasmNmtModelLoad | null {
  const fallbackTranslation = getFallbackTranslationSettings(settings);
  if (fallbackTranslation.selection.selectedProviderId !== "wasm-nmt") {
    return null;
  }

  return createWasmNmtRuntimeLoadModel({
    selectedProviderId: fallbackTranslation.selection.selectedProviderId,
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
    | Pick<AppSettingsSnapshot, "fallbackTranslation">
    | {
        fallbackTranslation: FallbackTranslationSettings;
      },
  modelLoad: FloatingWasmNmtModelLoad | null,
): boolean {
  const fallbackTranslation = getFallbackTranslationSettings(settings);
  const providerConfig = getFallbackProviderConfig(fallbackTranslation, "wasm-nmt");

  return (
    fallbackTranslation.selection.selectedProviderId === "wasm-nmt" &&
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
