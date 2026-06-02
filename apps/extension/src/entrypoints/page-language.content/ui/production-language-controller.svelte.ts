import type { ResolvedLanguageEntry, SiteLanguageCapability } from "~/lib/domains/language/types";
import { subscribeLanguageStatus } from "~/lib/platform/messaging/content-handlers";
import { requestLanguageSwitch, requestOpenDashboard } from "~/lib/platform/messaging/rpc";
import { STORAGE_KEYS } from "~/lib/platform/storage/keys";
import { getStoredWasmNmtRuntimeState } from "~/lib/platform/storage/state";
import {
  getAppSettingsSnapshot,
  type AppSettingsSnapshot,
} from "~/lib/support/app-settings-snapshot";
import type { TranslationProgress } from "~/lib/domains/translation/types";
import { reportSuppressedError } from "~/lib/support/shared/errors";
import {
  createProductionLanguageActionModel,
  createProductionLanguageToastModel,
} from "./production-language-action-model";
import {
  createWasmNmtAutoLoadRequest,
  requestWasmNmtProviderInitialize,
} from "./wasm-nmt-auto-load";

interface ProductionLanguageControllerInput {
  capability: SiteLanguageCapability;
  entries: ResolvedLanguageEntry[];
  defaultTargetLanguage?: string;
}

function getInitialTargetLanguage(input: ProductionLanguageControllerInput): string {
  return input.defaultTargetLanguage?.trim() || "";
}

export function createProductionLanguageController(
  getInput: () => ProductionLanguageControllerInput,
) {
  const input = getInput();
  let currentCapability = $state<SiteLanguageCapability>(input.capability);
  let currentEntries = $state<ResolvedLanguageEntry[]>([...input.entries]);
  let currentSettings = $state<AppSettingsSnapshot | null>(null);
  let targetLanguage = $state(getInitialTargetLanguage(input));
  let operationStatus = $state<
    "checking" | "idle" | "switching" | "success" | "fallback" | "failed"
  >("checking");
  let operationInFlight = $state(false);
  let statusDetail = $state("");
  let translationProgress = $state<TranslationProgress | null>(null);
  let isSheetOpen = $state(false);
  let isOpeningSettings = $state(false);
  let wasmNmtAutoLoadInFlight = false;

  const model = $derived(
    createProductionLanguageActionModel({
      capability: currentCapability,
      entries: currentEntries,
      fallbackTranslation: currentSettings?.fallbackTranslation,
      operationInFlight,
      operationStatus,
      statusDetail,
      targetLanguage,
      translationProgress,
    }),
  );
  const toastModel = $derived(createProductionLanguageToastModel(model));
  const entryLabel = $derived.by(() => {
    if (model.state === "checking") {
      return "Checking...";
    }

    if (model.targetLanguageLabel === "Chinese") {
      return "中文";
    }

    return model.state === "setup-required" ? "Translate" : model.targetLanguageLabel;
  });

  function syncSettings(settings: AppSettingsSnapshot): void {
    currentSettings = settings;
    targetLanguage = settings.defaultTargetLanguage;
    if (operationStatus === "checking") {
      operationStatus = "idle";
    }
    void maybeAutoLoadWasmNmtModel(settings);
  }

  async function maybeAutoLoadWasmNmtModel(settings: AppSettingsSnapshot): Promise<void> {
    if (wasmNmtAutoLoadInFlight || !targetLanguage.trim()) {
      return;
    }

    wasmNmtAutoLoadInFlight = true;
    try {
      const runtimeState = await getStoredWasmNmtRuntimeState();
      const modelLoad = createWasmNmtAutoLoadRequest(settings, runtimeState, {
        sourceLanguage: currentCapability.pageLang,
        targetLanguage,
      });
      if (!modelLoad) {
        return;
      }

      await requestWasmNmtProviderInitialize(modelLoad);
    } catch (error: unknown) {
      reportSuppressedError(
        "production-language-controller",
        "Failed to auto-load the selected WASM NMT pair.",
        error,
      );
    } finally {
      wasmNmtAutoLoadInFlight = false;
    }
  }

  function handleStatus(
    payload: Parameters<typeof subscribeLanguageStatus>[0] extends (payload: infer T) => void
      ? T
      : never,
  ): void {
    operationStatus = payload.status;
    targetLanguage = payload.targetLanguage ?? targetLanguage;
    statusDetail = payload.detail ?? "";
    translationProgress = payload.translationProgress ?? null;

    if (payload.status === "failed") {
      operationInFlight = false;
      isSheetOpen = true;
    }
  }

  async function openSettings(): Promise<void> {
    if (isOpeningSettings) {
      return;
    }

    isOpeningSettings = true;
    try {
      await requestOpenDashboard("settings");
      isSheetOpen = false;
    } catch (error: unknown) {
      operationStatus = "failed";
      statusDetail =
        error instanceof Error ? error.message : "Unable to open settings for translation setup.";
    } finally {
      isOpeningSettings = false;
    }
  }

  async function handlePrimaryAction(): Promise<void> {
    if (model.state === "setup-required") {
      await openSettings();
      return;
    }

    if (!model.canRunPrimaryAction || !targetLanguage || operationInFlight) {
      return;
    }

    operationInFlight = true;
    operationStatus = "switching";
    statusDetail = "";
    translationProgress = null;

    try {
      const result = await requestLanguageSwitch(targetLanguage);
      currentCapability = result.capability;
      currentEntries = result.entries;
      operationStatus = result.status;
      targetLanguage = result.targetLanguage;
      statusDetail = "";
      translationProgress = null;

      if (result.status === "success" || result.status === "fallback") {
        isSheetOpen = false;
      }
    } catch (error: unknown) {
      operationStatus = "failed";
      statusDetail =
        error instanceof Error
          ? error.message
          : "Unable to switch this page to the selected language.";
      isSheetOpen = true;
    } finally {
      operationInFlight = false;
    }
  }

  async function handleSecondaryAction(): Promise<void> {
    if (model.state === "failed") {
      await openSettings();
      return;
    }

    isSheetOpen = false;
  }

  function handleEntryToggle(): void {
    isSheetOpen = !isSheetOpen;
  }

  function handleSheetClose(): void {
    isSheetOpen = false;
  }

  function mount() {
    const unsubscribeStatus = subscribeLanguageStatus(handleStatus);

    void getAppSettingsSnapshot().then(syncSettings);

    const handleStorageChange = (
      changes: Record<string, { newValue?: unknown }>,
      areaName: string,
    ) => {
      if (areaName !== "local" || !(STORAGE_KEYS.settings in changes)) {
        return;
      }

      if (changes[STORAGE_KEYS.settings]?.newValue) {
        void getAppSettingsSnapshot().then(syncSettings);
      }
    };

    browser.storage.onChanged.addListener(handleStorageChange);

    return () => {
      unsubscribeStatus();
      browser.storage.onChanged.removeListener(handleStorageChange);
    };
  }

  return {
    get entryLabel() {
      return entryLabel;
    },
    get isBusy() {
      return operationInFlight || isOpeningSettings;
    },
    get isSheetOpen() {
      return isSheetOpen;
    },
    get model() {
      return model;
    },
    get toastModel() {
      return toastModel;
    },
    handleEntryToggle,
    handlePrimaryAction,
    handleSecondaryAction,
    handleSheetClose,
    mount,
  };
}

export type ProductionLanguageController = ReturnType<typeof createProductionLanguageController>;
