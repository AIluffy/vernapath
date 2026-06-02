import type {
  LanguageUiStatus,
  ResolvedLanguageEntry,
  SiteLanguageCapability,
} from "~/lib/domains/language/types";
import {
  areLocalesEquivalent,
  getLocaleLabel,
} from "~/lib/domains/language/normalization/locale-matcher";
import {
  getFallbackProviderConfig,
  normalizeFallbackProviderId,
  type FallbackTranslationSettings,
  type TranslationProviderUserConfig,
} from "~/lib/domains/translation/selection";
import { getTranslationProviderDefinition } from "~/lib/domains/translation/provider-definitions";
import type { TranslationProviderConfigField } from "~/lib/domains/translation/provider-config-schema";
import type { TranslationProgress } from "~/lib/domains/translation/types";

export type ProductionLanguageActionState =
  | "checking"
  | "native-switch-ready"
  | "local-translation-ready"
  | "setup-required"
  | "switching"
  | "translating"
  | "success"
  | "failed";

export interface ProductionLanguageActionModel {
  state: ProductionLanguageActionState;
  title: string;
  description: string;
  primaryLabel: string;
  secondaryLabel?: string;
  badgeLabel: "Site" | "Local" | "Translate" | "Setup" | "Error" | "Checking";
  targetLanguageLabel: string;
  progressPercent?: number;
  canRunPrimaryAction: boolean;
}

export interface ProductionLanguageActionModelInput {
  capability: SiteLanguageCapability;
  entries: readonly ResolvedLanguageEntry[];
  fallbackTranslation?: FallbackTranslationSettings | null;
  operationInFlight?: boolean;
  operationStatus?: LanguageUiStatus | "checking";
  statusDetail?: string;
  targetLanguage?: string;
  translationProgress?: TranslationProgress | null;
}

export interface ProductionLanguageToastModel {
  kind: "status" | "progress" | "success" | "error";
  message: string;
  progressPercent?: number;
}

const SETUP_FIELD_KEYS = new Set(["apiKeyRef", "region"]);

function clampPercent(value: number): number {
  return Math.min(100, Math.max(0, Math.round(value)));
}

function isBlank(value: string | undefined): boolean {
  return !value?.trim();
}

function findTargetEntry(
  entries: readonly ResolvedLanguageEntry[],
  targetLanguage: string,
): ResolvedLanguageEntry | undefined {
  return entries.find((entry) => areLocalesEquivalent(entry.code, targetLanguage));
}

function getSimpleLanguageLabel(label: string): string {
  if (label.startsWith("Chinese")) {
    return "Chinese";
  }

  return label.replace(/\s+\([^)]*\)/g, "").trim() || label;
}

export function getProductionTargetLanguageLabel(
  targetLanguage: string | undefined,
  entries: readonly ResolvedLanguageEntry[] = [],
): string {
  if (!targetLanguage) {
    return "this language";
  }

  const entry = findTargetEntry(entries, targetLanguage);
  return getSimpleLanguageLabel(entry?.label || getLocaleLabel(targetLanguage));
}

function hasNativeTargetLanguage(
  entries: readonly ResolvedLanguageEntry[],
  targetLanguage: string | undefined,
): boolean {
  if (!targetLanguage) {
    return false;
  }

  const entry = findTargetEntry(entries, targetLanguage);
  return Boolean(entry?.available && entry.mode === "native");
}

function requiresConfiguredField(
  field: TranslationProviderConfigField,
  providerConfig: TranslationProviderUserConfig,
): boolean {
  if (field.key === "baseUrl") {
    return isBlank(providerConfig.baseUrl);
  }

  if (field.key === "model") {
    return isBlank(providerConfig.model);
  }

  if (field.key === "apiKeyRef") {
    return isBlank(providerConfig.apiKeyRef);
  }

  if (field.key === "region") {
    return isBlank(providerConfig.region);
  }

  if (field.key === "registryUrl") {
    return isBlank(providerConfig.registryUrl);
  }

  return false;
}

function isFallbackTranslationReady(
  fallbackTranslation: FallbackTranslationSettings | null | undefined,
): boolean {
  const selectedProviderId = normalizeFallbackProviderId(
    fallbackTranslation?.selection.selectedProviderId,
  );
  if (!fallbackTranslation || !selectedProviderId) {
    return false;
  }

  const providerConfig = getFallbackProviderConfig(fallbackTranslation, selectedProviderId);
  if (providerConfig.enabled === false) {
    return false;
  }

  const definition = getTranslationProviderDefinition(selectedProviderId);
  if (!definition) {
    return false;
  }

  if (definition.capabilities?.requiresConfiguredBaseUrl && isBlank(providerConfig.baseUrl)) {
    return false;
  }

  if (definition.capabilities?.requiresConfiguredModel && isBlank(providerConfig.model)) {
    return false;
  }

  return !definition.configSchema?.some(
    (field) => SETUP_FIELD_KEYS.has(field.key) && requiresConfiguredField(field, providerConfig),
  );
}

function isLocalFallbackTranslation(
  fallbackTranslation: FallbackTranslationSettings | null | undefined,
): boolean {
  const selectedProviderId = normalizeFallbackProviderId(
    fallbackTranslation?.selection.selectedProviderId,
  );
  if (!fallbackTranslation || !selectedProviderId) {
    return false;
  }

  const definition = getTranslationProviderDefinition(selectedProviderId);
  return Boolean(definition && definition.kind !== "remote-service");
}

function createCheckingModel(targetLanguageLabel: string): ProductionLanguageActionModel {
  return {
    state: "checking",
    title: "Checking this page",
    description: `Looking for a ${targetLanguageLabel} version of this page.`,
    primaryLabel: "Checking...",
    badgeLabel: "Checking",
    targetLanguageLabel,
    canRunPrimaryAction: false,
  };
}

function createNativeReadyModel(targetLanguageLabel: string): ProductionLanguageActionModel {
  return {
    state: "native-switch-ready",
    title: `Read this page in ${targetLanguageLabel}`,
    description: `This site supports ${targetLanguageLabel}. We'll use its own language switcher.`,
    primaryLabel: `Read in ${targetLanguageLabel}`,
    badgeLabel: "Site",
    targetLanguageLabel,
    canRunPrimaryAction: true,
  };
}

function createTranslationReadyModel(
  targetLanguageLabel: string,
  localFallbackTranslation: boolean,
): ProductionLanguageActionModel {
  return {
    state: "local-translation-ready",
    title: `Read this page in ${targetLanguageLabel}`,
    description: localFallbackTranslation
      ? `No ${targetLanguageLabel} version was found. We'll use private local translation.`
      : `No ${targetLanguageLabel} version was found. We'll translate this page using your saved setup.`,
    primaryLabel: `Read in ${targetLanguageLabel}`,
    badgeLabel: localFallbackTranslation ? "Local" : "Translate",
    targetLanguageLabel,
    canRunPrimaryAction: true,
  };
}

function createSetupModel(targetLanguageLabel: string): ProductionLanguageActionModel {
  return {
    state: "setup-required",
    title: "Set up translation",
    description: "Choose a translation engine before translating pages.",
    primaryLabel: "Set up once",
    badgeLabel: "Setup",
    targetLanguageLabel,
    canRunPrimaryAction: true,
  };
}

function createSwitchingModel(targetLanguageLabel: string): ProductionLanguageActionModel {
  return {
    state: "switching",
    title: `Switching to ${targetLanguageLabel}`,
    description: "Trying this site's own language switcher first.",
    primaryLabel: "Switching...",
    badgeLabel: "Site",
    targetLanguageLabel,
    canRunPrimaryAction: false,
  };
}

function createTranslatingModel(
  targetLanguageLabel: string,
  progress: TranslationProgress | null | undefined,
  localFallbackTranslation: boolean,
): ProductionLanguageActionModel {
  const progressPercent =
    typeof progress?.percentage === "number" ? clampPercent(progress.percentage) : undefined;

  return {
    state: "translating",
    title: `Translating this page to ${targetLanguageLabel}`,
    description: localFallbackTranslation
      ? "The page is being translated locally."
      : "The page is being translated.",
    primaryLabel: "Translating...",
    badgeLabel: localFallbackTranslation ? "Local" : "Translate",
    targetLanguageLabel,
    progressPercent,
    canRunPrimaryAction: false,
  };
}

function createSuccessModel(
  targetLanguageLabel: string,
  source: "native" | "fallback",
  localFallbackTranslation: boolean,
): ProductionLanguageActionModel {
  const translated = source === "fallback";

  return {
    state: "success",
    title: translated
      ? `Page translated to ${targetLanguageLabel}`
      : `Page switched to ${targetLanguageLabel}`,
    description: `This page is ready in ${targetLanguageLabel}.`,
    primaryLabel: "Done",
    badgeLabel: translated ? (localFallbackTranslation ? "Local" : "Translate") : "Site",
    targetLanguageLabel,
    canRunPrimaryAction: false,
  };
}

function createFailedModel(
  targetLanguageLabel: string,
  statusDetail: string | undefined,
): ProductionLanguageActionModel {
  return {
    state: "failed",
    title: `Couldn't switch to ${targetLanguageLabel}`,
    description: statusDetail?.trim() || "Try again, or open settings to change translation setup.",
    primaryLabel: "Try again",
    secondaryLabel: "Open settings",
    badgeLabel: "Error",
    targetLanguageLabel,
    canRunPrimaryAction: true,
  };
}

export function createProductionLanguageActionModel(
  input: ProductionLanguageActionModelInput,
): ProductionLanguageActionModel {
  const targetLanguageLabel = getProductionTargetLanguageLabel(input.targetLanguage, input.entries);
  const operationStatus = input.operationStatus ?? "checking";
  const localFallbackTranslation = isLocalFallbackTranslation(input.fallbackTranslation);

  if (!input.targetLanguage || operationStatus === "checking") {
    return createCheckingModel(targetLanguageLabel);
  }

  if (operationStatus === "switching") {
    return createSwitchingModel(targetLanguageLabel);
  }

  if (
    input.translationProgress ||
    (operationStatus === "fallback" && input.operationInFlight === true)
  ) {
    return createTranslatingModel(
      targetLanguageLabel,
      input.translationProgress,
      localFallbackTranslation,
    );
  }

  if (operationStatus === "success") {
    return createSuccessModel(targetLanguageLabel, "native", localFallbackTranslation);
  }

  if (operationStatus === "fallback") {
    return createSuccessModel(targetLanguageLabel, "fallback", localFallbackTranslation);
  }

  if (operationStatus === "failed") {
    return createFailedModel(targetLanguageLabel, input.statusDetail);
  }

  if (hasNativeTargetLanguage(input.entries, input.targetLanguage)) {
    return createNativeReadyModel(targetLanguageLabel);
  }

  if (!isFallbackTranslationReady(input.fallbackTranslation)) {
    return createSetupModel(targetLanguageLabel);
  }

  return createTranslationReadyModel(targetLanguageLabel, localFallbackTranslation);
}

export function createProductionLanguageToastModel(
  model: ProductionLanguageActionModel,
): ProductionLanguageToastModel | null {
  if (model.state === "switching") {
    return {
      kind: "status",
      message: "Switching with site language menu...",
    };
  }

  if (model.state === "translating") {
    const progressLabel =
      typeof model.progressPercent === "number" ? ` ${model.progressPercent}%` : "";
    const translationModeLabel = model.badgeLabel === "Local" ? " locally" : "";

    return {
      kind: "progress",
      message: `Translating${translationModeLabel}${progressLabel}`,
      progressPercent: model.progressPercent,
    };
  }

  if (model.state === "success") {
    return {
      kind: "success",
      message:
        model.badgeLabel === "Site"
          ? `Page switched to ${model.targetLanguageLabel}`
          : `Page translated to ${model.targetLanguageLabel}`,
    };
  }

  if (model.state === "failed") {
    return {
      kind: "error",
      message: model.description || "Couldn't switch with the site menu",
    };
  }

  return null;
}
