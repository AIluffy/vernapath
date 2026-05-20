import appConfig from "~/app.config";
import { COMMON_LANGUAGE_OPTIONS } from "~/lib/domains/language/common-language-options";
import type { SiteLanguageCapability } from "~/lib/domains/language/types";
import {
  areLocalesEquivalent,
  matchLocaleLoose,
} from "~/lib/domains/language/normalization/locale-matcher";
import { normalizeLocaleCode } from "~/lib/domains/language/normalization/locale-normalizer";

export type LanguageSourceOrigin = "page" | "settings" | "auto";
export type LanguageTargetOrigin = "settings" | "browser" | "default";

export interface BrowserLanguagePreference {
  languages?: readonly string[];
  language?: string;
}

export interface ResolvedPageSourceLanguage {
  sourceLanguage?: string;
  sourceOrigin: LanguageSourceOrigin;
}

export interface ResolvedDefaultTargetLanguage {
  targetLanguage: string;
  targetOrigin: LanguageTargetOrigin;
}

export interface ResolvedLanguagePreference
  extends ResolvedPageSourceLanguage, ResolvedDefaultTargetLanguage {
  sameLanguage: boolean;
}

interface LanguagePreferenceSettings {
  sourceLanguage?: string;
  defaultTargetLanguage?: string;
}

export interface ResolveLanguagePreferenceInput {
  capability?: Partial<SiteLanguageCapability> | null;
  settings?: LanguagePreferenceSettings | null;
  targetLanguage?: string;
  browserPreference?: BrowserLanguagePreference | null;
}

const COMMON_TARGET_CODES = COMMON_LANGUAGE_OPTIONS.map((option) => option.code);

function getBrowserPreference(
  browserPreference: BrowserLanguagePreference | null | undefined,
): BrowserLanguagePreference {
  if (browserPreference) {
    return browserPreference;
  }

  const navigatorRef = globalThis.navigator as Navigator | undefined;
  return {
    languages: navigatorRef?.languages,
    language: navigatorRef?.language,
  };
}

function resolveCommonLanguageCode(language: string | null | undefined): string | undefined {
  const normalizedLanguage = normalizeLocaleCode(language);
  if (!normalizedLanguage) {
    return undefined;
  }

  return matchLocaleLoose(normalizedLanguage, COMMON_TARGET_CODES);
}

function resolveDefaultTargetFallback(): string {
  return (
    resolveCommonLanguageCode(appConfig.defaultTargetLanguage) ??
    COMMON_LANGUAGE_OPTIONS[0]?.code ??
    appConfig.defaultTargetLanguage
  );
}

export function resolvePageSourceLanguage(
  capability?: Partial<SiteLanguageCapability> | null,
  settings?: Pick<LanguagePreferenceSettings, "sourceLanguage"> | null,
): ResolvedPageSourceLanguage {
  const pageLanguage = normalizeLocaleCode(capability?.pageLang);
  if (pageLanguage) {
    return {
      sourceLanguage: pageLanguage,
      sourceOrigin: "page",
    };
  }

  const configuredLanguage = normalizeLocaleCode(settings?.sourceLanguage);
  if (configuredLanguage && configuredLanguage !== "auto") {
    return {
      sourceLanguage: configuredLanguage,
      sourceOrigin: "settings",
    };
  }

  return {
    sourceLanguage: undefined,
    sourceOrigin: "auto",
  };
}

export function resolveDefaultTargetLanguage(
  storedTargetLanguage?: string | null,
  browserPreference?: BrowserLanguagePreference | null,
): ResolvedDefaultTargetLanguage {
  const configuredTargetLanguage = resolveCommonLanguageCode(storedTargetLanguage);
  if (configuredTargetLanguage) {
    return {
      targetLanguage: configuredTargetLanguage,
      targetOrigin: "settings",
    };
  }

  const preference = getBrowserPreference(browserPreference);
  const browserLanguages = [...(preference.languages ?? []), preference.language].filter(
    (language): language is string => Boolean(language),
  );

  for (const language of browserLanguages) {
    const targetLanguage = resolveCommonLanguageCode(language);
    if (targetLanguage) {
      return {
        targetLanguage,
        targetOrigin: "browser",
      };
    }
  }

  return {
    targetLanguage: resolveDefaultTargetFallback(),
    targetOrigin: "default",
  };
}

export function resolveLanguagePreference(
  input: ResolveLanguagePreferenceInput,
): ResolvedLanguagePreference {
  const source = resolvePageSourceLanguage(input.capability, input.settings);
  const target = resolveDefaultTargetLanguage(
    input.targetLanguage ?? input.settings?.defaultTargetLanguage,
    input.browserPreference,
  );

  return {
    ...source,
    ...target,
    sameLanguage: source.sourceLanguage
      ? areLocalesEquivalent(source.sourceLanguage, target.targetLanguage)
      : false,
  };
}
