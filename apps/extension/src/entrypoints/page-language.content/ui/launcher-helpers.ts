import type {
  LanguageUiStatus,
  ResolvedLanguageEntry,
  SiteLanguageCapability,
} from "~/lib/domains/language/types";
import type { StoredWebLlmRuntimeState } from "~/lib/domains/ai/types";
import type { StoredWasmNmtRuntimeState } from "~/lib/domains/translation/providers/wasm-nmt-runtime";
import { matchLocaleLoose } from "~/lib/domains/language/normalization/locale-matcher";
import {
  createWasmNmtRuntimeLoadModel,
  createWebLlmRuntimeLoadModel,
  type WasmNmtRuntimeLoadModel,
  type WebLlmRuntimeLoadModel,
} from "~/lib/support/observability/runtime-load-models";
import {
  getFallbackProviderConfig,
  type FallbackTranslationSettings,
} from "~/lib/domains/translation/selection";
import type { TranslationProgress } from "~/lib/domains/translation/types";
import { reportSuppressedError } from "~/lib/support/shared/errors";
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
import type { AppSettingsSnapshot } from "~/lib/support/app-settings-snapshot";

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

export type FloatingWebLlmModelLoad = WebLlmRuntimeLoadModel;

export type FloatingWasmNmtModelLoad = WasmNmtRuntimeLoadModel;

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
    | Pick<AppSettingsSnapshot, "fallbackTranslation">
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

export function createFloatingProviderSettingsModel(
  settings:
    | Pick<AppSettingsSnapshot, "fallbackTranslation">
    | {
        fallbackTranslation: FallbackTranslationSettings;
      },
  options: FloatingProviderSettingsModelOptions = {},
): FloatingProviderSettingsModel {
  const fallbackTranslation = getFallbackTranslationSettings(settings);
  const providerOptions = createFloatingFallbackProviderOptions();
  const fallbackProviderId =
    providerOptions[0]?.value ?? fallbackTranslation.selection.selectedProviderId;
  const selectedProviderId = isFloatingFallbackProviderId(
    fallbackTranslation.selection.selectedProviderId,
    providerOptions,
  )
    ? fallbackTranslation.selection.selectedProviderId
    : fallbackProviderId;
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
    selectedProviderCompatibility: createSelectedProviderCompatibility(selectedProviderId, options),
    providerOptions,
    configFields,
  };
}

export function createFloatingWebLlmModelLoad(
  settings:
    | Pick<AppSettingsSnapshot, "fallbackTranslation">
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

  return createWebLlmRuntimeLoadModel({
    selectedProviderId: fallbackTranslation.selection.selectedProviderId,
    model,
    runtimeState,
    cachedModels,
    fallbackState: "download-required",
  });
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
  } catch (error: unknown) {
    reportSuppressedError("launcher-helpers", "Failed to format floating launcher payload.", error);
    return "";
  }
}

export function getPageHost(url?: string): string {
  try {
    return url ? new URL(url).host.replace(/^www\./, "") : "No active page";
  } catch (error: unknown) {
    reportSuppressedError(
      "launcher-helpers",
      "Failed to parse floating launcher page URL.",
      error,
      {
        url,
      },
    );
    return "No active page";
  }
}
