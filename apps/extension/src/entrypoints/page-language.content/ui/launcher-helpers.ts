import type {
  LanguageUiStatus,
  ResolvedLanguageEntry,
  SiteLanguageCapability,
} from "~/lib/domains/language/types";
import type { StoredWebLlmRuntimeState } from "~/lib/domains/ai/types";
import type { StoredWasmNmtRuntimeState } from "~/lib/domains/translation/providers/wasm-nmt-runtime";
import type { TranslationLanguagePair } from "~/lib/domains/translation-runtime/index.js";
import {
  areLocalesEquivalent,
  matchLocaleLoose,
} from "~/lib/domains/language/normalization/locale-matcher";
import {
  getFallbackProviderConfig,
  type FallbackTranslationSettings,
} from "~/lib/domains/translation/selection";
import type { TranslationProgress } from "~/lib/domains/translation/types";
import { inferTranslationProviderDefinition } from "~/lib/domains/translation/provider-definitions";
import type {
  TranslationProviderConfigField,
  TranslationProviderConfigFieldOption,
} from "~/lib/domains/translation/provider-config-schema";
import {
  getRegisteredTranslationProviders,
  getTranslationProviderById,
  type TranslationProviderId,
} from "~/lib/domains/translation/providers/base";
import type { ExtensionSettings } from "~/lib/platform/storage/settings";

export interface FloatingProviderOption {
  value: TranslationProviderId;
  label: string;
  description: string;
}

export interface FloatingProviderConfigField extends TranslationProviderConfigField {
  value: string | boolean;
  suggestions?: string[];
  selectOptions?: readonly TranslationProviderConfigFieldOption[];
  control: "input" | "select" | "switch";
  placeholder?: string;
}

export interface FloatingProviderCompatibility {
  compatible: boolean;
  detail: string;
}

export interface FloatingProviderSettingsModel {
  selectedProviderId: TranslationProviderId;
  selectedProviderDescription: string;
  selectedProviderCompatibility?: FloatingProviderCompatibility;
  providerOptions: FloatingProviderOption[];
  configFields: FloatingProviderConfigField[];
}

export interface FloatingProviderModelLoadPlan {
  loadOllamaModels: boolean;
  loadLmStudioModels: boolean;
  clearOllamaModels: boolean;
  clearLmStudioModels: boolean;
}

export interface FloatingWebLlmModelLoad {
  model: string;
  runtimeModel: string;
  status: StoredWebLlmRuntimeState["state"];
  statusLabel: string;
  detail: string;
  cached: boolean;
  ready: boolean;
  busy: boolean;
  progressPercent: number;
  progressLabel?: string;
  elapsedLabel: string;
  action: "initialize" | "retry" | null;
  actionLabel?: string;
}

export interface FloatingWasmNmtModelLoad {
  sourceLanguage?: string;
  targetLanguage: string;
  pairLabel: string;
  runtimePairLabel?: string;
  status: StoredWasmNmtRuntimeState["state"];
  statusLabel: string;
  detail: string;
  cached: boolean;
  ready: boolean;
  busy: boolean;
  progressPercent: number;
  progressLabel?: string;
  action: "initialize" | "retry" | null;
  actionLabel?: string;
}

export interface FloatingTranslationProgressModel {
  ariaValueText: string;
  complete: boolean;
  label: string;
  percentage: number;
  statusLabel: string;
  style: string;
}

interface FloatingProviderSettingsModelOptions {
  ollamaModelOptions?: string[];
  lmstudioModelOptions?: string[];
  sourceLanguage?: string;
  targetLanguage?: string;
}

const TARTU_NLP_PROVIDER_ID: TranslationProviderId = "tartu-nlp";
const TARTU_NLP_SUPPORTED_LANGUAGES = [
  "en",
  "et",
  "de",
  "lt",
  "lv",
  "fi",
  "ru",
  "no",
  "hu",
  "se",
] as const;
const TARTU_NLP_SUPPORTED_LANGUAGE_LABEL = TARTU_NLP_SUPPORTED_LANGUAGES.join(", ");

const FLOATING_FALLBACK_PROVIDER_ORDER: readonly TranslationProviderId[] = [
  "ollama",
  "lmstudio",
  "webllm",
  "wasm-nmt",
  "google-translate-free",
  "microsoft-edge-free",
  "tartu-nlp",
  "microsoft-translator",
  "deepl",
  "libretranslate",
] as const;

const FLOATING_EXCLUDED_PROVIDER_IDS = new Set<TranslationProviderId>(["gateway", "mock"]);

const FLOATING_FALLBACK_PROVIDER_COPY: Partial<
  Record<TranslationProviderId, Pick<FloatingProviderOption, "label" | "description">>
> = {
  ollama: {
    label: "Ollama",
    description: "Local server translation through the configured Ollama endpoint.",
  },
  lmstudio: {
    label: "LM Studio",
    description: "Local OpenAI-compatible translation through the configured LM Studio server.",
  },
  webllm: {
    label: "WebLLM",
    description: "Browser runtime translation through the offscreen WebLLM engine.",
  },
  "wasm-nmt": {
    label: "WASM NMT",
    description: "Offline translation through the bundled WASM NMT runtime.",
  },
  "google-translate-free": {
    label: "Google Translate Free",
    description:
      "Uses Google's free public endpoint through anylang. Text leaves the browser and the endpoint may rate-limit or change without notice.",
  },
  "microsoft-edge-free": {
    label: "Microsoft Edge Free",
    description:
      "Uses the Microsoft Edge free public translation endpoint through anylang. Text leaves the browser and requests may be rate-limited.",
  },
  "tartu-nlp": {
    label: "TartuNLP",
    description:
      "Uses TartuNLP's public endpoint through anylang. It has limited language coverage and strict rate limits.",
  },
  "microsoft-translator": {
    label: "Microsoft Translator API",
    description: "Remote translation API with API key and Azure region settings.",
  },
  deepl: {
    label: "DeepL Translation API",
    description: "Remote translation API with an API key and optional custom endpoint.",
  },
  libretranslate: {
    label: "LibreTranslate API",
    description: "Remote translation API through a configured LibreTranslate endpoint.",
  },
};

function getFloatingProviderSortOrder(providerId: TranslationProviderId): number {
  const orderedIndex = FLOATING_FALLBACK_PROVIDER_ORDER.indexOf(providerId);
  return orderedIndex === -1 ? Number.MAX_SAFE_INTEGER : orderedIndex;
}

function createFloatingFallbackProviderOptions(): FloatingProviderOption[] {
  return getRegisteredTranslationProviders()
    .filter((provider) => !FLOATING_EXCLUDED_PROVIDER_IDS.has(provider.id))
    .map((provider) => {
      const copy = FLOATING_FALLBACK_PROVIDER_COPY[provider.id];

      return {
        value: provider.id,
        label: copy?.label ?? provider.meta.label,
        description: copy?.description ?? provider.meta.description,
      };
    })
    .sort((left, right) => {
      const sortDelta =
        getFloatingProviderSortOrder(left.value) - getFloatingProviderSortOrder(right.value);
      return sortDelta || left.label.localeCompare(right.label);
    });
}

export function createFloatingProviderModelLoadPlan(
  selectedProviderId: TranslationProviderId,
): FloatingProviderModelLoadPlan {
  const loadOllamaModels = selectedProviderId === "ollama";
  const loadLmStudioModels = selectedProviderId === "lmstudio";

  return {
    loadOllamaModels,
    loadLmStudioModels,
    clearOllamaModels: !loadOllamaModels,
    clearLmStudioModels: !loadLmStudioModels,
  };
}

function isTartuNlpLanguageSupported(language: string | undefined): boolean {
  return Boolean(matchLocaleLoose(language, [...TARTU_NLP_SUPPORTED_LANGUAGES]));
}

function createTartuNlpCompatibility(
  sourceLanguage: string | undefined,
  targetLanguage: string | undefined,
): FloatingProviderCompatibility | undefined {
  const normalizedSourceLanguage = sourceLanguage?.trim() || "auto";
  const normalizedTargetLanguage = targetLanguage?.trim();
  if (!normalizedTargetLanguage) {
    return undefined;
  }

  const pairLabel = `${normalizedSourceLanguage} -> ${normalizedTargetLanguage}`;
  const supportedDetail = `It supports only ${TARTU_NLP_SUPPORTED_LANGUAGE_LABEL} and requires a detected source language.`;

  if (
    normalizedSourceLanguage === "auto" ||
    !isTartuNlpLanguageSupported(normalizedSourceLanguage) ||
    !isTartuNlpLanguageSupported(normalizedTargetLanguage)
  ) {
    return {
      compatible: false,
      detail: `TartuNLP cannot translate ${pairLabel}. ${supportedDetail}`,
    };
  }

  return {
    compatible: true,
    detail: `TartuNLP can translate ${pairLabel}.`,
  };
}

function createSelectedProviderCompatibility(
  selectedProviderId: TranslationProviderId,
  options: FloatingProviderSettingsModelOptions,
): FloatingProviderCompatibility | undefined {
  if (selectedProviderId === TARTU_NLP_PROVIDER_ID) {
    return createTartuNlpCompatibility(options.sourceLanguage, options.targetLanguage);
  }

  return undefined;
}

function isFloatingFallbackProviderId(
  providerId: string | undefined,
  providerOptions: readonly FloatingProviderOption[],
): providerId is TranslationProviderId {
  return providerOptions.some((option) => option.value === providerId);
}

function getFallbackTranslationSettings(
  settings:
    | Pick<ExtensionSettings, "fallbackTranslation">
    | {
        fallbackTranslation: FallbackTranslationSettings;
      },
): FallbackTranslationSettings {
  return settings.fallbackTranslation;
}

function getConfigFieldValue(
  fieldKey: TranslationProviderConfigField["key"],
  settings: FallbackTranslationSettings,
  providerId: TranslationProviderId,
): string | boolean {
  const providerConfig = getFallbackProviderConfig(settings, providerId);

  switch (fieldKey) {
    case "enabled":
      return providerConfig.enabled ?? false;
    case "transport":
      return providerConfig.transport ?? "";
    case "baseUrl":
      return providerConfig.baseUrl ?? "";
    case "model":
      return providerConfig.model ?? "";
    case "loadPolicy":
      return providerConfig.loadPolicy ?? "";
    case "registryUrl":
      return providerConfig.registryUrl ?? "";
    case "apiKeyRef":
      return providerConfig.apiKeyRef ?? "";
    case "region":
      return providerConfig.region ?? "";
    default:
      return "";
  }
}

function getConfigFieldPlaceholder(field: TranslationProviderConfigField): string {
  if (field.placeholder) {
    return field.placeholder;
  }

  if (field.key === "model") {
    return "Enter a model identifier";
  }

  return field.type === "url" ? "https://example.com" : "";
}

function getConfigFieldSuggestions(
  fieldKey: TranslationProviderConfigField["key"],
  selectedProviderId: TranslationProviderId,
  options: FloatingProviderSettingsModelOptions,
): string[] | undefined {
  if (fieldKey !== "model") {
    return undefined;
  }

  const modelOptions =
    selectedProviderId === "ollama"
      ? options.ollamaModelOptions
      : selectedProviderId === "lmstudio"
        ? options.lmstudioModelOptions
        : undefined;
  const suggestions = modelOptions?.filter((model) => model.trim().length > 0);

  return suggestions?.length ? suggestions : undefined;
}

function createModelSelectOptions(
  suggestions: string[] | undefined,
): TranslationProviderConfigFieldOption[] | undefined {
  return suggestions?.map((suggestion) => ({
    value: suggestion,
    label: suggestion,
  }));
}

function getConfigFieldSelectOptions(
  field: TranslationProviderConfigField,
  suggestions: string[] | undefined,
): readonly TranslationProviderConfigFieldOption[] | undefined {
  if (field.options?.length) {
    return field.options;
  }

  return field.key === "model" ? createModelSelectOptions(suggestions) : undefined;
}

function getConfigFieldControl(
  field: TranslationProviderConfigField,
  selectOptions: readonly TranslationProviderConfigFieldOption[] | undefined,
): FloatingProviderConfigField["control"] {
  if (field.type === "boolean") {
    return "switch";
  }

  return selectOptions?.length ? "select" : "input";
}

function createFloatingWebLlmRuntimeFallback(model: string): StoredWebLlmRuntimeState {
  return {
    state: "download-required",
    model,
    supported: true,
    host: "none",
    transport: "none",
    updatedAt: new Date().toISOString(),
  };
}

function getProgressPercent(progress: number | undefined): number {
  if (typeof progress !== "number" || !Number.isFinite(progress)) {
    return 0;
  }

  return Math.max(0, Math.min(100, Math.round(progress * 100)));
}

function formatElapsed(milliseconds: number | undefined): string {
  if (!milliseconds || milliseconds < 1000) {
    return "";
  }

  return `${Math.round(milliseconds / 1000)}s elapsed`;
}

function getWebLlmStatusLabel(status: StoredWebLlmRuntimeState["state"], cached: boolean): string {
  if (status === "ready") {
    return "Loaded";
  }

  if (status === "initializing") {
    return "Loading";
  }

  if (status === "warming-up") {
    return "Warming up";
  }

  if (status === "checking") {
    return "Checking";
  }

  if (status === "unsupported") {
    return "Unsupported";
  }

  if (status === "error") {
    return "Load failed";
  }

  return cached ? "Cached" : "Not loaded";
}

function getWebLlmAction(
  status: StoredWebLlmRuntimeState["state"],
  cached: boolean,
  ready: boolean,
  busy: boolean,
): Pick<FloatingWebLlmModelLoad, "action" | "actionLabel"> {
  if (ready || busy || status === "unsupported") {
    return { action: null };
  }

  if (status === "error") {
    return { action: "retry", actionLabel: "Retry load" };
  }

  return {
    action: "initialize",
    actionLabel: cached ? "Load model" : "Download model",
  };
}

function getWebLlmDetail(input: {
  cached: boolean;
  model: string;
  runtimeModel: string;
  state: StoredWebLlmRuntimeState;
  status: StoredWebLlmRuntimeState["state"];
}): string {
  const currentModelDetail =
    input.runtimeModel && input.runtimeModel !== input.model
      ? ` Current runtime model: ${input.runtimeModel}.`
      : "";

  if (input.status === "ready") {
    return `Model ${input.model} is loaded in the browser runtime.`;
  }

  if (input.status === "initializing" || input.status === "warming-up") {
    return input.state.progressLabel ?? `Loading WebLLM model ${input.model}.`;
  }

  if (input.status === "unsupported") {
    return "This browser context does not expose the WebGPU runtime WebLLM needs.";
  }

  if (input.status === "error") {
    return input.state.lastError ?? `WebLLM could not load model ${input.model}.`;
  }

  if (input.cached) {
    return `Model ${input.model} is cached but not attached to the current runtime.${currentModelDetail}`;
  }

  return `Model ${input.model} needs to be downloaded before WebLLM fallback translation can use it.${currentModelDetail}`;
}

export function createFloatingProviderSettingsModel(
  settings:
    | Pick<ExtensionSettings, "fallbackTranslation">
    | {
        fallbackTranslation: FallbackTranslationSettings;
      },
  options: FloatingProviderSettingsModelOptions = {},
): FloatingProviderSettingsModel {
  const fallbackTranslation = getFallbackTranslationSettings(settings);
  const providerOptions = createFloatingFallbackProviderOptions();
  const selectedProviderId = isFloatingFallbackProviderId(
    fallbackTranslation.selection.selectedProviderId,
    providerOptions,
  )
    ? fallbackTranslation.selection.selectedProviderId
    : providerOptions[0]!.value;
  const selectedProviderOption = providerOptions.find(
    (option) => option.value === selectedProviderId,
  );
  const provider = getTranslationProviderById(selectedProviderId);
  const definition = provider ? inferTranslationProviderDefinition(provider) : null;
  const configFields = (definition?.configSchema ?? []).map((field) => {
    const suggestions = getConfigFieldSuggestions(field.key, selectedProviderId, options);
    const selectOptions = getConfigFieldSelectOptions(field, suggestions);

    return {
      ...field,
      value: getConfigFieldValue(field.key, fallbackTranslation, selectedProviderId),
      suggestions,
      selectOptions,
      control: getConfigFieldControl(field, selectOptions),
      placeholder: getConfigFieldPlaceholder(field),
    };
  });

  return {
    selectedProviderId,
    selectedProviderDescription: selectedProviderOption?.description ?? "",
    selectedProviderCompatibility: createSelectedProviderCompatibility(
      selectedProviderId,
      options,
    ),
    providerOptions,
    configFields,
  };
}

export function createFloatingWebLlmModelLoad(
  settings:
    | Pick<ExtensionSettings, "fallbackTranslation">
    | {
        fallbackTranslation: FallbackTranslationSettings;
      },
  runtimeState: StoredWebLlmRuntimeState | null,
  cachedModels: string[],
): FloatingWebLlmModelLoad | null {
  const fallbackTranslation = getFallbackTranslationSettings(settings);
  if (fallbackTranslation.selection.selectedProviderId !== "webllm") {
    return null;
  }

  const model = (getFallbackProviderConfig(fallbackTranslation, "webllm").model ?? "").trim();
  if (!model) {
    return null;
  }

  const state = runtimeState ?? createFloatingWebLlmRuntimeFallback(model);
  const modelMatchesRuntime = state.model === model;
  const status =
    modelMatchesRuntime || state.state === "unsupported" ? state.state : "download-required";
  const cached = cachedModels.includes(model);
  const ready = status === "ready";
  const busy = status === "checking" || status === "initializing" || status === "warming-up";
  const action = getWebLlmAction(status, cached, ready, busy);

  return {
    model,
    runtimeModel: state.model,
    status,
    statusLabel: getWebLlmStatusLabel(status, cached),
    detail: getWebLlmDetail({
      cached,
      model,
      runtimeModel: state.model,
      state,
      status,
    }),
    cached,
    ready,
    busy,
    progressPercent: modelMatchesRuntime ? getProgressPercent(state.progress) : 0,
    progressLabel: modelMatchesRuntime ? state.progressLabel : undefined,
    elapsedLabel: modelMatchesRuntime ? formatElapsed(state.progressElapsedMs) : "",
    ...action,
  };
}

function createFloatingWasmNmtRuntimeFallback(): StoredWasmNmtRuntimeState {
  return {
    state: "download-required",
    supportedLanguagePairs: [],
    cachedLanguagePairs: [],
    registryUrl: "",
    updatedAt: new Date().toISOString(),
  };
}

function areLanguagePairsEquivalent(
  left: TranslationLanguagePair | undefined,
  right: TranslationLanguagePair | undefined,
): boolean {
  return Boolean(
    left &&
    right &&
    areLocalesEquivalent(left.source, right.source) &&
    areLocalesEquivalent(left.target, right.target),
  );
}

function resolveFloatingWasmNmtPair(
  state: StoredWasmNmtRuntimeState,
  languagePair: { sourceLanguage?: string; targetLanguage: string },
): TranslationLanguagePair {
  const sourceLanguage = languagePair.sourceLanguage || "auto";
  const supportedPair = state.supportedLanguagePairs.find(
    (pair) =>
      areLocalesEquivalent(pair.target, languagePair.targetLanguage) &&
      (sourceLanguage === "auto" || areLocalesEquivalent(pair.source, sourceLanguage)),
  );

  return (
    supportedPair ?? {
      source: sourceLanguage,
      target: languagePair.targetLanguage,
    }
  );
}

function formatWasmNmtPairLabel(pair: TranslationLanguagePair): string {
  return `${pair.source} -> ${pair.target}`;
}

function getWasmNmtStatusForPair(
  state: StoredWasmNmtRuntimeState,
  requestedPair: TranslationLanguagePair,
  cached: boolean,
): StoredWasmNmtRuntimeState["state"] {
  if (state.state === "unsupported" || state.state === "error") {
    return state.state;
  }

  const busy =
    state.state === "checking" ||
    state.state === "downloading" ||
    state.state === "initializing" ||
    state.state === "warming-up";
  if (busy) {
    return areLanguagePairsEquivalent(state.activePair, requestedPair)
      ? state.state
      : cached
        ? "ready"
        : "download-required";
  }

  return cached ? "ready" : "download-required";
}

function getWasmNmtStatusLabel(
  status: StoredWasmNmtRuntimeState["state"],
  cached: boolean,
): string {
  if (status === "ready") {
    return "Loaded";
  }

  if (status === "downloading") {
    return "Downloading";
  }

  if (status === "initializing" || status === "warming-up") {
    return "Loading";
  }

  if (status === "checking") {
    return "Checking";
  }

  if (status === "unsupported") {
    return "Unsupported";
  }

  if (status === "error") {
    return "Load failed";
  }

  return cached ? "Cached" : "Not loaded";
}

function getWasmNmtAction(
  status: StoredWasmNmtRuntimeState["state"],
  cached: boolean,
  ready: boolean,
  busy: boolean,
): Pick<FloatingWasmNmtModelLoad, "action" | "actionLabel"> {
  if (ready || busy || status === "unsupported") {
    return { action: null };
  }

  if (status === "error") {
    return { action: "retry", actionLabel: "Retry load" };
  }

  return {
    action: "initialize",
    actionLabel: cached ? "Load pair" : "Download pair",
  };
}

function getWasmNmtDetail(input: {
  cached: boolean;
  pairLabel: string;
  runtimePairLabel?: string;
  state: StoredWasmNmtRuntimeState;
  status: StoredWasmNmtRuntimeState["state"];
}): string {
  const runtimePairDetail =
    input.runtimePairLabel && input.runtimePairLabel !== input.pairLabel
      ? ` Current runtime pair: ${input.runtimePairLabel}.`
      : "";

  if (input.status === "ready") {
    return `Language pair ${input.pairLabel} is cached for offline translation.`;
  }

  if (
    input.status === "checking" ||
    input.status === "downloading" ||
    input.status === "initializing" ||
    input.status === "warming-up"
  ) {
    return input.state.progressLabel ?? `Loading WASM NMT language pair ${input.pairLabel}.`;
  }

  if (input.status === "unsupported") {
    return "This browser context does not expose the WebAssembly runtime WASM NMT needs.";
  }

  if (input.status === "error") {
    return input.state.lastError ?? `WASM NMT could not load ${input.pairLabel}.`;
  }

  if (input.cached) {
    return `Language pair ${input.pairLabel} is cached and can be attached to the runtime.${runtimePairDetail}`;
  }

  return `Language pair ${input.pairLabel} needs to be downloaded before WASM NMT fallback translation can use it.${runtimePairDetail}`;
}

export function createFloatingWasmNmtModelLoad(
  settings:
    | Pick<ExtensionSettings, "fallbackTranslation">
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

  const state = runtimeState ?? createFloatingWasmNmtRuntimeFallback();
  const requestedPair = resolveFloatingWasmNmtPair(state, languagePair);
  const cached = state.cachedLanguagePairs.some((pair) =>
    areLanguagePairsEquivalent(pair, requestedPair),
  );
  const status = getWasmNmtStatusForPair(state, requestedPair, cached);
  const ready = status === "ready";
  const busy =
    status === "checking" ||
    status === "downloading" ||
    status === "initializing" ||
    status === "warming-up";
  const pairLabel = formatWasmNmtPairLabel(requestedPair);
  const runtimePairLabel = state.activePair ? formatWasmNmtPairLabel(state.activePair) : undefined;
  const action = getWasmNmtAction(status, cached, ready, busy);
  const activePairMatches = areLanguagePairsEquivalent(state.activePair, requestedPair);

  return {
    sourceLanguage: requestedPair.source === "auto" ? undefined : requestedPair.source,
    targetLanguage: requestedPair.target,
    pairLabel,
    runtimePairLabel,
    status,
    statusLabel: getWasmNmtStatusLabel(status, cached),
    detail: getWasmNmtDetail({
      cached,
      pairLabel,
      runtimePairLabel,
      state,
      status,
    }),
    cached,
    ready,
    busy,
    progressPercent: activePairMatches ? getProgressPercent(state.progress) : 0,
    progressLabel: activePairMatches ? state.progressLabel : undefined,
    ...action,
  };
}

export function createEmptyCapability(): SiteLanguageCapability {
  return {
    supportedLanguages: [],
    confidence: 0,
    switchMode: "unknown",
  };
}

export function getInitialLanguageStatus(entries: ResolvedLanguageEntry[]): LanguageUiStatus {
  return entries.some((entry) => entry.available) ? "idle" : "failed";
}

export function createNativeChoiceCountLabel(entries: ResolvedLanguageEntry[]): string {
  const nativeChoiceCount = entries.filter(
    (entry) => entry.available && entry.mode === "native",
  ).length;

  return `${nativeChoiceCount} ${nativeChoiceCount === 1 ? "choice" : "choices"}`;
}

function clampPercentage(value: number): number {
  return Math.min(100, Math.max(0, Math.round(value)));
}

export function createFloatingTranslationProgressModel(
  progress: TranslationProgress | null | undefined,
): FloatingTranslationProgressModel | null {
  if (!progress || progress.totalNodes <= 0) {
    return null;
  }

  const totalNodes = Math.max(0, progress.totalNodes);
  const translatedNodes = Math.min(Math.max(0, progress.translatedNodes), totalNodes);
  const percentage = clampPercentage(progress.percentage);
  const complete = progress.state === "complete" || translatedNodes >= totalNodes;

  return {
    ariaValueText: `${translatedNodes} of ${totalNodes} blocks processed`,
    complete,
    label: `${translatedNodes}/${totalNodes}`,
    percentage,
    statusLabel: complete ? "Complete" : "Translating",
    style: `--launcher-translation-progress: ${percentage};`,
  };
}

export function clampFloatingLauncherPosition(
  position: { x: number; y: number },
  bounds: { width: number; height: number },
  viewport: { width: number; height: number },
  margin: number,
): { x: number; y: number } {
  const maxX = Math.max(margin, viewport.width - bounds.width - margin);
  const maxY = Math.max(margin, viewport.height - bounds.height - margin);

  return {
    x: Math.min(Math.max(margin, position.x), maxX),
    y: Math.min(Math.max(margin, position.y), maxY),
  };
}

export function getDefaultFloatingLauncherPosition(
  bounds: { width: number; height: number },
  viewport: { width: number; height: number },
  inset: number,
): { x: number; y: number } {
  return clampFloatingLauncherPosition(
    {
      x: viewport.width - bounds.width - inset,
      y: inset,
    },
    bounds,
    viewport,
    inset,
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
  } catch {
    return "";
  }
}

export function getPageHost(url?: string): string {
  try {
    return url ? new URL(url).host.replace(/^www\./, "") : "No active page";
  } catch {
    return "No active page";
  }
}
