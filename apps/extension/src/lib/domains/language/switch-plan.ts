import type {
  LanguageSnapshot,
  NativeSwitchAttemptResult,
  SiteLanguageCapability,
} from "~/lib/domains/language/types";
import {
  areLocalesEquivalent,
  matchLocaleLoose,
} from "~/lib/domains/language/normalization/locale-matcher";
import { verifyLanguageSwitch } from "~/lib/domains/language/switching/switch-verify";

export interface NativeSwitchPlan {
  targetLanguage: string;
  matchedSiteLanguage?: string;
  matchedOptionAvailable: boolean;
}

export function resolveNativeSwitchPlan(
  capability: SiteLanguageCapability,
  targetLanguage: string,
): NativeSwitchPlan {
  const matchedSiteLanguage = matchLocaleLoose(
    targetLanguage,
    capability.supportedLanguages.map((option) => option.code),
  );
  const matchedOption = capability.supportedLanguages.find((option) =>
    areLocalesEquivalent(option.code, matchedSiteLanguage),
  );

  return {
    targetLanguage,
    matchedSiteLanguage: matchedSiteLanguage ?? undefined,
    matchedOptionAvailable: Boolean(matchedOption?.available),
  };
}

export function buildUnsupportedSwitchResult(
  capability: SiteLanguageCapability,
  targetLanguage: string,
  before: LanguageSnapshot,
): NativeSwitchAttemptResult {
  return {
    status: "unsupported",
    targetLanguage,
    switchMode: capability.switchMode,
    capability,
    verification: verifyLanguageSwitch({
      before,
      targetLanguage,
      capability,
    }),
  };
}
