import type {
  LanguageSnapshot,
  NativeSwitchAttemptResult,
  SiteLanguageCapability,
  SwitchVerificationResult,
} from "~/lib/domains/language/types";
import { verifyLanguageSwitch } from "~/lib/domains/language/switching/switch-verify";

export interface RecipePromotionDecision {
  promote: boolean;
  invalidateMatchedRecipe: boolean;
}

const VERIFIED_RECIPE_MIN_CONFIDENCE = 0.86;

export function buildFailedSwitchResult(
  capability: SiteLanguageCapability,
  targetLanguage: string,
  before: LanguageSnapshot,
): NativeSwitchAttemptResult {
  const failedVerification = verifyLanguageSwitch({
    before,
    targetLanguage,
    capability,
  });

  return {
    status: failedVerification.status === "unsupported" ? "failed" : failedVerification.status,
    targetLanguage,
    switchMode: capability.switchMode,
    capability,
    verification: failedVerification,
    failureReason: "No native switcher could complete a verified language transition.",
  };
}

export function shouldPromoteRecipeAfterSwitch(options: {
  verification: SwitchVerificationResult;
  capability: SiteLanguageCapability;
  attemptedMode: SiteLanguageCapability["switchMode"];
}): RecipePromotionDecision {
  const shouldPromote =
    options.verification.status === "success" &&
    options.capability.confidence >= VERIFIED_RECIPE_MIN_CONFIDENCE &&
    options.attemptedMode !== "unknown";

  return {
    promote: shouldPromote,
    invalidateMatchedRecipe: Boolean(options.capability.recipeMatched) && !shouldPromote,
  };
}
