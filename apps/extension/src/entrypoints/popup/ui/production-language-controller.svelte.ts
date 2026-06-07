import type { ResolvedLanguageEntry, SiteLanguageCapability } from "~/lib/domains/language/types";
import { COMMON_LANGUAGE_OPTIONS } from "~/lib/domains/language/common-language-options";
import {
  areLocalesEquivalent,
  getLocaleNativeLabel,
} from "~/lib/domains/language/normalization/locale-matcher";
import { normalizeLocaleCode } from "~/lib/domains/language/normalization/locale-normalizer";
import type { LanguageStatusMessage } from "~/lib/platform/messaging/protocol";
import { requestLanguageSwitch, requestOpenDashboard } from "~/lib/platform/messaging/rpc";
import { STORAGE_ITEMS } from "~/lib/platform/storage/items";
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
  getProductionTargetLanguageLabel,
  type ProductionLanguageToastModel,
} from "./production-language-action-model";
import {
  getProductionLanguageErrorDetail,
  getWasmNmtLanguagePackageLoadingMessage,
} from "./production-language-i18n";
import {
  createWasmNmtAutoLoadRequest,
  requestWasmNmtProviderInitialize,
} from "./wasm-nmt-auto-load";
import { subscribeActiveTabLanguageStatus } from "../lib/language-status";

interface ProductionLanguageControllerInput {
  capability: SiteLanguageCapability;
  entries: ResolvedLanguageEntry[];
  defaultTargetLanguage?: string;
}

export interface ProductionLanguageOption {
  code: string;
  label: string;
  mode: ResolvedLanguageEntry["mode"];
  active: boolean;
  available: boolean;
  selected: boolean;
  busy?: boolean;
  current?: boolean;
  errorDetail?: string;
  failed?: boolean;
  progressPercent?: number;
  statusLabel?: string;
}

interface WasmNmtLanguagePackageLoadState {
  progressPercent?: number;
  targetLanguage: string;
}

function getInitialTargetLanguage(input: ProductionLanguageControllerInput): string {
  return getCurrentPageLanguage(input).trim() || input.defaultTargetLanguage?.trim() || "";
}

function clampPercent(value: number): number {
  return Math.min(100, Math.max(0, Math.round(value)));
}

function getLanguageOptionKey(code: string): string {
  return (normalizeLocaleCode(code) ?? code.trim()).toLowerCase();
}

function isSameLanguageOption(left: string, right: string): boolean {
  return getLanguageOptionKey(left) === getLanguageOptionKey(right);
}

function hasLanguageOption(
  options: readonly Pick<ProductionLanguageOption, "code">[],
  code: string,
): boolean {
  const key = getLanguageOptionKey(code);
  return options.some((option) => getLanguageOptionKey(option.code) === key);
}

function hasEquivalentLanguageOption(
  options: readonly Pick<ProductionLanguageOption, "code">[],
  code: string,
): boolean {
  return options.some((option) => areLocalesEquivalent(option.code, code));
}

function matchesLanguageOption(
  optionCode: string,
  language: string,
  hasExactLanguage: boolean,
): boolean {
  return (
    isSameLanguageOption(optionCode, language) ||
    (!hasExactLanguage && areLocalesEquivalent(optionCode, language))
  );
}

function getCurrentPageLanguage(input: ProductionLanguageControllerInput): string {
  const pageLanguage = input.capability.pageLang?.trim();
  if (pageLanguage) {
    return pageLanguage;
  }

  return input.entries.find((entry) => entry.active)?.code ?? "";
}

function createDisplayLanguageOption(code: string): ProductionLanguageOption {
  return {
    code,
    label: getLocaleNativeLabel(code),
    mode: "native",
    active: true,
    available: true,
    selected: false,
  };
}

function createTranslationLanguageOption(code: string): ProductionLanguageOption {
  return {
    code,
    label: getLocaleNativeLabel(code),
    mode: "translation",
    active: false,
    available: true,
    selected: false,
  };
}

function getCommonLanguageRank(code: string): number {
  const exactIndex = COMMON_LANGUAGE_OPTIONS.findIndex((option) =>
    isSameLanguageOption(option.code, code),
  );
  if (exactIndex >= 0) {
    return exactIndex;
  }

  const equivalentIndex = COMMON_LANGUAGE_OPTIONS.findIndex((option) =>
    areLocalesEquivalent(option.code, code),
  );
  return equivalentIndex >= 0 ? equivalentIndex : COMMON_LANGUAGE_OPTIONS.length;
}

function matchesPinnedLanguage(optionCode: string, pinnedLanguage: string): boolean {
  return Boolean(pinnedLanguage.trim() && areLocalesEquivalent(optionCode, pinnedLanguage));
}

function sortProductionLanguageOptions(
  options: ProductionLanguageOption[],
  state: {
    defaultTargetLanguage: string;
    sourcePageLanguage: string;
  },
): ProductionLanguageOption[] {
  const sourceLanguage = state.sourcePageLanguage.trim();
  const defaultTargetLanguage = state.defaultTargetLanguage.trim();

  return [...options].sort((left, right) => {
    const leftSource = matchesPinnedLanguage(left.code, sourceLanguage);
    const rightSource = matchesPinnedLanguage(right.code, sourceLanguage);
    if (leftSource !== rightSource) {
      return leftSource ? -1 : 1;
    }

    const leftDefault = !leftSource && matchesPinnedLanguage(left.code, defaultTargetLanguage);
    const rightDefault = !rightSource && matchesPinnedLanguage(right.code, defaultTargetLanguage);
    if (leftDefault !== rightDefault) {
      return leftDefault ? -1 : 1;
    }

    return getCommonLanguageRank(left.code) - getCommonLanguageRank(right.code);
  });
}

function applyLanguageOptionState(
  options: ProductionLanguageOption[],
  state: {
    defaultTargetLanguage: string;
    displayLanguage: string;
    operationInFlight: boolean;
    operationStatus: "checking" | "idle" | "switching" | "success" | "fallback" | "failed";
    targetLanguage: string;
    translationProgress: TranslationProgress | null;
  },
): ProductionLanguageOption[] {
  const progressPercent =
    typeof state.translationProgress?.percentage === "number"
      ? clampPercent(state.translationProgress.percentage)
      : undefined;
  const targetBusy =
    state.operationInFlight ||
    state.operationStatus === "switching" ||
    Boolean(state.translationProgress);
  const hasExactTargetLanguage = Boolean(
    state.targetLanguage &&
    options.some((option) => isSameLanguageOption(option.code, state.targetLanguage)),
  );
  const hasExactDisplayLanguage = Boolean(
    state.displayLanguage &&
    options.some((option) => isSameLanguageOption(option.code, state.displayLanguage)),
  );
  return options.map((option) => {
    const current = Boolean(
      state.displayLanguage &&
      matchesLanguageOption(option.code, state.displayLanguage, hasExactDisplayLanguage),
    );
    const matchesTarget = Boolean(
      state.targetLanguage &&
      matchesLanguageOption(option.code, state.targetLanguage, hasExactTargetLanguage),
    );
    const failed = matchesTarget && state.operationStatus === "failed";
    const busy = matchesTarget && targetBusy;
    const showBusyStatus = busy;
    const progressPercentForOption = matchesTarget && showBusyStatus ? progressPercent : undefined;

    return {
      ...option,
      active: option.active || current,
      busy,
      current,
      errorDetail: failed ? getProductionLanguageErrorDetail(option.code) : undefined,
      failed,
      progressPercent: progressPercentForOption,
      selected: current,
      statusLabel: failed
        ? "Error"
        : showBusyStatus
          ? typeof progressPercentForOption === "number"
            ? `${progressPercentForOption}%`
            : "Loading"
          : undefined,
    };
  });
}

function isCompleteTranslationProgress(progress: TranslationProgress | undefined): boolean {
  return (
    progress?.state === "complete" ||
    (typeof progress?.percentage === "number" && progress.percentage >= 100)
  );
}

function createProductionLanguageOptions(
  entries: readonly ResolvedLanguageEntry[],
  state: {
    defaultTargetLanguage: string;
    displayLanguage: string;
    operationInFlight: boolean;
    operationStatus: "checking" | "idle" | "switching" | "success" | "fallback" | "failed";
    sourcePageLanguage: string;
    targetLanguage: string;
    translationProgress: TranslationProgress | null;
  },
): ProductionLanguageOption[] {
  const options: ProductionLanguageOption[] = [];

  for (const entry of entries) {
    if (entry.mode !== "native" || !entry.available) {
      continue;
    }

    if (hasLanguageOption(options, entry.code)) {
      continue;
    }

    options.push({
      code: entry.code,
      label: getLocaleNativeLabel(entry.code),
      mode: "native",
      active: entry.active,
      available: entry.available,
      selected: false,
    });
  }

  for (const option of COMMON_LANGUAGE_OPTIONS) {
    if (hasLanguageOption(options, option.code)) {
      continue;
    }

    options.push({
      code: option.code,
      label: getLocaleNativeLabel(option.code),
      mode: "translation",
      active: false,
      available: true,
      selected: false,
    });
  }

  if (
    state.sourcePageLanguage &&
    state.sourcePageLanguage.trim() &&
    !hasEquivalentLanguageOption(options, state.sourcePageLanguage)
  ) {
    options.push(createDisplayLanguageOption(state.sourcePageLanguage));
  }

  if (
    state.defaultTargetLanguage &&
    state.defaultTargetLanguage.trim() &&
    !hasEquivalentLanguageOption(options, state.defaultTargetLanguage)
  ) {
    options.push(createTranslationLanguageOption(state.defaultTargetLanguage));
  }

  if (
    state.displayLanguage &&
    state.displayLanguage.trim() &&
    !hasEquivalentLanguageOption(options, state.displayLanguage)
  ) {
    options.push(createDisplayLanguageOption(state.displayLanguage));
  }

  return applyLanguageOptionState(sortProductionLanguageOptions(options, state), state);
}

export function createProductionLanguageController(
  getInput: () => ProductionLanguageControllerInput,
) {
  const input = getInput();
  const initialTargetLanguage = getInitialTargetLanguage(input);
  const initialSourcePageLanguage = getCurrentPageLanguage(input);
  let currentCapability = $state<SiteLanguageCapability>(input.capability);
  let currentEntries = $state<ResolvedLanguageEntry[]>([...input.entries]);
  let currentSettings = $state<AppSettingsSnapshot | null>(null);
  let defaultTargetLanguage = $state(input.defaultTargetLanguage?.trim() ?? "");
  let targetLanguage = $state(initialTargetLanguage);
  let sourcePageLanguage = $state(initialSourcePageLanguage);
  let displayLanguage = $state(initialSourcePageLanguage);
  let operationStatus = $state<
    "checking" | "idle" | "switching" | "success" | "fallback" | "failed"
  >("checking");
  let operationInFlight = $state(false);
  let statusDetail = $state("");
  let translationProgress = $state<TranslationProgress | null>(null);
  let isMenuOpen = $state(false);
  let isSheetOpen = $state(false);
  let isOpeningSettings = $state(false);
  let wasmNmtLanguagePackageLoad = $state<WasmNmtLanguagePackageLoadState | null>(null);
  let wasmNmtAutoLoadPromise: Promise<void> | null = null;
  let wasmNmtAutoLoadKey = "";

  const model = $derived(
    createProductionLanguageActionModel({
      capability: currentCapability,
      entries: currentEntries,
      translationProvider: currentSettings?.translationProvider,
      operationInFlight,
      operationStatus,
      statusDetail,
      targetLanguage,
      translationProgress,
    }),
  );
  const entryLabel = $derived.by(() => {
    if (model.state === "checking") {
      return "Checking...";
    }

    if (model.targetLanguageLabel === "Chinese") {
      return "中文";
    }

    return model.state === "setup-required" ? "Translate" : model.targetLanguageLabel;
  });

  function syncInput(nextInput: ProductionLanguageControllerInput = getInput()): void {
    currentCapability = nextInput.capability;
    currentEntries = [...nextInput.entries];
    defaultTargetLanguage = nextInput.defaultTargetLanguage?.trim() ?? "";

    const nextSourcePageLanguage = getCurrentPageLanguage(nextInput);
    if (nextSourcePageLanguage) {
      sourcePageLanguage = nextSourcePageLanguage;
    }

    if (!targetLanguage.trim() || !displayLanguage.trim()) {
      targetLanguage = nextSourcePageLanguage || nextInput.defaultTargetLanguage?.trim() || "";
      displayLanguage = nextSourcePageLanguage || displayLanguage;
    }

    if (operationStatus === "checking" && targetLanguage.trim()) {
      operationStatus = "idle";
    }
  }

  function syncSettings(settings: AppSettingsSnapshot): void {
    currentSettings = settings;
    defaultTargetLanguage = settings.defaultTargetLanguage?.trim() || defaultTargetLanguage;
    if (operationStatus === "checking") {
      operationStatus = "idle";
    }
    void maybeAutoLoadWasmNmtModel(settings);
  }

  function getWasmNmtAutoLoadPairKey(sourceLanguage: string, targetLanguage: string): string {
    return `${getLanguageOptionKey(sourceLanguage)}->${getLanguageOptionKey(targetLanguage)}`;
  }

  function createWasmNmtLanguagePackageToastModel(): ProductionLanguageToastModel | null {
    if (!wasmNmtLanguagePackageLoad) {
      return null;
    }

    return {
      kind: "progress",
      message: getWasmNmtLanguagePackageLoadingMessage(wasmNmtLanguagePackageLoad.targetLanguage),
      progressPercent: wasmNmtLanguagePackageLoad.progressPercent,
    };
  }

  function createToastModel(): ProductionLanguageToastModel | null {
    return createWasmNmtLanguagePackageToastModel() ?? createProductionLanguageToastModel(model);
  }

  async function loadWasmNmtModelForPair(
    settings: AppSettingsSnapshot,
    selectedTargetLanguage: string,
  ): Promise<void> {
    const sourceLanguage = sourcePageLanguage || currentCapability.pageLang || "";
    const nextTargetLanguage = selectedTargetLanguage.trim();
    if (
      !nextTargetLanguage ||
      (sourceLanguage && areLocalesEquivalent(sourceLanguage, nextTargetLanguage))
    ) {
      return;
    }

    const pairKey = getWasmNmtAutoLoadPairKey(sourceLanguage, nextTargetLanguage);
    if (wasmNmtAutoLoadPromise) {
      if (wasmNmtAutoLoadKey === pairKey) {
        await wasmNmtAutoLoadPromise;
        return;
      }

      await wasmNmtAutoLoadPromise;
    }

    wasmNmtAutoLoadKey = pairKey;
    wasmNmtAutoLoadPromise = (async () => {
      const runtimeState = await getStoredWasmNmtRuntimeState();
      const modelLoad = createWasmNmtAutoLoadRequest(settings, runtimeState, {
        sourceLanguage,
        targetLanguage: nextTargetLanguage,
      });
      if (!modelLoad) {
        return;
      }

      wasmNmtLanguagePackageLoad = {
        targetLanguage: modelLoad.targetLanguage,
        progressPercent:
          typeof modelLoad.progressPercent === "number" && modelLoad.progressPercent > 0
            ? modelLoad.progressPercent
            : undefined,
      };
      await requestWasmNmtProviderInitialize(modelLoad);
    })();

    try {
      await wasmNmtAutoLoadPromise;
    } finally {
      if (wasmNmtAutoLoadKey === pairKey) {
        wasmNmtLanguagePackageLoad = null;
        wasmNmtAutoLoadPromise = null;
        wasmNmtAutoLoadKey = "";
      }
    }
  }

  async function maybeAutoLoadWasmNmtModel(settings: AppSettingsSnapshot): Promise<void> {
    try {
      await loadWasmNmtModelForPair(settings, defaultTargetLanguage || targetLanguage);
    } catch (error: unknown) {
      reportSuppressedError(
        "production-language-controller",
        "Failed to auto-load the selected WASM NMT pair.",
        error,
      );
    }
  }

  function handleStatus(payload: LanguageStatusMessage["payload"]): void {
    const completedFallbackProgress =
      payload.status === "fallback" && isCompleteTranslationProgress(payload.translationProgress);
    operationStatus = payload.status;
    targetLanguage = payload.targetLanguage ?? targetLanguage;
    statusDetail = payload.detail ?? "";
    translationProgress = completedFallbackProgress ? null : (payload.translationProgress ?? null);

    if (payload.status === "fallback" && payload.targetLanguage && !translationProgress) {
      displayLanguage = payload.targetLanguage;
      operationInFlight = false;
    }

    if (payload.status === "failed") {
      operationInFlight = false;
      isMenuOpen = false;
      isSheetOpen = true;
    }
  }

  async function completeLanguageSwitch(selectedTargetLanguage: string): Promise<void> {
    const result = await requestLanguageSwitch(selectedTargetLanguage);
    operationStatus = result.status;
    targetLanguage = result.targetLanguage;
    statusDetail = "";
    translationProgress = null;

    if (result.status === "success" || result.status === "fallback") {
      displayLanguage = result.targetLanguage;
      isSheetOpen = false;
    }

    if (result.status === "success") {
      currentCapability = result.capability;
      currentEntries = result.entries;
      sourcePageLanguage = getCurrentPageLanguage({
        capability: currentCapability,
        entries: currentEntries,
        defaultTargetLanguage: targetLanguage,
      });
    }
  }

  async function runLanguageSwitch(selectedTargetLanguage: string): Promise<void> {
    if (!selectedTargetLanguage || operationInFlight) {
      return;
    }

    operationInFlight = true;
    operationStatus = "switching";
    targetLanguage = selectedTargetLanguage;
    statusDetail = "";
    translationProgress = null;

    try {
      await completeLanguageSwitch(selectedTargetLanguage);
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

  async function handleLanguageSelect(selectedTargetLanguage: string): Promise<void> {
    const nextTargetLanguage = selectedTargetLanguage.trim();
    if (!nextTargetLanguage || operationInFlight || isOpeningSettings) {
      return;
    }

    if (displayLanguage && areLocalesEquivalent(nextTargetLanguage, displayLanguage)) {
      isMenuOpen = false;
      isSheetOpen = false;
      return;
    }

    operationInFlight = true;
    operationStatus = "switching";
    targetLanguage = nextTargetLanguage;
    statusDetail = "";
    translationProgress = null;
    isMenuOpen = false;
    isSheetOpen = false;

    try {
      currentSettings ??= await getAppSettingsSnapshot();
      await loadWasmNmtModelForPair(currentSettings, targetLanguage);
      await completeLanguageSwitch(nextTargetLanguage);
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

    await runLanguageSwitch(targetLanguage);
  }

  async function handleSecondaryAction(): Promise<void> {
    if (model.state === "failed") {
      await openSettings();
      return;
    }

    isSheetOpen = false;
  }

  function handleEntryToggle(): void {
    if (operationInFlight || isOpeningSettings) {
      return;
    }

    isMenuOpen = !isMenuOpen;
  }

  function handleSheetClose(): void {
    isSheetOpen = false;
  }

  function mount() {
    const unsubscribeStatus = subscribeActiveTabLanguageStatus(handleStatus);

    void getAppSettingsSnapshot().then(syncSettings);

    const unwatchSettings = STORAGE_ITEMS.settings.watch((newValue) => {
      if (newValue) {
        void getAppSettingsSnapshot().then(syncSettings);
      }
    });

    return () => {
      unsubscribeStatus();
      unwatchSettings();
    };
  }

  return {
    get entryLabel() {
      return entryLabel;
    },
    get languageOptions() {
      return createProductionLanguageOptions(currentEntries, {
        defaultTargetLanguage,
        displayLanguage: displayLanguage || sourcePageLanguage || targetLanguage,
        operationInFlight,
        operationStatus,
        sourcePageLanguage,
        targetLanguage,
        translationProgress,
      });
    },
    get progressPercent() {
      return typeof translationProgress?.percentage === "number"
        ? clampPercent(translationProgress.percentage)
        : model.progressPercent;
    },
    get selectedTargetLanguage() {
      return targetLanguage;
    },
    get selectedTargetLanguageLabel() {
      return getProductionTargetLanguageLabel(targetLanguage, currentEntries);
    },
    get isBusy() {
      return operationInFlight || isOpeningSettings;
    },
    get isMenuOpen() {
      return isMenuOpen;
    },
    get isSheetOpen() {
      return isSheetOpen;
    },
    get model() {
      return model;
    },
    get toastModel() {
      return createToastModel();
    },
    handleEntryToggle,
    handleLanguageSelect,
    handlePrimaryAction,
    handleSecondaryAction,
    handleSheetClose,
    mount,
    syncInput,
  };
}

export type ProductionLanguageController = ReturnType<typeof createProductionLanguageController>;
