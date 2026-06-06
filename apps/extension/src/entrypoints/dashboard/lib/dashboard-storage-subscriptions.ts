import { STORAGE_ITEMS } from "~/lib/platform/storage/items";

type Unsubscribe = () => void;

export interface AppShellSettingsUpdate {
  defaultTargetLanguage?: string;
  themePreference?: string;
}

function combineUnsubscribes(unsubscribes: Unsubscribe[]): Unsubscribe {
  return () => {
    for (const unsubscribe of unsubscribes) {
      unsubscribe();
    }
  };
}

function isSettingsUpdate(value: unknown): value is AppShellSettingsUpdate {
  return Boolean(value && typeof value === "object");
}

export function getRuntimeStateFingerprint(value: unknown): string {
  if (!value || typeof value !== "object") {
    return "";
  }

  const state = value as {
    wasmNmtRuntimeState?: unknown;
    webllmCachedModels?: unknown;
    webllmRuntimeState?: unknown;
  };

  return JSON.stringify({
    wasmNmtRuntimeState: state.wasmNmtRuntimeState ?? null,
    webllmRuntimeState: state.webllmRuntimeState ?? null,
    webllmCachedModels: state.webllmCachedModels ?? null,
  });
}

export function subscribeAppShellSettings(
  onSettings: (settings: AppShellSettingsUpdate) => void,
): Unsubscribe {
  return STORAGE_ITEMS.settings.watch((newValue) => {
    if (isSettingsUpdate(newValue)) {
      onSettings(newValue);
    }
  });
}

export function subscribeSettingsSummaryInvalidations(onInvalidate: () => void): Unsubscribe {
  const unwatchSettings = STORAGE_ITEMS.settings.watch(() => onInvalidate());
  const unwatchAiCatalog = STORAGE_ITEMS.aiCatalog.watch(() => onInvalidate());
  const unwatchAiCredentials = STORAGE_ITEMS.aiCredentials.watch(() => onInvalidate());
  const unwatchAiHealth = STORAGE_ITEMS.aiHealth.watch(() => onInvalidate());
  const unwatchState = STORAGE_ITEMS.state.watch((newValue, oldValue) => {
    if (getRuntimeStateFingerprint(oldValue) !== getRuntimeStateFingerprint(newValue)) {
      onInvalidate();
    }
  });

  return combineUnsubscribes([
    unwatchSettings,
    unwatchAiCatalog,
    unwatchAiCredentials,
    unwatchAiHealth,
    unwatchState,
  ]);
}

export function subscribeDashboardSummaryInvalidations(onInvalidate: () => void): Unsubscribe {
  return STORAGE_ITEMS.settings.watch((newValue) => {
    if (newValue) {
      onInvalidate();
    }
  });
}
